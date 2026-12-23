// Screenshots the remaining retro states: throw tray open, locked room (guest), song form and exhausted votes.
// Usage: node e2e/retro-extra-states-capture.mjs <baseUrl> <outputDir>
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

const baseUrl = process.argv[2] ?? 'http://127.0.0.1:3000'
const outputDir = process.argv[3] ?? 'retro-extra-shots'
mkdirSync(outputDir, { recursive: true })

const WIDTHS = [
  { name: '390', width: 390, height: 844 },
  { name: '800', width: 800, height: 900 },
  { name: '1872', width: 1872, height: 1000 },
]
const LOCALES = [
  {
    locale: 'en-US',
    name: 'Your name',
    create: 'Retrospective',
    go: 'Create a retrospective',
    join: 'Join room',
    add: 'Add a card',
    menu: 'Room',
    lock: 'Lock the room',
    tray: 'Throw something',
    song: 'Add a song',
    next: 'Start voting',
    vote: /^Vote for/,
  },
  {
    locale: 'pt-BR',
    name: 'Seu nome',
    create: 'Retrospectiva',
    go: 'Criar uma retrospectiva',
    join: 'Entrar na sala',
    add: 'Adicionar um cartão',
    menu: 'Sala',
    lock: 'Trancar a sala',
    tray: 'Jogar algo',
    song: 'Adicionar uma música',
    next: 'Começar a votar',
    vote: /^Votar em/,
  },
]

async function shoot(page, prefix) {
  for (const { name, width, height } of WIDTHS) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(300)
    await page.screenshot({ path: `${outputDir}/${prefix}-${name}.png`, fullPage: true })
  }
}

const browser = await chromium.launch()
try {
  for (const text of LOCALES) {
    const { locale, name, create, go, join, add, menu, lock, tray, song, next, vote } = text
    const ana = await (await browser.newContext({ locale })).newPage()
    await ana.setViewportSize({ width: 1440, height: 900 })
    await ana.goto(new URL('/?preview=retro', baseUrl).href)
    await ana.getByLabel(name).fill('Ana')
    await ana.getByRole('button', { name: create }).click()
    await ana.getByRole('button', { name: go }).click()
    await ana.getByRole('heading', { level: 1 }).waitFor({ timeout: 15_000 })

    const bia = await (await browser.newContext({ locale })).newPage()
    await bia.setViewportSize({ width: 1440, height: 900 })
    await bia.goto(ana.url())
    await bia.getByLabel(name).fill('Bia')
    await bia.getByRole('button', { name: join }).click()
    await bia.getByRole('heading', { level: 1 }).waitFor({ timeout: 15_000 })

    for (const [index, label] of ['One', 'Two', 'Three', 'Four'].entries()) {
      await ana
        .getByRole('button', { name: add })
        .nth(index % 2)
        .click()
      const composer = ana.getByRole('textbox').first()
      await composer.fill(`Card ${label}`)
      await composer.press('Enter')
      await ana.waitForTimeout(250)
    }

    await ana.getByRole('button', { name: menu, exact: true }).click()
    await ana.getByRole('button', { name: lock }).click()
    await ana.getByRole('button', { name: menu, exact: true }).click()
    await bia.waitForTimeout(500)
    await shoot(bia, `${locale}-1-locked-guest`)
    await shoot(ana, `${locale}-1-locked-facilitator`)

    await ana.getByRole('button', { name: tray }).click()
    await shoot(ana, `${locale}-2-throw-tray`)
    await ana.getByRole('button', { name: tray }).click()

    await ana.getByRole('button', { name: song }).click()
    await shoot(ana, `${locale}-3-song-form`)

    await ana.getByRole('button', { name: next }).click()
    await ana.waitForTimeout(500)
    for (let index = 0; index < 3; index += 1) {
      await ana.getByRole('button', { name: vote }).first().click()
      await ana.waitForTimeout(250)
    }
    await shoot(ana, `${locale}-4-votes-exhausted`)

    await ana.context().close()
    await bia.context().close()
  }
} finally {
  await browser.close()
}
