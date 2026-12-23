// Two real browsers: one throws a tomato at the board and the other sees it fly.
// Usage: node e2e/retro-throws.mjs <baseUrl> [screenshotDir]
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

const baseUrl = process.argv[2] ?? 'http://127.0.0.1:3000'
const screenshotDir = process.argv[3]
if (screenshotDir) mkdirSync(screenshotDir, { recursive: true })

const browser = await chromium.launch()
const failures = []
const check = (label, ok) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`)
  if (!ok) failures.push(label)
}

try {
  const host = await (
    await browser.newContext({ locale: 'en-US', viewport: { width: 1440, height: 900 } })
  ).newPage()
  const guest = await (
    await browser.newContext({ locale: 'en-US', viewport: { width: 1440, height: 900 } })
  ).newPage()

  await host.goto(new URL('/?preview=retro', baseUrl).href)
  await host.getByLabel('Your name').fill('Ana')
  await host.getByRole('button', { name: 'Retrospective' }).click()
  await host.getByRole('button', { name: 'Create a retrospective' }).click()
  await host.waitForURL(/\/r\//)

  await guest.goto(host.url())
  await guest.getByLabel('Your name').fill('Bia')
  await guest.getByRole('button', { name: /join/i }).click()
  await guest.getByRole('heading', { level: 1 }).waitFor({ timeout: 15_000 })

  await host.getByRole('button', { name: /throw/i }).first().click()
  await host.getByRole('button', { name: /tomato/i }).click()
  await host.mouse.click(900, 500)

  const flying = guest.locator('.fixed.inset-0.z-40 > *')
  await flying.first().waitFor({ timeout: 5000 })
  check('the guest sees the tomato fly across the screen', (await flying.count()) > 0)
  if (screenshotDir) await guest.screenshot({ path: `${screenshotDir}/throw-guest.png` })

  await guest.waitForTimeout(2500)
  check('the throw leaves nothing behind once it lands', (await flying.count()) === 0)
} catch (error) {
  console.log(`FAIL unexpected: ${error.message.split('\n')[0]}`)
  failures.push('unexpected')
} finally {
  await browser.close()
}

if (failures.length > 0) process.exit(1)
