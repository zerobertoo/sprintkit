// Poker room with 3, 9 and 18 people: captures the table before aiming, while aiming and while a throw flies,
// in en/pt-BR x light/dark x 390/800/1872 px, and asserts that no seat, the deck strip or the page height moves.
// Usage: node e2e/poker-throws-capture.mjs <baseUrl> <outputDir>
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

const baseUrl = process.argv[2] ?? 'http://127.0.0.1:3000'
const outputDir = process.argv[3] ?? join(tmpdir(), 'sprintkit-throw-shots')
mkdirSync(outputDir, { recursive: true })

const WIDTHS = [
  { name: '390', width: 390, height: 844 },
  { name: '800', width: 800, height: 900 },
  { name: '1872', width: 1872, height: 1000 },
]
const PEOPLE = [3, 9, 18]
const THROW_COOLDOWN_MS = 2200
const COPY = {
  'en-US': {
    name: 'Your name',
    create: 'Create a room',
    join: 'Join room',
    open: 'Reactions and signals',
    item: 'Confetti',
    table: 'Throw at the table',
    cancel: 'Cancel',
  },
  'pt-BR': {
    name: 'Seu nome',
    create: 'Criar uma sala',
    join: 'Entrar na sala',
    open: 'Reações e sinais',
    item: 'Confete',
    table: 'Jogar na mesa',
    cancel: 'Cancelar',
  },
}

const failures = []
const check = (label, ok) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`)
  if (!ok) failures.push(label)
}

// Seats are measured on the page (scroll-independent) and the pinned deck by its size: a click that scrolls
// the page is not a layout shift, but a seat that slides on the page or a deck that grows is.
const layoutOf = (page) =>
  page.evaluate(() => {
    const onPage = (element) => {
      const box = element.getBoundingClientRect().toJSON()
      const top = box.top + window.scrollY
      return { x: box.x, y: top, width: box.width, height: box.height }
    }
    const deck = document.querySelector('section[aria-labelledby="deck-title"]')
    return JSON.stringify({
      boxes: [...document.querySelectorAll('.seat')].map(onPage),
      deck: { width: deck.offsetWidth, height: deck.offsetHeight },
      height: document.documentElement.scrollHeight,
    })
  })
// A fractional scroll position alone moves a box by a fraction of a pixel.
const SUBPIXEL_TOLERANCE = 0.5
const isSameLayout = (before, after) => {
  const first = JSON.parse(before)
  const second = JSON.parse(after)
  return (
    first.height === second.height &&
    first.deck.width === second.deck.width &&
    first.deck.height === second.deck.height &&
    first.boxes.length === second.boxes.length &&
    first.boxes.every((box, index) =>
      Object.entries(box).every(
        ([side, value]) => Math.abs(second.boxes[index][side] - value) <= SUBPIXEL_TOLERANCE,
      ),
    )
  )
}
// Names what moved, so a failure points at a box instead of just saying "something".
const describeShift = (before, after) => {
  const first = JSON.parse(before)
  const second = JSON.parse(after)
  const moved = first.boxes
    .map((box, index) => ({
      index,
      dy: second.boxes[index]?.y - box.y,
      dx: second.boxes[index]?.x - box.x,
    }))
    .filter(({ dx, dy }) => dx !== 0 || dy !== 0)
  return `height ${first.height}->${second.height}; deck ${JSON.stringify(first.deck)} -> ${JSON.stringify(second.deck)}; moved seats: ${JSON.stringify(moved.slice(0, 4))}`
}
const flyingSprites = (page) => page.locator('.fixed.inset-0.z-40 > *')

const browser = await chromium.launch()
try {
  for (const locale of Object.keys(COPY)) {
    for (const scheme of ['light', 'dark']) {
      const copy = COPY[locale]
      const tag = `${locale}-${scheme}`
      const host = await (await browser.newContext({ locale, colorScheme: scheme })).newPage()
      await host.goto(baseUrl)
      await host.getByLabel(copy.name).fill('Ana')
      await host.getByRole('button', { name: copy.create }).click()
      await host.waitForURL(/\/r\//)

      const guestContexts = []
      for (const people of PEOPLE) {
        while (guestContexts.length + 1 < people) {
          const context = await browser.newContext({ locale, colorScheme: scheme })
          const guest = await context.newPage()
          await guest.goto(host.url())
          await guest.getByLabel(copy.name).fill(`P${guestContexts.length + 2}`)
          await guest.getByRole('button', { name: copy.join }).click()
          guestContexts.push(context)
        }
        await host.waitForFunction(
          (expected) => document.querySelectorAll('.seat').length === expected,
          people,
          { timeout: 20_000 },
        )

        for (const size of WIDTHS) {
          const label = `${tag} ${people} people ${size.name}`
          await host.setViewportSize(size)
          await host.waitForTimeout(1800)
          const before = await layoutOf(host)
          await host.screenshot({ path: join(outputDir, `${tag}-${people}-${size.name}-idle.png`) })

          await host.getByRole('button', { name: copy.open }).first().click()
          await host
            .getByRole('dialog', { name: copy.open })
            .getByRole('button', { name: copy.item, exact: true })
            .click()
          await host.getByRole('button', { name: copy.cancel }).waitFor()
          await host.waitForTimeout(300)
          await host.screenshot({ path: join(outputDir, `${tag}-${people}-${size.name}-aim.png`) })
          const whileAiming = await layoutOf(host)
          check(`${label}: nothing moved while aiming`, isSameLayout(before, whileAiming))
          if (!isSameLayout(before, whileAiming))
            console.log(`     ${describeShift(before, whileAiming)}`)

          await host.getByRole('button', { name: copy.table }).first().click()
          await flyingSprites(host).first().waitFor({ timeout: 5000 })
          await host.waitForTimeout(400)
          await host.screenshot({ path: join(outputDir, `${tag}-${people}-${size.name}-fly.png`) })
          const whileFlying = await layoutOf(host)
          check(`${label}: nothing moved while a throw flew`, isSameLayout(before, whileFlying))
          if (!isSameLayout(before, whileFlying))
            console.log(`     ${describeShift(before, whileFlying)}`)
          await host.waitForTimeout(THROW_COOLDOWN_MS)
        }
      }
      await host.context().close()
      for (const context of guestContexts) await context.close()
    }
  }
} catch (error) {
  console.log(`FAIL unexpected: ${error.message.split('\n').slice(0, 14).join('\n')}`)
  failures.push('unexpected')
} finally {
  await browser.close()
}
console.log(`${failures.length === 0 ? 'PASS' : `${failures.length} FAIL`} (shots in ${outputDir})`)
process.exit(failures.length === 0 ? 0 : 1)
