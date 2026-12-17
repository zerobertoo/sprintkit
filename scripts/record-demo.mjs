// Records the README demo: two browsers side by side playing one full round.
// Usage: pnpm build && node scripts/record-demo.mjs [output.gif]
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright'

const outputPath = resolve(process.argv[2] ?? 'docs/demo.gif')
const port = 3217
const baseUrl = `http://127.0.0.1:${port}`
// Tall enough for the whole room (table and deck) to fit without scrolling.
const viewport = { width: 800, height: 980 }
const gifWidth = 1000
const framesPerSecond = 10
const typingDelayMs = 90

const workDirectory = mkdtempSync(join(tmpdir(), 'sprintkit-demo-'))
mkdirSync(resolve(outputPath, '..'), { recursive: true })

const server = spawn(process.execPath, ['apps/server/src/index.ts'], {
  env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
  stdio: 'ignore',
})

const pause = (milliseconds) => new Promise((done) => setTimeout(done, milliseconds))

async function waitForServer() {
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      if ((await fetch(`${baseUrl}/health`)).ok) return
    } catch {
      // The server is still starting.
    }
    await pause(200)
  }
  throw new Error('The server did not start. Did you run "pnpm build"?')
}

async function joinRoomAs(browser, roomUrl, name) {
  const context = await browser.newContext({ viewport })
  const page = await context.newPage()
  await page.goto(roomUrl)
  await page.getByLabel('Your name').fill(name)
  await page.getByRole('button', { name: 'Join room' }).click()
  await page.getByRole('button', { name: 'Vote 5' }).waitFor()
  return page
}

function encodeGif(hostVideo, guestVideo) {
  const filter = [
    '[0:v][1:v]hstack=inputs=2:shortest=1',
    `fps=${framesPerSecond}`,
    `scale=${gifWidth}:-1:flags=lanczos`,
    'split[frames][forPalette]',
    '[forPalette]palettegen=max_colors=64[palette]',
    '[frames][palette]paletteuse=dither=bayer:bayer_scale=4',
  ].join(',')
  const result = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-loglevel',
      'error',
      '-ss',
      '0.4',
      '-i',
      hostVideo,
      '-ss',
      '0.4',
      '-i',
      guestVideo,
      '-filter_complex',
      filter,
      '-loop',
      '0',
      outputPath,
    ],
    { stdio: 'inherit' },
  )
  if (result.status !== 0) throw new Error('ffmpeg failed')
}

try {
  await waitForServer()
  const browser = await chromium.launch()

  const recorded = { recordVideo: { dir: workDirectory, size: viewport }, viewport }
  const hostContext = await browser.newContext(recorded)
  const guestContext = await browser.newContext(recorded)
  const host = await hostContext.newPage()
  const guest = await guestContext.newPage()

  // The guest shows the home page from the first frame, so the right half of the GIF is never blank.
  await guest.goto(baseUrl)
  // Planning poker is "coming soon" on the home page; the preview flag unlocks it.
  await host.goto(`${baseUrl}/?preview=poker`)
  await pause(1500)
  await host.getByLabel('Your name').pressSequentially('Alice', { delay: typingDelayMs })
  await pause(500)
  await host.getByRole('button', { name: 'Planning poker' }).click()
  await pause(400)
  await host.getByRole('button', { name: 'Create a room' }).click()
  await host.waitForURL(/\/r\//)
  const roomUrl = host.url()
  await pause(1500)

  await guest.goto(roomUrl)
  await pause(800)
  await guest.getByLabel('Your name').pressSequentially('Bruno', { delay: typingDelayMs })
  await pause(400)
  await guest.getByRole('button', { name: 'Join room' }).click()
  await pause(1000)

  const carla = await joinRoomAs(browser, roomUrl, 'Carla')
  await pause(700)
  const diego = await joinRoomAs(browser, roomUrl, 'Diego')
  await pause(1500)

  await host.getByRole('button', { name: 'Vote 5' }).click()
  await pause(900)
  await guest.getByRole('button', { name: 'Vote 8' }).click()
  await pause(900)
  await carla.getByRole('button', { name: 'Vote 5' }).click()
  await pause(700)
  await diego.getByRole('button', { name: 'Vote 13' }).click()
  await pause(1500)

  await host.getByRole('button', { name: 'Reveal cards' }).click()
  await pause(6000)

  await host.getByRole('button', { name: 'New round' }).click()
  await pause(1500)

  await hostContext.close()
  await guestContext.close()
  const hostVideo = await host.video()?.path()
  const guestVideo = await guest.video()?.path()
  await browser.close()
  if (!hostVideo || !guestVideo) throw new Error('Playwright did not produce the videos')

  encodeGif(hostVideo, guestVideo)
  const megabytes = (statSync(outputPath).size / 1024 / 1024).toFixed(1)
  console.log(`Wrote ${outputPath} (${megabytes} MB)`)
} finally {
  server.kill()
  rmSync(workDirectory, { recursive: true, force: true })
}
