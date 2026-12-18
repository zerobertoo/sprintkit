// Two real browsers: one reacts and raises a signal, the other watches. Asserts that a reaction shows as a bubble over the
// avatar (never a canvas burst), that no seat, button or heading on the table moves, and that the bubble icon is 20 px or more.
// Screenshots in en/pt-BR x light/dark x 390/800/1872 px.
// Usage: node e2e/reactions-capture.mjs <baseUrl> <outputDir>
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

const baseUrl = process.argv[2] ?? 'http://127.0.0.1:3000'
const outputDir = process.argv[3] ?? join(tmpdir(), 'sprintkit-reaction-shots')
mkdirSync(outputDir, { recursive: true })

const WIDTHS = [
  { name: '390', width: 390, height: 844 },
  { name: '800', width: 800, height: 900 },
  { name: '1872', width: 1872, height: 1000 },
]
const COPY = {
  'en-US': {
    name: 'Your name',
    create: 'Create a room',
    join: 'Join room',
    open: 'Reactions and signals',
    reaction: 'Love',
    signal: 'I want to talk',
    badge: 'Wants to talk',
  },
  'pt-BR': {
    name: 'Seu nome',
    create: 'Criar uma sala',
    join: 'Entrar na sala',
    open: 'Reações e sinais',
    reaction: 'Amei',
    signal: 'Quero falar',
    badge: 'Quer falar',
  },
}

const failures = []
const check = (label, ok) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`)
  if (!ok) failures.push(label)
}

const BUBBLE = '[data-reaction-bubble]'
const tableBox = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('.seat, main button, main h1, main h2')]
      .map((element) => JSON.stringify(element.getBoundingClientRect()))
      .join(),
  )
const documentHeight = (page) => page.evaluate(() => document.documentElement.scrollHeight)

async function sendFromPopover(page, copy, optionName) {
  await page.getByRole('button', { name: copy.open }).first().click()
  await page
    .getByRole('dialog', { name: copy.open })
    .getByRole('button', { name: optionName, exact: true })
    .click()
  await page.keyboard.press('Escape')
}

const browser = await chromium.launch()
try {
  for (const locale of Object.keys(COPY)) {
    for (const scheme of ['light', 'dark']) {
      const copy = COPY[locale]
      const tag = `${locale}-${scheme}`
      const host = await (await browser.newContext({ locale, colorScheme: scheme })).newPage()
      const guest = await (await browser.newContext({ locale, colorScheme: scheme })).newPage()

      await host.goto(baseUrl)
      await host.getByLabel(copy.name).fill('Ana')
      await host.getByRole('button', { name: copy.create }).click()
      await host.waitForURL(/\/r\//)
      await guest.goto(host.url())
      await guest.getByLabel(copy.name).fill('Bia')
      await guest.getByRole('button', { name: copy.join }).click()
      await host.getByText('Bia').first().waitFor()

      for (const size of WIDTHS) {
        await host.setViewportSize(size)
        await guest.setViewportSize(size)
        await host.waitForTimeout(1800)
        const before = { seat: await tableBox(host), height: await documentHeight(host) }
        const canvasesBefore = await host.locator('canvas').count()

        await sendFromPopover(guest, copy, copy.reaction)
        await host.locator(BUBBLE).first().waitFor({ timeout: 3000 })
        await host.waitForTimeout(500)
        await host.screenshot({ path: join(outputDir, `${tag}-${size.name}-reaction.png`) })
        const iconSize = await host
          .locator(`${BUBBLE} svg`)
          .first()
          .evaluate((svg) => svg.getBoundingClientRect().width)
        check(
          `${tag} ${size.name}: reaction shows as a bubble`,
          (await host.locator(BUBBLE).count()) >= 1,
        )
        check(`${tag} ${size.name}: bubble icon is at least 20 px`, iconSize >= 20)
        check(
          `${tag} ${size.name}: no canvas burst`,
          (await host.locator('canvas').count()) === canvasesBefore,
        )
        check(
          `${tag} ${size.name}: nothing moved while the bubble showed`,
          JSON.stringify(await tableBox(host)) === JSON.stringify(before.seat) &&
            (await documentHeight(host)) === before.height,
        )
        await host.locator(BUBBLE).first().waitFor({ state: 'detached', timeout: 4000 })

        await sendFromPopover(guest, copy, copy.signal)
        await host.getByText(copy.badge, { exact: true }).first().waitFor({ timeout: 3000 })
        await host.screenshot({ path: join(outputDir, `${tag}-${size.name}-signal.png`) })
        check(
          `${tag} ${size.name}: nothing moved while the signal showed`,
          JSON.stringify(await tableBox(host)) === JSON.stringify(before.seat) &&
            (await documentHeight(host)) === before.height,
        )
        await guest.waitForTimeout(800)
        await sendFromPopover(guest, copy, copy.signal)
        await host
          .getByText(copy.badge, { exact: true })
          .first()
          .waitFor({ state: 'detached', timeout: 3000 })
      }
      await host.context().close()
      await guest.context().close()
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
