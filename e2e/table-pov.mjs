// The first-person stage behind its temporary flag: it fills the window, only turns the head when the
// stage has the focus, and is never offered on a phone.
// Usage: node e2e/table-pov.mjs <baseUrl> <outputDir>
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

const baseUrl = process.argv[2] ?? 'http://127.0.0.1:3000'
const outputDir = process.argv[3] ?? join(tmpdir(), 'sprintkit-pov-shots')
mkdirSync(outputDir, { recursive: true })

// Headless Chromium renders on the CPU, which keeps the room in 2D: the renderer name is masked here.
const hideSoftwareRenderer = () => {
  for (const Context of [WebGLRenderingContext, WebGL2RenderingContext]) {
    const original = Context.prototype.getParameter
    Context.prototype.getParameter = function getParameter(name) {
      return name === 37446 ? 'Test GPU' : original.call(this, name)
    }
  }
}

const failures = []
const check = (label, ok) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`)
  if (!ok) failures.push(label)
}

const browser = await chromium.launch({
  // The stage is judged on frame times, which software rendering cannot meet.
  channel: 'chromium',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
})

async function openRoom({ width, height, language, theme, prepare }) {
  const context = await browser.newContext({ locale: 'en-US', viewport: { width, height } })
  await prepare?.(context)
  await context.addInitScript(hideSoftwareRenderer)
  await context.addInitScript(
    ([lang, mode]) => {
      localStorage.setItem('sprintkit:table3d', 'enabled')
      localStorage.setItem('sprintkit:language', lang)
      localStorage.setItem('sprintkit:theme', mode)
    },
    [language, theme],
  )
  const page = await context.newPage()
  page.on('pageerror', (error) => failures.push(error.message))
  await page.goto(baseUrl)
  const portuguese = language === 'pt-BR'
  await page.getByLabel(portuguese ? 'Seu nome' : 'Your name').fill('Ana')
  await page.getByRole('button', { name: portuguese ? /Criar .*sala/ : 'Create a room' }).click()
  await page.waitForURL(/\/r\//)
  await page.waitForTimeout(2500)
  return page
}

for (const viewport of [
  { width: 800, height: 900 },
  { width: 1872, height: 1000 },
]) {
  for (const [language, theme] of [
    ['en', 'light'],
    ['pt-BR', 'dark'],
  ]) {
    const label = `${viewport.width}-${language}`
    const page = await openRoom({ ...viewport, language, theme })
    const stage = page.locator('[data-pov-stage]')
    check(`${label}: stage with a canvas`, (await stage.locator('canvas').count()) === 1)
    check(
      `${label}: no page scroll`,
      await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight),
    )
    await page.screenshot({ path: `${outputDir}/${label}.png` })
    const yaw = () => stage.getAttribute('data-look-yaw')
    await page.keyboard.press('ArrowLeft')
    check(`${label}: arrows ignored without focus`, (await yaw()) === '0.00')
    const box = await stage.boundingBox()
    const leftEdge = { x: box.x, y: box.y + 10, width: 2, height: 200 }
    const unfocused = await page.screenshot({ clip: leftEdge })
    await stage.focus()
    check(
      `${label}: focus ring is painted over the canvas`,
      !unfocused.equals(await page.screenshot({ clip: leftEdge })),
    )
    for (let step = 0; step < 4; step += 1) await page.keyboard.press('ArrowLeft')
    await page.waitForTimeout(1500)
    check(`${label}: arrows turn the head`, (await yaw()) === '0.80')
    await page.screenshot({ path: `${outputDir}/${label}-turned.png` })
    await page.context().close()
  }
}

const desktop = await openRoom({ width: 1280, height: 900, language: 'en', theme: 'light' })
const stage = desktop.locator('[data-pov-stage]')
const yaw = () => stage.getAttribute('data-look-yaw')
const box = await stage.boundingBox()
const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 }

await desktop.mouse.move(box.x + box.width - 5, center.y)
check('pointer near an edge leans the head', (await yaw()) !== '0.00')
await desktop.mouse.move(box.x + box.width - 5, 10)
check('leaving the stage straightens the head', (await yaw()) === '0.00')

await desktop.mouse.move(center.x, center.y)
await stage.focus()
await desktop.keyboard.press('ArrowLeft')
await desktop.getByRole('button', { name: 'Look ahead' }).click()
check('the button looks straight ahead', (await yaw()) === '0.00')

await desktop.mouse.move(center.x, center.y)
await desktop.mouse.down({ button: 'right' })
await desktop.mouse.move(center.x + 100, center.y)
await desktop.mouse.up({ button: 'right' })
await desktop.mouse.move(center.x, center.y)
check('a right button drag does not turn the head', (await yaw()) === '0.00')

await desktop.mouse.down()
await desktop.mouse.move(center.x + 100, center.y)
await desktop.mouse.up()
await desktop.mouse.move(center.x, center.y)
check('a left button drag turns the head', (await yaw()) === '0.40')

await stage.focus()
await desktop.keyboard.press('Home')
await desktop.keyboard.press('Alt+ArrowLeft')
check('browser shortcuts are left alone', (await yaw()) === '0.00')

for (let step = 0; step < 15; step += 1) await desktop.keyboard.press('ArrowLeft')
await desktop.mouse.move(box.x + 5, center.y)
check('the lean stays inside the limit', (await yaw()) === '1.92')

const toggle = desktop.getByRole('button', { name: '3D table' })
const stageCanvas = desktop.locator('[data-pov-stage] canvas')
const settle = () => desktop.waitForTimeout(2000)
await toggle.click()
await settle()
check('the 3D button turns the stage off', (await stage.count()) === 0)
await toggle.click()
await settle()
check('the 3D button turns the stage back on', (await stageCanvas.count()) === 1)
await desktop.setViewportSize({ width: 700, height: 900 })
await settle()
check('a narrow window falls back to 2D', (await stage.count()) === 0)
await desktop.setViewportSize({ width: 1280, height: 900 })
await settle()
check('a wide window brings the stage back', (await stageCanvas.count()) === 1)
await desktop.context().close()

let releaseStage
const stageHeld = new Promise((resolve) => {
  releaseStage = resolve
})
const slow = await openRoom({
  width: 1280,
  height: 900,
  language: 'en',
  theme: 'light',
  prepare: (context) =>
    context.route('**/pov-stage-*.js', async (route) => {
      await stageHeld
      await route.continue()
    }),
})
check('loading stage: not up yet', (await slow.locator('[data-pov-stage]').count()) === 0)
check('loading stage: the 2D deck stays', await slow.getByText('Your deck').isVisible())
releaseStage()
await slow.locator('[data-pov-stage] canvas').waitFor()
check(
  'loading stage: the stage replaces the 2D table',
  !(await slow.getByText('Your deck').isVisible()),
)
await slow.context().close()

const phone = await openRoom({ width: 390, height: 844, language: 'en', theme: 'light' })
check('390: stays on the 2D table', (await phone.locator('[data-pov-stage]').count()) === 0)
check('390: the 2D deck is there', await phone.getByText('Your deck').isVisible())
await phone.screenshot({ path: `${outputDir}/390.png` })

await browser.close()
process.exit(failures.length ? 1 : 0)
