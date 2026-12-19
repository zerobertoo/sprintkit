// Measures frame pacing while a unanimous round is revealed (flip stagger, scene overlay, confetti).
// Usage: node scripts/software-rendering-perf.mjs <baseUrl> [gpu|software] [guestCount]
import { chromium } from 'playwright'

const baseUrl = process.argv[2] ?? 'http://127.0.0.1:3000'
const mode = process.argv[3] ?? 'software'
const guestCount = Number(process.argv[4] ?? 4)
const args = mode === 'software' ? ['--disable-gpu', '--disable-gpu-compositing'] : []

let browser
let guestBrowser
try {
  browser = await chromium.launch({ args })
  guestBrowser = await chromium.launch()
  const host = await (
    await browser.newContext({
      locale: 'en-US',
      reducedMotion: process.env.CALM ? 'reduce' : 'no-preference',
    })
  ).newPage()
  const ablate = process.env.ABLATE ?? ''
  if (ablate.includes('confetti')) await host.route('**/confetti*.js', (route) => route.abort())
  if (ablate.includes('overlay'))
    await host.addInitScript(() =>
      addEventListener('DOMContentLoaded', () => {
        const style = document.createElement('style')
        style.textContent = '.fixed.inset-0.z-50{display:none!important}'
        document.head.append(style)
      }),
    )
  if (ablate.includes('blur'))
    await host.addInitScript(() =>
      addEventListener('DOMContentLoaded', () => {
        const style = document.createElement('style')
        style.textContent = '*{backdrop-filter:none!important}'
        document.head.append(style)
      }),
    )
  const css = {
    shadow: '*{box-shadow:none!important}',
    dust: 'canvas{display:none!important}',
    persp: '*{perspective:none!important}',
    grain: '.table-surface{background:#264 !important}',
    ambient: '.table-surface::after{display:none!important}',
  }
  for (const [key, rule] of Object.entries(css))
    if (ablate.includes(key))
      await host.addInitScript(
        (text) =>
          addEventListener('DOMContentLoaded', () => {
            const style = document.createElement('style')
            style.textContent = text
            document.head.append(style)
          }),
        rule,
      )
  await host.goto(baseUrl)
  await host.getByLabel('Your name').fill('Ana')
  await host.getByRole('button', { name: 'Create a room' }).click()
  await host.waitForURL(/\/r\//)

  const guests = []
  for (let index = 0; index < guestCount; index++) {
    const guest = await (
      await guestBrowser.newContext({ locale: 'en-US', viewport: { width: 400, height: 400 } })
    ).newPage()
    await guest.goto(host.url())
    await guest.getByLabel('Your name').fill(`Guest${index}`)
    await guest.getByRole('button', { name: 'Join room' }).click()
    guests.push(guest)
  }
  await host.getByText(`0/${guestCount + 1} voted`).waitFor()

  await host.getByRole('button', { name: 'Vote 5' }).click()
  for (const guest of guests) await guest.keyboard.press('5')
  await host.getByText(`${guestCount + 1}/${guestCount + 1} voted`).waitFor()

  if (process.env.THROTTLE) {
    const session = await host.context().newCDPSession(host)
    await session.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.THROTTLE) })
  }
  await host.evaluate(() => {
    const frames = []
    const stamps = []
    const longTasks = []
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) longTasks.push(entry.duration)
    }).observe({ entryTypes: ['longtask'] })
    let last = performance.now()
    const tick = (now) => {
      frames.push(now - last)
      stamps.push(now)
      last = now
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    window.__perf = { frames, longTasks, stamps }
  })

  await host.getByRole('button', { name: 'Reveal cards' }).click()
  await host.waitForTimeout(9000)

  const report = await host.evaluate(() => {
    const { frames, longTasks, stamps } = window.__perf
    const origin = stamps[0]
    const buckets = {}
    frames.forEach((delta, i) => {
      if (delta > 40) {
        const key = (Math.floor((stamps[i] - origin) / 500) / 2).toFixed(1)
        buckets[key] = (buckets[key] ?? 0) + Math.round(delta)
      }
    })
    const sorted = [...frames].sort((a, b) => a - b)
    const pick = (share) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))]
    return {
      slowMsBySecond: buckets,
      frameCount: frames.length,
      medianMs: Math.round(pick(0.5)),
      p95Ms: Math.round(pick(0.95)),
      maxMs: Math.round(sorted.at(-1)),
      over50: frames.filter((delta) => delta > 50).length,
      over100: frames.filter((delta) => delta > 100).length,
      longTaskCount: longTasks.length,
      longTaskTotalMs: Math.round(longTasks.reduce((sum, value) => sum + value, 0)),
      longTaskMaxMs: Math.round(Math.max(0, ...longTasks)),
    }
  })
  const renderer = await host.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl')
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    return gl && info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'no webgl'
  })
  console.log(JSON.stringify({ mode, guestCount, renderer, ...report }))
} finally {
  await browser?.close()
  await guestBrowser?.close()
}
