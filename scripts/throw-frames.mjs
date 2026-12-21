// Measures how smoothly a thrown item crosses the screen of the person who receives it.
// Usage: node scripts/throw-frames.mjs <baseUrl> [gpu|software] [throttle] [retro|poker]
// Prints one JSON line per item kind. rAF numbers show the main thread; compositor numbers (from a
// DevTools trace) show what the person actually sees, so a flight can look choppy in one and not the other.
import { chromium } from 'playwright'

const baseUrl = process.argv[2] ?? 'http://127.0.0.1:3000'
const mode = process.argv[3] ?? 'gpu'
const throttle = Number(process.argv[4] ?? 1)
const room = process.argv[5] ?? 'retro'
const args = mode === 'software' ? ['--disable-gpu', '--disable-gpu-compositing'] : []
const FLIGHT_WINDOW_MS = 3200
const KINDS = [
  { kind: 'paper-plane', itemName: /paper plane/i },
  { kind: 'paper-ball', itemName: /paper ball/i },
]
const COMPOSITOR_FRAME_EVENTS = new Set(['DrawFrame', 'DisplayScheduler::DrawAndSwap'])

if (room !== 'retro' && room !== 'poker') {
  console.error('The room must be "retro" or "poker".')
  process.exit(2)
}
// The server refuses a second throw within this long, so the poker run waits between items.
const POKER_THROW_COOLDOWN_MS = 2200

function gapsFrom(stamps) {
  const gaps = []
  for (let index = 1; index < stamps.length; index++) gaps.push(stamps[index] - stamps[index - 1])
  return gaps
}

// A flight can be drawn at a perfect 60 fps and still look choppy if its speed keeps restarting, so this
// follows the sprite's own speed: frames moving below a quarter of the median speed are stalls, and the
// biggest frame-to-frame speed swing shows an abrupt change.
function motionSmoothness(positions) {
  const speeds = []
  for (let index = 1; index < positions.length; index++) {
    const before = positions[index - 1]
    const after = positions[index]
    const elapsed = after.now - before.now
    if (elapsed > 0) speeds.push(Math.hypot(after.x - before.x, after.y - before.y) / elapsed)
  }
  // The sprite waits motionless for a frame before it takes off and after it lands; that is not flight.
  const RESTING_SPEED = 0.01
  while (speeds.length > 0 && (speeds[0] ?? 1) < RESTING_SPEED) speeds.shift()
  while (speeds.length > 0 && (speeds.at(-1) ?? 1) < RESTING_SPEED) speeds.pop()
  if (speeds.length < 3) return { samples: speeds.length, stallFrames: null, maxSpeedSwing: null }
  const median = [...speeds].sort((a, b) => a - b)[Math.floor(speeds.length / 2)]
  let maxSpeedSwing = 0
  for (let index = 1; index < speeds.length; index++) {
    const swing = Math.abs(speeds[index] - speeds[index - 1]) / Math.max(median, 1e-6)
    maxSpeedSwing = Math.max(maxSpeedSwing, swing)
  }
  return {
    samples: speeds.length,
    stallFrames: speeds.filter((speed) => speed < median * 0.25).length,
    maxSpeedSwing: Number(maxSpeedSwing.toFixed(2)),
  }
}

function summarize(gaps) {
  const sorted = [...gaps].sort((a, b) => a - b)
  const pick = (share) =>
    sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0
  return {
    frames: gaps.length + 1,
    p95FrameMs: Math.round(pick(0.95)),
    maxGapMs: Math.round(sorted.at(-1) ?? 0),
  }
}

async function collectTrace(session, action) {
  const events = []
  session.on('Tracing.dataCollected', ({ value }) => events.push(...value))
  await session.send('Tracing.start', {
    traceConfig: {
      includedCategories: ['devtools.timeline', 'blink.user_timing', 'cc', 'viz', 'benchmark'],
    },
    transferMode: 'ReportEvents',
  })
  const result = await action()
  const done = new Promise((resolve) => session.once('Tracing.tracingComplete', resolve))
  await session.send('Tracing.end')
  await done
  return { events, result }
}

let host
let guest
const browser = await chromium.launch({ args })
try {
  host = await (
    await browser.newContext({ locale: 'en-US', viewport: { width: 1440, height: 900 } })
  ).newPage()
  const guestContext = await browser.newContext({
    locale: 'en-US',
    viewport: { width: 1440, height: 900 },
  })
  guest = await guestContext.newPage()

  if (room === 'poker') {
    await host.goto(baseUrl)
    await host.getByLabel('Your name').fill('Ana')
    await host.getByRole('button', { name: 'Create a room' }).click()
    await host.waitForURL(/\/r\//)
  } else {
    // The retro is "coming soon" on the home; ?preview=retro unlocks its button.
    await host.goto(`${baseUrl}/?preview=retro`)
    await host.getByLabel('Your name').fill('Ana')
    await host.getByRole('button', { name: 'Retrospective' }).click()
    await host.getByRole('button', { name: 'Create a retrospective' }).click()
    await host.waitForURL(/\/r\//)
  }
  await guest.goto(host.url())
  await guest.getByLabel('Your name').fill('Bia')
  await guest.getByRole('button', { name: /join/i }).click()
  await guest.getByRole('heading', { level: 1 }).waitFor({ timeout: 15_000 })

  const session = await guestContext.newCDPSession(guest)
  await session.send('Emulation.setCPUThrottlingRate', { rate: throttle })

  for (const { kind, itemName } of KINDS) {
    await guest.evaluate(() => {
      const stamps = []
      const longTasks = []
      const flight = { start: null, end: null }
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) longTasks.push(entry)
      }).observe({ entryTypes: ['longtask'] })
      const positions = []
      const tick = (now) => {
        stamps.push(now)
        const sprite = document.querySelector('.fixed.inset-0.z-40')?.firstElementChild
        // An invisible sprite (before its first frame, or fully faded out) is not something the person sees.
        if (sprite && Number(getComputedStyle(sprite).opacity) > 0.05) {
          const box = sprite.getBoundingClientRect()
          positions.push({ now, x: box.x + box.width / 2, y: box.y + box.height / 2 })
        }
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
      // The flight lasts while the throw layer holds a sprite; the marks also land in the trace.
      const layer = () => document.querySelector('.fixed.inset-0.z-40')
      new MutationObserver(() => {
        const flying = (layer()?.children.length ?? 0) > 0
        if (flying && flight.start === null) {
          flight.start = performance.now()
          performance.mark('throw-start')
        }
        if (!flying && flight.start !== null && flight.end === null) {
          flight.end = performance.now()
          performance.mark('throw-end')
        }
      }).observe(document.body, { childList: true, subtree: true })
      window.__throwPerf = { stamps, longTasks, flight, positions }
    })

    const { events } = await collectTrace(session, async () => {
      if (room === 'poker') {
        await host.waitForTimeout(POKER_THROW_COOLDOWN_MS)
        await host.getByRole('button', { name: 'Reactions and signals' }).click()
        await host.getByRole('button', { name: itemName }).click()
        await host.getByRole('button', { name: 'Throw at the table' }).first().click()
      } else {
        await host.getByRole('button', { name: /throw/i }).first().click()
        await host.getByRole('button', { name: itemName }).click()
        await host.mouse.click(900, 500)
      }
      await guest.waitForTimeout(FLIGHT_WINDOW_MS)
    })

    const main = await guest.evaluate(() => {
      const { stamps, longTasks, flight, positions } = window.__throwPerf
      if (flight.start === null || flight.end === null) return null
      return {
        positions,
        stamps: stamps.filter((stamp) => stamp >= flight.start && stamp <= flight.end),
        longTasks: longTasks
          .filter((entry) => entry.startTime >= flight.start && entry.startTime <= flight.end)
          .map((entry) => entry.duration),
        flightMs: Math.round(flight.end - flight.start),
      }
    })
    if (!main) throw new Error(`The ${kind} never showed up in the guest's throw layer`)

    const markTime = (name) =>
      events.find((event) => event.name === name && event.cat.includes('blink.user_timing'))?.ts
    const traceStart = markTime('throw-start')
    const traceEnd = markTime('throw-end')
    if (traceStart === undefined || traceEnd === undefined)
      throw new Error('The flight marks are missing from the trace')
    const compositor = events
      .filter(
        (event) =>
          COMPOSITOR_FRAME_EVENTS.has(event.name) &&
          event.ph !== 'E' &&
          event.ts >= traceStart &&
          event.ts <= traceEnd,
      )
      .map((event) => event.ts / 1000)
      .sort((a, b) => a - b)
    const compositorGaps = gapsFrom(compositor)

    console.log(
      JSON.stringify({
        room,
        mode,
        throttle,
        kind,
        flightMs: main.flightMs,
        motion: motionSmoothness(main.positions),
        main: summarize(gapsFrom(main.stamps)),
        longTasks: main.longTasks.length,
        longTaskTotalMs: Math.round(main.longTasks.reduce((sum, value) => sum + value, 0)),
        compositor: { ...summarize(compositorGaps), sourceEvents: compositor.length },
      }),
    )
    await guest.waitForTimeout(500)
  }
} finally {
  await browser.close()
}
