// The hand of cards of the first-person table: voting by click and by key, the reveal on the tags, and
// the hand locked while it is not the viewer's turn.
// Usage: node e2e/table-pov-hand.mjs <baseUrl> <outputDir>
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
const check = (label, ok) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`)
  if (!ok) failures.push(label)
}

const hideSoftwareRenderer = () => {
  for (const Context of [WebGLRenderingContext, WebGL2RenderingContext]) {
    const original = Context.prototype.getParameter
    Context.prototype.getParameter = function getParameter(name) {
      return name === 37446 ? 'Test GPU' : original.call(this, name)
    }
  }
}

const browser = await chromium.launch()

async function joinAs(roomId, name) {
  const socket = io(baseUrl, { transports: ['websocket'] })
  await new Promise((resolve) => socket.on('connect', resolve))
  const answer = await socket.timeout(5000).emitWithAck('room:join', { roomId, name })
  if (!answer.ok) throw new Error(`${name} could not join: ${JSON.stringify(answer)}`)
  return socket
}

for (const [theme, width, height, people] of [
  ['light', 1872, 1000, 8],
  ['dark', 800, 900, 18],
]) {
  const label = `${width}-${theme}`
  const context = await browser.newContext({ viewport: { width, height } })
  await context.addInitScript(hideSoftwareRenderer)
  await context.addInitScript((mode) => {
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
  const sockets = []
  for (let index = 1; index < people; index += 1) sockets.push(await joinAs(roomId, `P${index}`))
  await page.waitForTimeout(3000)

  const stage = page.locator('[data-pov-stage]')
  const five = stage.getByRole('button', { name: 'Vote 5', exact: true })
  await five.click()
  const chosen = stage.getByRole('button', { name: 'Remove vote 5' })
  await chosen.waitFor()
  check(`${label}: a click votes`, (await chosen.getAttribute('aria-pressed')) === 'true')
  await page.mouse.move(width / 2, 80)
  await page.keyboard.press('8')
  await stage.getByRole('button', { name: 'Remove vote 8' }).waitFor({ timeout: 3000 })
  check(`${label}: a key votes`, true)

  // The lean of the head toward the pointer must not carry the hand along.
  const spots = []
  for (const [x, y] of [
    [width / 2, 80],
    [20, height - 20],
  ]) {
    await page.mouse.move(x, y)
    await page.waitForTimeout(1200)
    spots.push(await stage.getByRole('button', { name: 'Remove vote 8' }).boundingBox())
  }
  check(
    `${label}: the hand stays put when the pointer moves`,
    Math.abs(spots[0].x - spots[1].x) < 2 && Math.abs(spots[0].y - spots[1].y) < 2,
  )
  await page.mouse.move(width / 2, 80)
  await page.waitForTimeout(1200)

  // Every card can be hit where it shows: the point at its left part belongs to it.
  const hittable = await stage.locator('[data-hand-card]').evaluateAll((buttons) =>
    buttons.every((button) => {
      const box = button.getBoundingClientRect()
      const hit = document.elementFromPoint(box.left + 14, box.top + box.height / 2)
      return hit === button || button.contains(hit)
    }),
  )
  check(`${label}: every card is reachable`, hittable)
  await page.screenshot({ path: `${outputDir}/hand-${label}.png` })

  const votes = ['1', '2', '3', '5', '8']
  for (const [index, socket] of sockets.entries()) {
    await socket.timeout(5000).emitWithAck('vote:cast', { card: votes[index % votes.length] })
  }
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${outputDir}/voted-${label}.png` })
  await page.keyboard.press('r')
  await page.waitForTimeout(6000)
  const tagTexts = await stage.locator('[data-seat-tag]').allTextContents()
  check(
    `${label}: every tag shows its vote`,
    tagTexts.length === people - 1 && tagTexts.every((text) => /[12358]/.test(text.slice(-1))),
  )
  check(`${label}: the hand is put down`, (await stage.locator('[data-hand-card]').count()) === 0)
  await page.screenshot({ path: `${outputDir}/revealed-${label}.png` })

  for (const socket of sockets) socket.disconnect()
  await context.close()
}

// A room with groups and no turn open: the hand is shown but cannot be played.
{
  const host = io(baseUrl, { transports: ['websocket'] })
  await new Promise((resolve) => host.on('connect', resolve))
  const created = await host
    .timeout(5000)
    .emitWithAck('room:create', { name: 'Host', deck: 'fibonacci' })
  const { roomId } = created.data
  await host.timeout(5000).emitWithAck('groups:set', { groups: [{ id: null, name: 'Dev' }] })

  const context = await browser.newContext({ viewport: { width: 1872, height: 1000 } })
  await context.addInitScript(hideSoftwareRenderer)
  await context.addInitScript(() => {
    localStorage.setItem('sprintkit:table-pov', 'enabled')
    localStorage.setItem('sprintkit:table3d', 'enabled')
  })
  const page = await context.newPage()
  page.on('pageerror', (error) => failures.push(error.message))
  await page.goto(`${baseUrl}/r/${roomId}`)
  await page.getByLabel('Your name').fill('Ana')
  await page.getByRole('button', { name: 'Join room' }).click()
  const hand = page.locator('[data-pov-stage] [data-hand-card]')
  await hand.first().waitFor()
  check(
    'turn closed: every card is disabled',
    await hand.evaluateAll((buttons) => buttons.every((button) => button.disabled)),
  )
  check('turn closed: the hand says why', (await page.locator('[data-turn-notice]').count()) === 1)
  await page.screenshot({ path: `${outputDir}/locked.png` })
  host.disconnect()
  await context.close()
}

await browser.close()
process.exit(failures.length ? 1 : 0)
