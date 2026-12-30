// Details of the first-person table: tags and menus that follow people, the hand at its edges, the
// throw target and a reveal that moves nothing in Portuguese either.
// Usage: node e2e/table-pov-polish.mjs <baseUrl> <outputDir>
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

const sockets = []
async function join_(roomId, name) {
  const socket = io(baseUrl, { transports: ['websocket'] })
  await new Promise((resolve) => socket.on('connect', resolve))
  const answer = await socket.timeout(5000).emitWithAck('room:join', { roomId, name })
  if (!answer.ok) throw new Error(`${name} could not join: ${JSON.stringify(answer)}`)
  sockets.push(socket)
}

async function openRoom({ width = 1280, height = 800, language = 'en', prepare } = {}) {
  const context = await browser.newContext({ locale: 'en-US', viewport: { width, height } })
  await prepare?.(context)
  await context.addInitScript((lang) => {
    for (const Context of [WebGLRenderingContext, WebGL2RenderingContext]) {
      const original = Context.prototype.getParameter
      Context.prototype.getParameter = function getParameter(name) {
        return name === 37446 ? 'Test GPU' : original.call(this, name)
      }
    }
    localStorage.setItem('sprintkit:table3d', 'enabled')
    localStorage.setItem('sprintkit:language', lang)
  }, language)
  const page = await context.newPage()
  page.on('pageerror', (error) => failures.push(error.message))
  await page.goto(baseUrl)
  const portuguese = language === 'pt-BR'
  await page.getByLabel(portuguese ? 'Seu nome' : 'Your name').fill('Ana')
  await page.getByRole('button', { name: portuguese ? /Criar .*sala/ : 'Create a room' }).click()
  await page.waitForURL(/\/r\//)
  await page.locator('[data-pov-stage] canvas').waitFor()
  await page.locator('[data-pov-loading]').waitFor({ state: 'detached' })
  return { page, roomId: page.url().split('/r/')[1], stage: page.locator('[data-pov-stage]') }
}

async function tagsAndMenu() {
  const { page, roomId, stage } = await openRoom()
  await join_(roomId, 'Bia')
  const bia = stage.locator('[data-seat-tag]').filter({ hasText: 'Bia' })
  await bia.waitFor()
  await page.waitForTimeout(2500)

  const walk = bia.evaluate(
    (tag) =>
      new Promise((resolve) => {
        const seen = new Set()
        const start = performance.now()
        const read = () => {
          seen.add(tag.style.transform)
          if (performance.now() - start < 2500) requestAnimationFrame(read)
          else resolve(seen.size)
        }
        read()
      }),
  )
  await join_(roomId, 'Caio')
  const positions = await walk
  check('the tag walks with its person', positions >= 6, `${positions} positions`)
  await page.waitForTimeout(2000)

  await bia.getByText('Bia', { exact: true }).click()
  const menu = page.locator('[data-seat-menu]')
  check('the name opens the seat menu too', await menu.isVisible())
  await bia.getByText('Bia', { exact: true }).click()
  check('a second click on the name closes it', !(await menu.isVisible()))
  await bia.getByRole('button', { name: 'Options for Bia' }).click()

  const offset = async () => {
    const panel = await menu.boundingBox()
    const tag = await bia.boundingBox()
    return { dx: panel.x - tag.x, tagX: tag.x }
  }
  const before = await offset()
  await stage.focus()
  await page.keyboard.press('ArrowLeft')
  await page.waitForTimeout(1500)
  const after = await offset()
  check(
    'the open menu follows its tag',
    Math.abs(after.tagX - before.tagX) > 20 && Math.abs(after.dx - before.dx) < 4,
    JSON.stringify({ before, after }),
  )
  await page.context().close()
}

async function handEdges() {
  const { page, stage } = await openRoom()
  await page.waitForTimeout(2500)
  const five = stage.getByRole('button', { name: 'Vote 5', exact: true })
  const rest = await five.boundingBox()

  await page.mouse.move(rest.x + rest.width / 2, rest.y + rest.height / 2)
  await page.waitForTimeout(900)
  const bottomEdge = await five.evaluate(
    (button, { x, y }) => ({
      lifted: button.getBoundingClientRect().y,
      stillHit: button.contains(document.elementFromPoint(x, y)),
    }),
    { x: rest.x + rest.width / 2, y: rest.y + rest.height - 3 },
  )
  check(
    'a lifted card still covers the edge it rose from',
    rest.y - bottomEdge.lifted > 10 && bottomEdge.stillHit,
    JSON.stringify({ rest: rest.y, ...bottomEdge }),
  )

  await page.keyboard.press('r')
  await page.waitForTimeout(6000)
  // A disabled card does not report that the pointer left it.
  await page.mouse.move(640, 100)
  await page.keyboard.press('n')
  await page.waitForTimeout(2000)
  const next = await five.boundingBox()
  check(
    'no card stays raised into the next round',
    Math.abs(next.y - rest.y) < 2,
    `${rest.y} -> ${next.y}`,
  )

  await page.mouse.move(640, 100)
  await five.focus()
  await page.keyboard.press('r')
  await page.waitForTimeout(6000)
  await page.keyboard.press('n')
  await page.waitForTimeout(2000)
  const afterFocus = await five.evaluate((button) => ({
    y: button.getBoundingClientRect().y,
    focused: button === document.activeElement,
  }))
  check(
    'a card that lost the focus while locked is not left raised',
    afterFocus.focused || Math.abs(afterFocus.y - rest.y) < 2,
    JSON.stringify({ rest: rest.y, afterFocus }),
  )

  await stage.focus()
  for (let press = 0; press < 10; press += 1) await page.keyboard.press('ArrowLeft')
  await page.waitForTimeout(1500)
  const onStage = await stage.evaluate((node) => {
    const bounds = node.getBoundingClientRect()
    return [...node.querySelectorAll('[data-hand-card]')].filter((button) => {
      const box = button.getBoundingClientRect()
      return (
        box.right > bounds.left &&
        box.left < bounds.right &&
        box.bottom > bounds.top &&
        box.top < bounds.bottom
      )
    }).length
  })
  check('cards behind the camera leave the stage', onStage === 0, `${onStage} still on it`)

  await page.keyboard.press('Home')
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: 'Reactions and signals' }).click()
  await page.getByRole('button', { name: 'Paper ball', exact: true }).click()
  const felt = stage.locator('[data-throw-table]')
  const feltBox = await felt.boundingBox()
  const limit = await stage.evaluate(
    (node) =>
      node.getBoundingClientRect().bottom -
      Number.parseFloat(node.style.getPropertyValue('--hand-clearance')),
  )
  check(
    'the felt target ends above the hand',
    feltBox.y + feltBox.height <= limit + 1,
    `felt ends ${feltBox.y + feltBox.height}, limit ${limit}`,
  )
  check(
    'the felt target has the shape of the felt',
    (await felt.locator('button').evaluate((node) => getComputedStyle(node).clipPath)).startsWith(
      'polygon(',
    ),
  )
  await page.screenshot({ path: `${outputDir}/felt-target.png` })
  await page.context().close()
}

async function aimingAndResults() {
  const { page, roomId, stage } = await openRoom({ width: 800, height: 900 })
  await join_(roomId, 'Bia')
  await page.waitForTimeout(2500)
  await stage.getByRole('button', { name: 'Vote 5', exact: true }).click()
  await stage.getByRole('button', { name: 'Reveal cards' }).click()
  await page.waitForTimeout(6000)
  await stage.getByRole('button', { name: 'Distribution' }).click()
  await page.getByRole('button', { name: 'Reactions and signals' }).click()
  await page.getByRole('button', { name: 'Paper ball', exact: true }).click()
  const order = await stage.evaluate((node) => ({
    drawer: Number(getComputedStyle(node.querySelector('[data-results-drawer]')).zIndex),
    tags: Number(getComputedStyle(node.querySelector('[data-seat-tag]').parentElement).zIndex),
  }))
  check('the open results stay above aiming tags', order.drawer > order.tags, JSON.stringify(order))
  await page.context().close()
}

async function portugueseReveal() {
  const { page, stage } = await openRoom({ language: 'pt-BR' })
  await page.waitForTimeout(2500)
  await stage.locator('[data-hand-card]').nth(3).click()
  await page.waitForTimeout(800)
  const boxes = () =>
    stage.locator('[data-hud-block], [data-hud-summary]').evaluateAll((blocks) =>
      blocks
        .map((block) => block.getBoundingClientRect())
        .filter((box) => box.width > 0 && box.height > 0)
        .map(({ x, y, width, height }) => [x, y, width, height].map(Math.round).join()),
    )
  const before = await boxes()
  await page.keyboard.press('r')
  await page.waitForTimeout(6000)
  const after = await boxes()
  check(
    'pt-BR: the reveal moves no block',
    before.every((box) => after.includes(box)),
    `${before.join(' | ')} -> ${after.join(' | ')}`,
  )
  await page.context().close()
}

async function heightLimit() {
  const { page, stage } = await openRoom()
  const header = 800 - (await stage.boundingBox()).height
  const resizeStageTo = async (height) => {
    await page.setViewportSize({ width: 1280, height: Math.round(header + height) })
    await page.waitForTimeout(1500)
    return stage.count()
  }
  check('a stage just under the limit falls back to 2D', (await resizeStageTo(470)) === 0)
  check('it does not come back with a few pixels to spare', (await resizeStageTo(490)) === 0)
  check('it comes back once there is room', (await resizeStageTo(520)) === 1)
  await page.context().close()
}

// As an energy saver does: every frame callback waits for the next 33 ms beat.
const capFramesAt30 = (context) =>
  context.addInitScript(() => {
    window.requestAnimationFrame = (callback) =>
      setTimeout(() => callback(performance.now()), 33 - (performance.now() % 33))
    window.cancelAnimationFrame = (handle) => clearTimeout(handle)
  })

async function cappedBrowser() {
  const { page, stage } = await openRoom({ prepare: capFramesAt30 })
  await page.waitForTimeout(1500)
  await stage.focus()
  for (let step = 0; step < 120; step += 1) {
    await page.keyboard.press(step % 16 < 8 ? 'ArrowLeft' : 'ArrowRight')
    await page.waitForTimeout(60)
  }
  check('a browser capped at 30 frames a second keeps the stage', (await stage.count()) === 1)
  await page.context().close()
}

const scenarios = [
  tagsAndMenu,
  handEdges,
  aimingAndResults,
  portugueseReveal,
  heightLimit,
  cappedBrowser,
]
for (const scenario of scenarios) {
  try {
    await scenario()
  } catch (error) {
    check(scenario.name, false, error.message)
  }
}

for (const socket of sockets) socket.disconnect()
await browser.close()
process.exit(failures.length ? 1 : 0)
