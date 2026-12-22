// The controls over the first-person table: no block on top of another, none moving on reveal, and the
// facilitator and viewer actions working from there.
// Usage: node e2e/table-pov-hud.mjs <baseUrl> <outputDir>
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

const require = createRequire(new URL('../apps/web/package.json', import.meta.url))
const { io } = require('socket.io-client')

const baseUrl = process.argv[2] ?? 'http://127.0.0.1:3000'
const outputDir = process.argv[3] ?? join(tmpdir(), 'sprintkit-pov-shots')
mkdirSync(outputDir, { recursive: true })

const failures = []
const check = (label, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${ok || !detail ? '' : ` — ${detail}`}`)
  if (!ok) failures.push(label)
}

const browser = await chromium.launch({
  // The stage is judged on frame times, which software rendering cannot meet.
  channel: 'chromium',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
})

async function connect() {
  const socket = io(baseUrl, { transports: ['websocket'] })
  await new Promise((resolve) => socket.on('connect', resolve))
  return socket
}

const blockBoxes = (page) =>
  page.locator('[data-hud-block]').evaluateAll((blocks) =>
    blocks
      .map((block) => block.getBoundingClientRect())
      .filter((box) => box.width > 0 && box.height > 0)
      .map(({ x, y, width, height }) => [x, y, width, height].map(Math.round)),
  )

const overlapping = (boxes) =>
  boxes.flatMap((a, index) =>
    boxes
      .slice(index + 1)
      .filter(
        (b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3],
      )
      .map((b) => `${a} x ${b}`),
  )

for (const [theme, width, height, grouped] of [
  ['light', 800, 600, false],
  ['dark', 800, 600, true],
  ['light', 1872, 1000, true],
  ['dark', 1872, 1000, false],
  ['light', 1280, 600, true],
]) {
  const label = `${width}-${theme}${grouped ? '-groups' : ''}`
  const context = await browser.newContext({ locale: 'en-US', viewport: { width, height } })
  await context.addInitScript((mode) => {
    for (const Context of [WebGLRenderingContext, WebGL2RenderingContext]) {
      const original = Context.prototype.getParameter
      Context.prototype.getParameter = function getParameter(name) {
        return name === 37446 ? 'Test GPU' : original.call(this, name)
      }
    }
    localStorage.setItem('sprintkit:table-pov', 'enabled')
    localStorage.setItem('sprintkit:table3d', 'enabled')
    localStorage.setItem('sprintkit:theme', mode)
  }, theme)
  const page = await context.newPage()
  page.on('pageerror', (error) => failures.push(error.message))
  await page.goto(baseUrl)
  await page.getByLabel('Your name').fill('Ana')
  await page.getByRole('button', { name: 'Create a room' }).click()
  await page.waitForURL(/\/r\//)
  const roomId = page.url().split('/r/')[1]
  const guest = await connect()
  await guest.timeout(5000).emitWithAck('room:join', { roomId, name: 'Bia' })
  const views = []
  guest.on('room:state', (view) => views.push(view))
  const stage = page.locator('[data-pov-stage]')
  await stage.locator('[data-hud-block]').first().waitFor()

  // On a narrow stage the group controls sit behind a button.
  const groupsToggle = stage.locator('[data-groups-toggle]')
  await stage.getByRole('button', { name: 'Add the card link' }).click()
  await stage.getByRole('textbox').first().fill('https://tracker.example.com/browse/CARD-1234')
  await page.keyboard.press('Enter')
  const link = await stage.locator('a[target="_blank"]').boundingBox()
  const remove = await stage.getByRole('button', { name: 'Clear the card link' }).boundingBox()
  const plaque = await stage.locator('h2').first().locator('xpath=../..').boundingBox()
  check(
    `${label}: the card note fits its column`,
    link.width >= 40 && remove.x + remove.width <= plaque.x,
    `link ${Math.round(link.width)}, remove ends ${Math.round(remove.x + remove.width)}, plaque ${Math.round(plaque.x)}`,
  )

  await stage.getByRole('button', { name: 'Timer', exact: true }).click()
  const presets = await stage.getByRole('group', { name: /timer/i }).boundingBox()
  check(
    `${label}: the timer presets are on screen`,
    presets.x >= 0 && presets.x + presets.width <= width,
  )
  await stage.getByRole('button', { name: 'Timer', exact: true }).click()

  if (grouped) {
    await stage.getByRole('button', { name: 'Add groups' }).click()
    await page.getByRole('button', { name: 'Add a group' }).click()
    await page
      .getByRole('textbox', { name: /Group name/ })
      .last()
      .fill('Dev')
    await page.getByRole('button', { name: 'Done', exact: true }).click()
    await page.waitForTimeout(500)
    check(
      `${label}: adding groups keeps the focus somewhere`,
      await page.evaluate(() => document.activeElement !== document.body),
    )
    if (width < 1200) await groupsToggle.click()
    await stage.getByRole('button', { name: /^(Open a turn|Turn:)/ }).click()
    await page.getByRole('button', { name: 'Dev', exact: true }).last().click()
    await stage.getByRole('button', { name: /^Your group/ }).click()
    await page.getByRole('button', { name: 'Dev', exact: true }).last().click()
    if (width < 1200) await groupsToggle.click()
  }
  await page.waitForTimeout(2500)

  await stage.getByRole('button', { name: 'Vote 5', exact: true }).click()
  await page.waitForTimeout(800)
  const before = await blockBoxes(page)
  check(
    `${label}: no HUD block covers another`,
    overlapping(before).length === 0,
    overlapping(before)[0],
  )
  await page.screenshot({ path: `${outputDir}/hud-${label}.png` })

  await stage.getByRole('button', { name: 'Reveal cards' }).click()
  await page.waitForTimeout(6000)
  const after = await blockBoxes(page)
  check(
    `${label}: no overlap after the reveal`,
    overlapping(after).length === 0,
    overlapping(after)[0],
  )
  check(
    `${label}: the reveal moves no block`,
    before.every((box) => after.some((other) => other.join() === box.join())),
    `${JSON.stringify(before)} -> ${JSON.stringify(after)}`,
  )
  const toggle = stage.getByRole('button', { name: 'Distribution' })
  await toggle.click()
  check(`${label}: the drawer opens`, await stage.locator('[data-results-drawer]').isVisible())
  await page.screenshot({ path: `${outputDir}/drawer-${label}.png` })
  await page.keyboard.press('Escape')
  check(
    `${label}: Escape closes the drawer and keeps the focus`,
    (await stage.locator('[data-results-drawer]').count()) === 0 &&
      (await toggle.evaluate((button) => button === document.activeElement)),
  )

  if (grouped) {
    await toggle.click()
    const drawer = stage.locator('[data-results-drawer]')
    await drawer.getByRole('button', { name: /final value/i }).click()
    await page.keyboard.press('Escape')
    check(`${label}: Escape in the value picker keeps the drawer`, (await drawer.count()) === 1)
    if ((await drawer.count()) === 0) await toggle.click()
    const box = await drawer.boundingBox()
    check(`${label}: the drawer stays on screen`, box.y + box.height <= height)
  } else {
    await toggle.click()
  }

  // Left open on purpose: the next round must start with it closed.
  await stage.focus()
  await page.keyboard.press('n')
  await stage.getByRole('button', { name: 'Reveal cards' }).waitFor({ timeout: 5000 })
  check(`${label}: a new round starts`, true)
  if (grouped) await guest.timeout(5000).emitWithAck('vote:cast', { card: '3' })
  await stage.getByRole('button', { name: 'Vote 8', exact: true }).click()
  await page.waitForTimeout(500)
  await page.keyboard.press('r')
  await page.waitForTimeout(6000)
  check(
    `${label}: the drawer is closed on the next reveal`,
    (await stage.locator('[data-results-drawer]').count()) === 0,
  )
  await page.keyboard.press('n')
  await stage.getByRole('button', { name: 'Reveal cards' }).waitFor({ timeout: 5000 })

  await stage.getByRole('button', { name: 'Reactions and signals' }).click()
  await page.waitForTimeout(400)
  const panel = await page.getByRole('dialog', { name: 'Reactions and signals' }).boundingBox()
  check(
    `${label}: the reactions panel is on screen`,
    panel !== null && panel.x >= 0 && panel.y >= 0,
  )
  await page.screenshot({ path: `${outputDir}/reactions-${label}.png` })
  await page.getByRole('dialog').getByRole('button', { name: 'I want to talk' }).click()
  await page.waitForTimeout(800)
  check(
    `${label}: a signal from the chip reaches the others`,
    views
      .at(-1)
      ?.participants.some((participant) => participant.name === 'Ana' && participant.signal),
  )
  if ((await page.getByRole('dialog').count()) === 0) {
    await stage.getByRole('button', { name: 'Reactions and signals' }).click()
  }
  await page.getByRole('switch', { name: 'Allow throws' }).click()
  await page.waitForTimeout(800)
  check(`${label}: the facilitator turns throws off`, views.at(-1)?.throwsEnabled === false)

  guest.disconnect()
  await context.close()
}

await browser.close()
process.exit(failures.length ? 1 : 0)
