import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { povFov, povPose } from '../apps/web/src/lib/table-pov/camera.ts'
import { MIRROR_SIZE, mirrorPlacement } from '../apps/web/src/lib/table-pov/mirror-placement.ts'

const require = createRequire(new URL('../apps/web/package.json', import.meta.url))
const { io } = require('socket.io-client')

const baseUrl = process.argv[2] ?? 'http://127.0.0.1:3000'
const outputDir = process.argv[3] ?? join(tmpdir(), 'sprintkit-pov-shots')
mkdirSync(outputDir, { recursive: true })

const NAMES =
  'Bia Caio Duda Enzo Fabi Gabi Hugo Iara Joao Kika Lia Mel Nina Otto Pedro Rafa Sol'.split(' ')
const TEXT = {
  en: {
    name: 'Your name',
    create: 'Create a room',
    face: 'New face',
    table: '3D table',
    mirror: 'Mirror',
  },
  'pt-BR': {
    name: 'Seu nome',
    create: /Criar .*sala/,
    face: 'Novo rosto',
    table: 'Mesa 3D',
    mirror: 'Espelho',
  },
}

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
  channel: 'chromium',
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
})

async function openPage({ width, height, language = 'en', theme = 'light', storageState }) {
  const context = await browser.newContext({
    locale: 'en-US',
    viewport: { width, height },
    storageState,
  })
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
  return { page, context }
}

async function openRoom({ people = 1, ...view }) {
  const { page, context } = await openPage(view)
  await page.goto(baseUrl)
  await page.getByLabel(TEXT[view.language ?? 'en'].name).fill('Ana')
  await page.getByRole('button', { name: TEXT[view.language ?? 'en'].create }).click()
  await page.waitForURL(/\/r\//)
  const roomId = page.url().split('/r/')[1]
  const sockets = []
  for (const name of NAMES.slice(0, people - 1)) {
    const socket = io(baseUrl, { transports: ['websocket'] })
    await new Promise((resolve) => socket.on('connect', resolve))
    await socket.timeout(5000).emitWithAck('room:join', { roomId, name })
    sockets.push(socket)
  }
  await page.waitForTimeout(3000)
  return { page, context, sockets }
}

async function mirrorClip(page, people) {
  const box = await page.locator('[data-pov-stage] canvas').boundingBox()
  const { position, pitch } = povPose(people)
  const halfTan = Math.tan((povFov(people, box.width / box.height) * Math.PI) / 360)
  // The default deck of a new room.
  const { position: spot, scale } = mirrorPlacement(people, box, 10)
  const [x, y, z] = spot
  const points = [-1, 1].flatMap((side) =>
    [0, MIRROR_SIZE.height * scale].map((rise) => {
      const up = y + rise - position[1]
      const back = z - position[2]
      const depth = -(back * Math.cos(pitch) - up * Math.sin(pitch))
      const screenUp = up * Math.cos(pitch) + back * Math.sin(pitch)
      const across = x + (side * MIRROR_SIZE.width * scale) / 2
      return {
        x: box.x + (box.width / 2) * (1 + across / depth / ((halfTan * box.width) / box.height)),
        y: box.y + (box.height / 2) * (1 - screenUp / depth / halfTan),
      }
    }),
  )
  const left = Math.min(...points.map((point) => point.x))
  const top = Math.min(...points.map((point) => point.y))
  return {
    x: left,
    y: top,
    width: Math.max(...points.map((point) => point.x)) - left,
    height: Math.max(...points.map((point) => point.y)) - top,
  }
}

const mirrorButton = (page, language = 'en') =>
  page.getByRole('button', { name: TEXT[language].mirror, exact: true })

async function openMirror(page, language) {
  await mirrorButton(page, language).click()
  await page.waitForTimeout(1500)
}

const drawsOf = async (page) =>
  Number((await page.locator('[data-pov-stage]').getAttribute('data-mirror-draws')) ?? 0)

{
  const { page, context } = await openRoom({ width: 1872, height: 1000 })
  check('the mirror starts closed', (await drawsOf(page)) === 0)
  check('the button says so', (await mirrorButton(page).getAttribute('aria-pressed')) === 'false')
  const spot = await mirrorClip(page, 1)
  const bare = await page.screenshot({ clip: spot })
  await openMirror(page)
  check('the button opens the mirror', !bare.equals(await page.screenshot({ clip: spot })))
  await openMirror(page)
  check('closing leaves the table as it was', bare.equals(await page.screenshot({ clip: spot })))
  await openMirror(page)
  const first = await drawsOf(page)
  check(`the mirror is drawn (${first})`, first >= 1)
  await page.waitForTimeout(3000)
  check('a still character is not redrawn', (await drawsOf(page)) === first)

  const clip = await mirrorClip(page, 1)
  const shots = []
  for (let face = 0; face < 16; face += 1) {
    const before = await drawsOf(page)
    const shot = await page.screenshot({ clip, path: `${outputDir}/face-${face}.png` })
    shots.push(shot)
    await page.getByRole('button', { name: TEXT.en.face }).click()
    await page.waitForTimeout(900)
    if (face === 0) {
      check('a new face redraws the mirror', (await drawsOf(page)) > before)
      check('a new face changes the mirror', !shot.equals(await page.screenshot({ clip })))
    }
  }

  const beforeTheme = await drawsOf(page)
  await page.getByRole('button', { name: 'Preferences' }).click()
  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  await page.keyboard.press('Escape')
  await page.waitForTimeout(1500)
  check('the theme redraws the mirror', (await drawsOf(page)) > beforeTheme)

  const toggle = page.getByRole('button', { name: TEXT.en.table })
  await toggle.click()
  await page.waitForTimeout(1500)
  await toggle.click()
  await page.waitForTimeout(3000)
  check('the mirror is closed again', (await drawsOf(page)) === 0)
  await openMirror(page)
  check('the mirror is back with the 3D table', (await drawsOf(page)) >= 1)
  await page.screenshot({ path: `${outputDir}/back.png` })
  await context.close()
}

for (const people of [2, 4, 8, 18]) {
  // One room for all the sizes: the server limits how many rooms one address creates per minute.
  const room = await openRoom({ width: 1872, height: 1000, people })
  const url = room.page.url()
  const storageState = await room.context.storageState()
  await room.context.close()
  for (const [width, height, language, theme] of [
    [1024, 600, 'en', 'light'],
    [1872, 640, 'pt-BR', 'dark'],
    [800, 900, 'pt-BR', 'dark'],
    [1872, 1000, 'en', 'light'],
  ]) {
    const label = `${people}p-${width}x${height}-${theme}`
    const { page, context } = await openPage({ width, height, language, theme, storageState })
    await page.goto(url)
    await page.waitForTimeout(3000)
    await openMirror(page, language)
    check(`${label}: mirror drawn`, (await drawsOf(page)) >= 1)
    const clip = await mirrorClip(page, people)
    const covering = await page
      .locator('[data-pov-stage] :is([data-seat-tag]:not([data-off-frame]), [data-hud-block])')
      .evaluateAll(
        (elements, mirror) =>
          elements
            .map((element) => element.getBoundingClientRect())
            .filter(
              (box) =>
                box.width > 0 &&
                box.left < mirror.x + mirror.width &&
                box.right > mirror.x &&
                box.top < mirror.y + mirror.height &&
                box.bottom > mirror.y,
            ).length,
        clip,
      )
    check(`${label}: no tag or hud block over the mirror`, covering === 0)
    await page.screenshot({ path: `${outputDir}/${label}.png` })
    await page.screenshot({ clip, path: `${outputDir}/${label}-mirror.png` })
    await context.close()
  }
  for (const socket of room.sockets) socket.disconnect()
}

await browser.close()
process.exit(failures.length ? 1 : 0)
