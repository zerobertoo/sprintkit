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

const browser = await chromium.launch()

async function seat(theme) {
  const context = await browser.newContext({
    locale: 'en-US',
    viewport: { width: 1280, height: 800 },
  })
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

try {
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
