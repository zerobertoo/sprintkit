// Two real browsers in a poker room: one throws at the table and at a seat, the other sees it fly.
// Also checks the tomato refusal at a seat and the facilitator switch.
// Usage: node e2e/poker-throws.mjs <baseUrl> [screenshotDir]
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

  await host.goto(baseUrl)
  await host.getByLabel('Your name').fill('Ana')
  await host.getByRole('button', { name: 'Create a room' }).click()
  await host.waitForURL(/\/r\//)

  await guest.goto(host.url())
  await guest.getByLabel('Your name').fill('Bia')
  await guest.getByRole('button', { name: /join/i }).click()
  await host.getByText('0/2 voted').waitFor({ timeout: 15_000 })

  const flying = guest.locator('.fixed.inset-0.z-40 > *')
  const openPopover = async (page) => {
    await page.getByRole('button', { name: 'Reactions and signals' }).click()
  }
  const pick = async (page, name, cooldownMs = 0) => {
    // The server refuses a second throw from the same person within its cooldown.
    if (cooldownMs) await page.waitForTimeout(cooldownMs)
    await openPopover(page)
    await page.getByRole('button', { name: name, exact: true }).click()
  }

  await pick(host, 'Confetti')
  await host.getByRole('button', { name: 'Throw at the table' }).first().click()
  await flying.first().waitFor({ timeout: 5000 })
  check('a throw at the table flies on the other screen', (await flying.count()) > 0)
  if (screenshotDir) await guest.screenshot({ path: `${screenshotDir}/table-throw.png` })
  await guest.waitForTimeout(2500)
  check('the throw leaves nothing behind once it lands', (await flying.count()) === 0)

  await host.waitForTimeout(2200)
  await pick(host, 'Paper plane')
  await host.getByRole('button', { name: 'Throw at Bia' }).click()
  await flying.first().waitFor({ timeout: 5000 })
  check('a throw at a seat flies on the other screen', (await flying.count()) > 0)
  check(
    'an anonymous throw at a seat tells its target',
    (await guest.getByText(/threw this at you/i).count()) > 0,
  )
  await guest.waitForTimeout(2500)

  await host.waitForTimeout(2200)
  await pick(host, 'Tomato')
  check(
    'a tomato cannot be aimed at a seat',
    await host.getByRole('button', { name: /Bia: tomatoes only fly at the table/ }).isDisabled(),
  )
  await host.keyboard.press('Escape')
  check(
    'Escape stops aiming',
    (await host.getByRole('button', { name: 'Throw at the table' }).count()) === 0,
  )

  // A narrow screen stacks the seats inside the table, where the table's own target used to cover them.
  const narrow = await (
    await browser.newContext({ locale: 'en-US', viewport: { width: 390, height: 844 } })
  ).newPage()
  await narrow.goto(host.url())
  await narrow.getByLabel('Your name').fill('Cai')
  await narrow.getByRole('button', { name: /join/i }).click()
  await narrow.getByText('0/3 voted').waitFor({ timeout: 15_000 })
  await pick(narrow, 'Paper ball')
  const seatTarget = narrow.getByRole('button', { name: 'Throw at Bia' })
  const box = await seatTarget.boundingBox()
  const topLabel = await narrow.evaluate(
    ({ x, y }) => document.elementFromPoint(x, y)?.getAttribute('aria-label'),
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
  )
  check(
    'on a narrow screen a tap on a seat reaches that seat, not the table',
    topLabel === 'Throw at Bia',
  )
  const cornerLabel = await narrow.evaluate(() => {
    const list = document.querySelector('[data-throw-table] > ul')
    const { left, top } = list.getBoundingClientRect()
    return document.elementFromPoint(left + 2, top + 2)?.getAttribute('aria-label')
  })
  check(
    'on a narrow screen the gaps between seats still reach the table',
    cornerLabel === 'Throw at the table',
  )
  await narrow.keyboard.press('Escape')

  await pick(narrow, 'Paper ball', 2200)
  await narrow.getByRole('button', { name: 'Cancel' }).waitFor()
  await openPopover(host)
  await host.getByRole('switch', { name: 'Allow throws' }).click()
  await host.keyboard.press('Escape')
  check(
    'turning throws off ends aiming for someone who was aiming',
    await narrow
      .getByRole('button', { name: 'Cancel' })
      .waitFor({ state: 'detached', timeout: 5000 })
      .then(
        () => true,
        () => false,
      ),
  )
  await openPopover(host)
  await host.getByRole('switch', { name: 'Allow throws' }).click()
  await host.keyboard.press('Escape')

  await openPopover(guest)
  await guest.getByRole('switch', { name: 'Show throws from others' }).click()
  await guest.keyboard.press('Escape')
  await pick(host, 'Confetti', 2200)
  await host.getByRole('button', { name: 'Throw at the table' }).first().click()
  await host.waitForTimeout(600)
  check('a guest who muted throws sees none of them', (await flying.count()) === 0)
  await openPopover(guest)
  await guest.getByRole('switch', { name: 'Show throws from others' }).click()
  await guest.keyboard.press('Escape')

  await openPopover(host)
  await host.getByRole('switch', { name: 'Allow throws' }).click()
  await host.keyboard.press('Escape')
  await openPopover(guest)
  await guest.getByRole('button', { name: 'Tomato', exact: true }).waitFor()
  check(
    'turning throws off disables the items for everybody',
    await guest.getByRole('button', { name: 'Tomato', exact: true }).isDisabled(),
  )
} catch (error) {
  console.log(`FAIL unexpected: ${error.message.split('\n')[0]}`)
  failures.push('unexpected')
} finally {
  await browser.close()
}

if (failures.length > 0) process.exit(1)
