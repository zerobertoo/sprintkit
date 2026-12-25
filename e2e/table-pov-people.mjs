// Colleagues around the first-person table, in rooms of 2, 8 and 18: each one is drawn, and the frame
// stays within its draw-call budget.
// Usage: node e2e/table-pov-people.mjs <baseUrl> <outputDir>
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

const NAMES =
  'Bia Caio Duda Enzo Fabi Gabi Hugo Iara Joao Kika Lia Mel Nina Otto Pedro Rafa Sol'.split(' ')
const MAX_DRAW_CALLS = 250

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

const browser = await chromium.launch({
  // The stage is judged on frame times, which software rendering cannot meet.
  channel: 'chromium',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
})

async function join_(roomId, name) {
  const socket = io(baseUrl, { transports: ['websocket'] })
  await new Promise((resolve) => socket.on('connect', resolve))
  const answer = await socket.timeout(5000).emitWithAck('room:join', { roomId, name })
  if (!answer.ok) throw new Error(`${name} could not join: ${JSON.stringify(answer)}`)
  return socket
}

for (const people of [2, 8, 18]) {
  for (const [theme, width, height] of [
    ['light', 1872, 1000],
    ['dark', 800, 900],
  ]) {
    const label = `${people}p-${width}-${theme}`
    const context = await browser.newContext({ locale: 'en-US', viewport: { width, height } })
    await context.addInitScript(hideSoftwareRenderer)
    await context.addInitScript((mode) => {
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
    for (const name of NAMES.slice(0, people - 1)) sockets.push(await join_(roomId, name))
    // One of them drops, so the faded look is on screen too.
    if (people > 2) sockets.at(-1).disconnect()
    await page.waitForTimeout(4000)

    const stage = page.locator('[data-pov-stage]')
    check(`${label}: stage with a canvas`, (await stage.locator('canvas').count()) === 1)
    // The probe writes the attribute once per frame.
    const framesPerSecond = await stage.evaluate(
      (element) =>
        new Promise((resolve) => {
          let frames = 0
          const observer = new MutationObserver((records) => {
            frames += records.length
          })
          observer.observe(element, { attributeFilter: ['data-draw-calls'] })
          setTimeout(() => {
            observer.disconnect()
            resolve(frames / 4)
          }, 4000)
        }),
    )
    console.log(`     ${label}: ${framesPerSecond} frames per second at rest`)
    check(`${label}: no faster than the idle rate at rest`, framesPerSecond <= 35)
    // Ambient motion stops above 15 seats, so a crowded table draws nothing at rest.
    if (people <= 15) check(`${label}: idle motion keeps drawing`, framesPerSecond >= 20)
    const drawCalls = Number(await stage.getAttribute('data-draw-calls'))
    check(`${label}: ${drawCalls} draw calls`, drawCalls > 0 && drawCalls < MAX_DRAW_CALLS)
    await page.screenshot({ path: `${outputDir}/${label}.png` })

    const tags = stage.locator('[data-seat-tag]')
    check(`${label}: a tag per colleague`, (await tags.count()) === people - 1)
    const boxes = await stage
      .locator('[data-seat-tag]:not([data-off-frame])')
      .evaluateAll((elements) =>
        elements.map((element) => element.getBoundingClientRect().toJSON()),
      )
    const covering = boxes.some((first, index) =>
      boxes
        .slice(index + 1)
        .some(
          (second) =>
            first.left < second.right &&
            second.left < first.right &&
            first.top < second.bottom &&
            second.top < first.bottom,
        ),
    )
    check(`${label}: tags do not cover each other`, !covering)

    const unseen = await stage.locator('[data-seat-tag][data-off-frame]').count()
    const counted = (await stage.locator('[data-offscreen]').allTextContents()).map(Number)
    check(
      `${label}: the ${unseen} out of the frame are counted`,
      counted.reduce((total, side) => total + side, 0) === unseen,
    )
    if (unseen > 0) {
      const away = stage.locator('[data-seat-tag][data-off-frame]').first()
      const opacity = () => away.evaluate((element) => getComputedStyle(element).opacity)
      check(`${label}: a tag out of the frame is not drawn`, (await opacity()) === '0')
      const awayName = await away
        .locator('[title]')
        .last()
        .evaluate(
          (element) => element.closest('[data-seat-tag]').querySelector('.truncate').textContent,
        )
      await sockets[NAMES.indexOf(awayName)]
        .timeout(5000)
        .emitWithAck('reaction:send', { kind: 'agree' })
      await page.waitForTimeout(300)
      check(`${label}: it comes back while reacting`, (await opacity()) === '1')

      const turned = () => stage.getAttribute('data-look-yaw')
      await stage.locator('[data-offscreen]').first().click()
      check(`${label}: the counter turns the head`, (await turned()) !== '0.00')
      await page.getByRole('button', { name: 'Look ahead' }).click()
      await page.waitForTimeout(800)
    }

    // The signal's text shows on focus, not only as an icon.
    await sockets[0].timeout(5000).emitWithAck('signal:set', { signal: 'hand' })
    await page.waitForTimeout(800)
    const details = tags.filter({ hasText: 'Bia' }).locator('[data-seat-details]')
    check(`${label}: details hidden at rest`, !(await details.isVisible()))
    await page.getByRole('button', { name: 'Options for Bia' }).focus()
    check(`${label}: details shown on focus`, await details.isVisible())

    // Somebody arriving, or leaving a full table, must not close the menu the facilitator has open.
    await page.getByRole('button', { name: 'Options for Bia' }).click()
    if (people < 18) sockets.push(await join_(roomId, 'Zeca'))
    else sockets[5].disconnect()
    await page.waitForTimeout(1500)
    check(`${label}: the menu stays open`, (await page.locator('[data-seat-menu]').count()) === 1)

    for (const socket of sockets) socket.disconnect()
    await context.close()
  }
}

await browser.close()
process.exit(failures.length ? 1 : 0)
