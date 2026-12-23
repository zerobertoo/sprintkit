// The four wall frames of the first-person room, with a fixed picture, with the route failing and with
// whatever the server has, in captures of the front, left, right and back of the room. A crowded
// table on a wide window has the widest lens, the one that reaches the back wall. With the server's
// pictures, the list of credits is also opened by keyboard, at the width under test and narrower ones.
// Usage: node e2e/table-pov-pictures.mjs <baseUrl> <outputDir>
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

const require = createRequire(new URL('../apps/web/package.json', import.meta.url))
const { io } = require('socket.io-client')

const baseUrl = process.argv[2] ?? 'http://127.0.0.1:3000'
const outputDir = process.argv[3] ?? join(tmpdir(), 'sprintkit-pov-pictures')
mkdirSync(outputDir, { recursive: true })

const ROUTE = '**/api/wall-pictures/*'
const SLOT_COUNT = 4
const MAX_DRAW_CALLS = 250
// Arrow presses from the centre; ten reaches the limit of the neck.
const VIEWS = [
  ['front', 'ArrowLeft', 0],
  ['left', 'ArrowLeft', 5],
  ['left-side', 'ArrowLeft', 8],
  ['back-left', 'ArrowLeft', 10],
  ['back-left-resting', 'ArrowLeft', 10, 0],
  ['right', 'ArrowRight', 5],
  ['right-side', 'ArrowRight', 8],
  ['back-right', 'ArrowRight', 10],
]

const failures = []
const check = (label, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${ok || !detail ? '' : ` — ${detail}`}`)
  if (!ok) failures.push(label)
}

const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
})

// A grid with a border shows at a glance whether a picture was stretched or cut off centre.
async function fixedPicture() {
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } })
  await page.setContent(`<body style="margin:0;background:#243b6b">
    <svg width="900" height="600">
      <rect x="10" y="10" width="880" height="580" fill="none" stroke="#f6d86b" stroke-width="20"/>
      <circle cx="450" cy="300" r="180" fill="#e2784a"/>
      <path d="M0 300H900M450 0V600" stroke="#fff" stroke-width="8"/>
    </svg></body>`)
  const picture = await page.screenshot({ type: 'jpeg' })
  await page.close()
  return picture
}

const sockets = []
async function joinGuest(roomId, name) {
  const socket = io(baseUrl, { transports: ['websocket'] })
  await new Promise((resolve) => socket.on('connect', resolve))
  const answer = await socket.timeout(5000).emitWithAck('room:join', { roomId, name })
  if (!answer.ok) throw new Error(`${name} could not join: ${JSON.stringify(answer)}`)
  sockets.push(socket)
}

// The list asks for the thumbnails again, so it is only opened where the route is the real one.
async function captureCredits(page, label) {
  const stage = page.locator('[data-pov-stage]')
  const trigger = stage.getByRole('button', { name: 'This week’s artworks' })
  const list = stage.getByRole('dialog', { name: 'This week’s artworks' })
  for (const width of [800, 390, 1872, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    await page.waitForTimeout(800)
    if ((await trigger.count()) === 0) {
      console.log(`     ${label}: the 3D view is not offered at ${width}px`)
      continue
    }
    const button = await trigger.boundingBox()
    const covered = await page
      .locator(
        '[data-hud-block], [data-hand-card], [data-pov-stage] button[aria-label="Look ahead"]',
      )
      .evaluateAll(
        (elements, own) =>
          elements
            .filter((element) => element.getAttribute('aria-label') !== 'This week’s artworks')
            .map((element) => element.getBoundingClientRect())
            .filter(
              (box) =>
                box.width > 0 &&
                box.left < own.x + own.width &&
                own.x < box.right &&
                box.top < own.y + own.height &&
                own.y < box.bottom,
            ).length,
        button,
      )
    check(`${label} ${width}px: the artworks button covers nothing`, covered === 0, `${covered}`)
    await trigger.focus()
    await page.keyboard.press('Enter')
    await list.getByRole('listitem').first().waitFor({ timeout: 30_000 })
    await list
      .locator('img')
      .evaluateAll((images) => Promise.all(images.map((image) => image.decode())))
    const count = await list.getByRole('listitem').count()
    check(`${label} ${width}px: the four artworks are listed`, count === SLOT_COUNT, `${count}`)
    const box = await list.boundingBox()
    check(
      `${label} ${width}px: the list stays on screen`,
      box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= 800,
      JSON.stringify(box),
    )
    await page.screenshot({ path: join(outputDir, `${label}-artworks-${width}.png`) })
    await page.keyboard.press('Tab')
    check(
      `${label} ${width}px: Tab reaches a museum link`,
      await page.evaluate(
        () =>
          document.activeElement?.getAttribute('rel') === 'noreferrer' &&
          document.activeElement.href.startsWith('https://clevelandart.org/'),
      ),
    )
    await page.keyboard.press('Escape')
    check(
      `${label} ${width}px: Escape closes the list and returns the focus`,
      (await list.count()) === 0 &&
        (await trigger.evaluate((element) => element === document.activeElement)),
    )
  }
}

async function captureRoom({ name, theme, handle, expectedStatus, guests = 0, width = 1280 }) {
  const label = `${name}-${theme}`
  const context = await browser.newContext({
    locale: 'en-US',
    colorScheme: theme,
    viewport: { width, height: 800 },
  })
  await context.addInitScript((mode) => {
    for (const Context of [WebGLRenderingContext, WebGL2RenderingContext]) {
      const original = Context.prototype.getParameter
      Context.prototype.getParameter = function getParameter(parameter) {
        return parameter === 37446 ? 'Test GPU' : original.call(this, parameter)
      }
    }
    localStorage.setItem('sprintkit:table3d', 'enabled')
    localStorage.setItem('sprintkit:language', 'en')
    localStorage.setItem('sprintkit:theme', mode)
  }, theme)
  if (handle) await context.route(ROUTE, handle)
  const page = await context.newPage()

  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    // Chromium logs every failed load by itself; the app cannot silence it.
    const failedPicture = message.location().url.includes('/api/wall-pictures/')
    if (message.type() === 'error' && !failedPicture) errors.push(message.text())
  })
  const answers = []
  const settled = (request, status) => {
    if (request.url().includes('/api/wall-pictures/')) answers.push(status)
  }
  page.on('requestfinished', async (request) =>
    settled(request, (await request.response())?.status()),
  )
  page.on('requestfailed', (request) => settled(request, 'failed'))

  await page.goto(baseUrl)
  await page.getByLabel('Your name').fill('Ana')
  await page.getByRole('button', { name: 'Create a room' }).click()
  await page.waitForURL(/\/r\//)
  const stage = page.locator('[data-pov-stage]')
  await stage.locator('canvas').waitFor()
  await page.locator('[data-pov-loading]').waitFor({ state: 'detached' })
  const roomId = page.url().split('/r/')[1]
  for (let guest = 1; guest <= guests; guest += 1) await joinGuest(roomId, `Guest ${guest}`)
  for (let wait = 0; wait < 120 && answers.length < SLOT_COUNT; wait += 1)
    await page.waitForTimeout(500)
  check(`${label}: the four pictures are asked for`, answers.length === SLOT_COUNT, `${answers}`)
  if (expectedStatus)
    check(
      `${label}: every request ends as ${expectedStatus}`,
      answers.every((status) => status === expectedStatus),
      `${answers}`,
    )
  else console.log(`     ${label}: server answered ${answers.join(', ')}`)
  await page.waitForTimeout(2500)

  for (const [view, key, presses, raise = presses ? 3 : 0] of VIEWS) {
    await stage.focus()
    await page.keyboard.press('Home')
    for (let press = 0; press < presses; press += 1) await page.keyboard.press(key)
    // The frames hang above the resting gaze.
    for (let press = 0; press < raise; press += 1) await page.keyboard.press('ArrowUp')
    await page.waitForTimeout(1500)
    await page.screenshot({ path: join(outputDir, `${label}-${view}.png`) })
  }

  const drawCalls = Number(await stage.getAttribute('data-draw-calls'))
  check(`${label}: ${drawCalls} draw calls`, drawCalls > 0 && drawCalls < MAX_DRAW_CALLS)
  if (!handle && !guests) await captureCredits(page, label)
  check(`${label}: no console error`, errors.length === 0, errors.join(' | '))
  await context.close()
}

const picture = await fixedPicture()
const stubbed = (route) => route.fulfill({ contentType: 'image/jpeg', body: picture })
const aborted = (route) => route.abort()
const scenarios = [
  { name: 'stubbed', theme: 'light', handle: stubbed, expectedStatus: 200 },
  { name: 'stubbed', theme: 'dark', handle: stubbed, expectedStatus: 200 },
  { name: 'aborted', theme: 'light', handle: aborted, expectedStatus: 'failed' },
  { name: 'server', theme: 'light' },
  { name: 'server', theme: 'dark' },
  { name: 'crowd', theme: 'light', guests: 11, width: 1872 },
  { name: 'crowd', theme: 'dark', guests: 11, width: 1872 },
  {
    name: 'crowd-stubbed',
    theme: 'light',
    handle: stubbed,
    expectedStatus: 200,
    guests: 11,
    width: 1872,
  },
  {
    name: 'crowd-stubbed',
    theme: 'dark',
    handle: stubbed,
    expectedStatus: 200,
    guests: 11,
    width: 1872,
  },
]
for (const scenario of scenarios) {
  try {
    await captureRoom(scenario)
  } catch (error) {
    check(`${scenario.name}-${scenario.theme}`, false, error.message)
  }
}

for (const socket of sockets) socket.disconnect()
await browser.close()
process.exit(failures.length ? 1 : 0)
