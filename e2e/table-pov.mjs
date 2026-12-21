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

const browser = await chromium.launch()

async function openRoom({ width, height, language, theme }) {
  const context = await browser.newContext({ viewport: { width, height } })
  await context.addInitScript(hideSoftwareRenderer)
  await context.addInitScript(
    ([lang, mode]) => {
      localStorage.setItem('sprintkit:table-pov', 'enabled')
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
    const canvas = stage.locator('canvas')
    const before = await canvas.screenshot()
    await page.keyboard.press('ArrowLeft')
    await page.waitForTimeout(800)
    check(`${label}: arrows ignored without focus`, before.equals(await canvas.screenshot()))
    await stage.focus()
    for (let step = 0; step < 4; step += 1) await page.keyboard.press('ArrowLeft')
    await page.waitForTimeout(1500)
    check(`${label}: arrows turn the head`, !before.equals(await canvas.screenshot()))
    await page.screenshot({ path: `${outputDir}/${label}-turned.png` })
    await page.context().close()
  }
}

const phone = await openRoom({ width: 390, height: 844, language: 'en', theme: 'light' })
check('390: stays on the 2D table', (await phone.locator('[data-pov-stage]').count()) === 0)
await phone.screenshot({ path: `${outputDir}/390.png` })

await browser.close()
process.exit(failures.length ? 1 : 0)
