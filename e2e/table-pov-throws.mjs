// Throws across the first-person table: two browsers, one aims by the tag and at the felt, the other
// sees the flight end on the "you" chip. Also checks aiming ends with the throws switch.
// Usage: node e2e/table-pov-throws.mjs <baseUrl> <outputDir>
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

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

async function seat(theme, width = 1280) {
  const context = await browser.newContext({
    locale: 'en-US',
    viewport: { width, height: 800 },
  })
  await context.addInitScript((mode) => {
    for (const Context of [WebGLRenderingContext, WebGL2RenderingContext]) {
      const original = Context.prototype.getParameter
      Context.prototype.getParameter = function getParameter(name) {
        return name === 37446 ? 'Test GPU' : original.call(this, name)
      }
    }
    localStorage.setItem('sprintkit:table3d', 'enabled')
    localStorage.setItem('sprintkit:theme', mode)
  }, theme)
  const page = await context.newPage()
  page.on('pageerror', (error) => failures.push(error.message))
  return page
}

const flights = (page) => page.locator('.fixed.inset-0.z-40 > *')
const openPopover = (page) => page.getByRole('button', { name: 'Reactions and signals' }).click()
async function pick(page, name) {
  // The server refuses a second throw from the same person within its cooldown.
  await page.waitForTimeout(2200)
  await openPopover(page)
  await page.getByRole('button', { name, exact: true }).click()
}

// Where the flying item was last seen before it left the screen.
const lastFlightPoint = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve) => {
        let last = null
        const read = () => {
          const item = document.querySelector('.fixed.inset-0.z-40 > *')
          if (item) {
            const box = item.getBoundingClientRect()
            last = { x: box.left + box.width / 2, y: box.top + box.height / 2 }
          } else if (last) return resolve(last)
          requestAnimationFrame(read)
        }
        read()
        setTimeout(() => resolve(last), 6000)
      }),
  )

async function lookingAwayAndNarrow() {
  const ana = await seat('light', 800)
  await ana.goto(baseUrl)
  await ana.getByLabel('Your name').fill('Ana')
  await ana.getByRole('button', { name: 'Create a room' }).click()
  await ana.waitForURL(/\/r\//)
  const bia = await seat('light')
  await bia.goto(ana.url())
  await bia.getByLabel('Your name').fill('Bia')
  await bia.getByRole('button', { name: /join/i }).click()
  await bia.locator('[data-pov-stage] [data-seat-tag]').waitFor()
  await ana.waitForTimeout(3000)

  const biaStage = bia.locator('[data-pov-stage]')
  await biaStage.focus()
  for (let press = 0; press < 12; press += 1) await bia.keyboard.press('ArrowLeft')
  await bia.waitForTimeout(1000)
  check(
    'the felt is out of view when looking away',
    !(await biaStage.locator('[data-throw-table]').isVisible()),
  )
  await pick(ana, 'Paper ball')
  const landing = lastFlightPoint(bia)
  await ana
    .getByRole('button', { name: 'Throw at the table' })
    .click({ position: { x: 200, y: 150 } })
  const end = await landing
  check(
    'a table throw seen looking away still lands mid-screen',
    end !== null && end.x > 320 && end.x < 960 && end.y > 200 && end.y < 600,
    JSON.stringify(end),
  )

  await ana.locator('[data-pov-stage]').focus()
  for (let press = 0; press < 12; press += 1) await ana.keyboard.press('ArrowLeft')
  await ana.waitForTimeout(1000)
  await pick(ana, 'Paper ball')
  check(
    'aiming with the felt out of view still focuses a target',
    await ana
      .waitForFunction(() => document.activeElement?.matches('[data-aim-target]'), null, {
        timeout: 3000,
      })
      .then(
        () => true,
        () => false,
      ),
  )
  await ana.keyboard.press('Escape')

  await pick(ana, 'Tomato')
  await ana.getByRole('button', { name: 'Preferences' }).click()
  await ana.getByRole('button', { name: 'Português (Brasil)', exact: true }).click()
  // Escape would also cancel the aim, so the menu closes from its own button.
  await ana.getByRole('button', { name: 'Preferências' }).click()
  await ana.waitForTimeout(500)
  const bar = await ana.locator('[data-pov-stage] [role="status"].fixed > div').boundingBox()
  const covered = await ana.locator('[data-pov-stage] [data-hud-block]').evaluateAll(
    (blocks, box) =>
      blocks
        .map((block) => block.getBoundingClientRect())
        .filter(
          (block) =>
            block.width > 0 &&
            box.x < block.right &&
            block.left < box.x + box.width &&
            box.y < block.bottom &&
            block.top < box.y + box.height,
        )
        .map((block) => [block.x, block.y, block.width, block.height].map(Math.round).join()),
    bar,
  )
  check(
    'the aim bar covers no control at 800px in pt-BR',
    covered.length === 0,
    covered.join(' | '),
  )
  await ana.screenshot({ path: `${outputDir}/aiming-800-pt-br.png` })
  await ana.context().close()
  await bia.context().close()
}

// Mid round, with a vote cast and a throw aimed, the window shrinks below the stage and comes back.
async function shrinkAndRestore() {
  const ana = await seat('light')
  await ana.goto(baseUrl)
  await ana.getByLabel('Your name').fill('Ana')
  await ana.getByRole('button', { name: 'Create a room' }).click()
  await ana.waitForURL(/\/r\//)
  const stage = ana.locator('[data-pov-stage]')
  await stage.getByRole('button', { name: 'Vote 5', exact: true }).click()
  await pick(ana, 'Paper ball')
  await ana.setViewportSize({ width: 700, height: 800 })
  await stage.waitFor({ state: 'detached', timeout: 5000 })
  check('a narrow window falls back to 2D', (await ana.locator('[data-throw-table]').count()) === 1)
  // The 2D deck folds away after a vote and names it instead.
  check('the vote survives the fall back', (await ana.getByText(/Your vote\s*5/).count()) > 0)
  await ana.setViewportSize({ width: 1280, height: 800 })
  await stage.waitFor({ timeout: 10_000 })
  await stage.getByRole('button', { name: /\b5\b/, pressed: true }).waitFor()
  check(
    'the stage comes back with the same vote and one throw target',
    (await ana.locator('[data-throw-table]').count()) === 1,
  )
  await ana.context().close()
}

try {
  await shrinkAndRestore()
  await lookingAwayAndNarrow()
  for (const theme of ['light', 'dark']) {
    const ana = await seat(theme)
    await ana.goto(baseUrl)
    await ana.getByLabel('Your name').fill('Ana')
    await ana.getByRole('button', { name: 'Create a room' }).click()
    await ana.waitForURL(/\/r\//)
    const bia = await seat(theme)
    await bia.goto(ana.url())
    await bia.getByLabel('Your name').fill('Bia')
    await bia.getByRole('button', { name: /join/i }).click()
    const stage = ana.locator('[data-pov-stage]')
    const biaTag = stage.locator('[data-seat-tag]')
    await biaTag.waitFor()
    await bia.locator('[data-pov-stage] [data-seat-tag]').waitFor()
    await ana.waitForTimeout(3000)

    await pick(ana, 'Paper ball')
    const tagTarget = biaTag.getByRole('button', { name: 'Throw at Bia' })
    check(`${theme}: the tag becomes a target`, await tagTarget.isVisible())
    const feltTarget = stage.getByRole('button', { name: 'Throw at the table' })
    const felt = await feltTarget.boundingBox()
    const stageBox = await stage.boundingBox()
    check(
      `${theme}: the felt is a target inside the stage`,
      felt !== null &&
        felt.width > 200 &&
        felt.height > 60 &&
        felt.y >= stageBox.y - 1 &&
        felt.y + felt.height <= stageBox.y + stageBox.height + 1,
      JSON.stringify(felt),
    )
    const tagOnTop = await tagTarget.evaluate((button) => {
      const { left, top, width, height } = button.getBoundingClientRect()
      return document.elementFromPoint(left + width / 2, top + height / 2) === button
    })
    check(`${theme}: nothing covers the tag target`, tagOnTop)
    const bar = await ana.getByRole('button', { name: 'Cancel' }).boundingBox()
    const hand = await stage.getByRole('button', { name: 'Vote 5', exact: true }).boundingBox()
    check(
      `${theme}: the aim bar stays clear of the hand`,
      bar.y + bar.height <= hand.y,
      `bar ends ${Math.round(bar.y + bar.height)}, hand starts ${Math.round(hand.y)}`,
    )
    await ana.screenshot({ path: `${outputDir}/aiming-${theme}.png` })

    const tagBefore = await biaTag.boundingBox()
    // The wobble is on the avatar, which the tag holds still around.
    const wobbled = biaTag.locator('[data-participant-id]').evaluate(
      (avatar) =>
        new Promise((resolve) => {
          const start = performance.now()
          const read = () => {
            if (avatar.getAnimations().length > 0) resolve(true)
            else if (performance.now() - start > 6000) resolve(false)
            else requestAnimationFrame(read)
          }
          read()
        }),
    )
    const landing = lastFlightPoint(bia)
    await tagTarget.click()
    await flights(ana).first().waitFor({ timeout: 5000 })
    check(`${theme}: the throw flies on the thrower's screen`, true)
    const end = await landing
    const chip = await bia
      .locator('[data-pov-stage] [data-participant-id]')
      .evaluateAll(
        (elements) =>
          elements
            .filter((element) => !element.closest('[data-seat-tag]'))
            .map((element) => element.parentElement.getBoundingClientRect().toJSON())[0],
      )
    check(
      `${theme}: the flight ends on the "you" chip`,
      end !== null &&
        end.x >= chip.left - 24 &&
        end.x <= chip.right + 24 &&
        end.y >= chip.top - 24 &&
        end.y <= chip.bottom + 24,
      `${JSON.stringify(end)} vs ${JSON.stringify(chip)}`,
    )
    check(`${theme}: the avatar wobbles when hit`, await wobbled)
    const tagAfter = await biaTag.boundingBox()
    check(
      `${theme}: the wobble leaves the tag where it was`,
      Math.abs(tagAfter.x - tagBefore.x) < 2 && Math.abs(tagAfter.y - tagBefore.y) < 2,
    )

    await pick(ana, 'Confetti')
    // The corners of the box are outside the oval, and the plaque covers the far side.
    await feltTarget.click({ position: { x: felt.width * 0.3, y: felt.height * 0.55 } })
    await flights(bia).first().waitFor({ timeout: 5000 })
    check(`${theme}: a throw at the felt flies on the other screen`, true)

    await pick(ana, 'Tomato')
    check(
      `${theme}: a tomato is refused at the tag`,
      await biaTag.getByRole('button', { name: /tomatoes only fly at the table/ }).isDisabled(),
    )
    await ana.keyboard.press('Escape')
    check(`${theme}: Escape stops aiming`, (await feltTarget.count()) === 0)

    if (theme === 'light') {
      await pick(bia, 'Paper ball')
      await bia.getByRole('button', { name: 'Cancel' }).waitFor()
      await openPopover(ana)
      await ana.getByRole('switch', { name: 'Allow throws' }).click()
      await ana.keyboard.press('Escape')
      const ended = await bia
        .getByRole('button', { name: 'Cancel' })
        .waitFor({ state: 'detached', timeout: 5000 })
        .then(
          () => true,
          () => false,
        )
      check('turning throws off ends aiming', ended)
    }
    await ana.getByRole('button', { name: 'Vote 5', exact: true }).click()
    await bia.getByRole('button', { name: 'Vote 5', exact: true }).click()
    await ana.waitForTimeout(800)
    check(
      `${theme}: the rim is unlit before the reveal`,
      (await stage.getAttribute('data-consensus')) === null,
    )
    await ana.getByRole('button', { name: 'Reveal cards' }).click()
    await ana.waitForTimeout(12_000)
    check(
      `${theme}: the rim lights on consensus`,
      (await stage.getAttribute('data-consensus')) === 'true',
    )
    await ana.screenshot({ path: `${outputDir}/consensus-${theme}.png` })

    await ana.context().close()
    await bia.context().close()
  }
} catch (error) {
  check('unexpected', false, error.message.split('\n')[0])
} finally {
  await browser.close()
}

process.exit(failures.length ? 1 : 0)
