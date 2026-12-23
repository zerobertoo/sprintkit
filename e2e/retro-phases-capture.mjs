// Walks a retro through writing, voting, summary and discussing with two people, and screenshots each stage.
// One room per language and theme: the server limits how many rooms one address may create.
// Usage: node e2e/retro-phases-capture.mjs <baseUrl> <outputDir>
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

const baseUrl = process.argv[2] ?? 'http://127.0.0.1:3000'
const outputDir = process.argv[3] ?? 'retro-phase-shots'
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
    timer: 'Timer',
    timerLabel: 'Round timer',
    cards: ['Fast reviews', 'Flaky deploys', 'Clear goals', 'Slow pipeline'],
    next: ['Start voting', 'View the summary', 'Start the discussion'],
  },
  {
    locale: 'pt-BR',
    name: 'Seu nome',
    create: 'Retrospectiva',
    go: 'Criar uma retrospectiva',
    join: 'Entrar na sala',
    add: 'Adicionar um cartão',
    timer: 'Cronômetro',
    timerLabel: 'Cronômetro da rodada',
    cards: ['Revisões rápidas', 'Deploys instáveis', 'Metas claras', 'Pipeline lento'],
    next: ['Começar a votar', 'Ver o resumo', 'Começar a conversa'],
  },
]

async function shoot(page, prefix) {
  for (const { name, width, height } of WIDTHS) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(400)
    await page.screenshot({ path: `${outputDir}/${prefix}-${name}.png`, fullPage: true })
  }
}

const browser = await chromium.launch()
try {
  for (const { locale, name, create, go, join, add, timer, timerLabel, cards, next } of LOCALES) {
    for (const scheme of ['light', 'dark']) {
      const ana = await (await browser.newContext({ locale, colorScheme: scheme })).newPage()
      await ana.setViewportSize({ width: 1440, height: 900 })
      await ana.goto(new URL('/?preview=retro', baseUrl).href)
      await ana.getByLabel(name).fill('Ana')
      await ana.getByRole('button', { name: create }).click()
      await ana.getByRole('button', { name: go }).click()
      await ana.getByRole('heading', { level: 1 }).waitFor({ timeout: 15_000 })

      const bia = await (await browser.newContext({ locale, colorScheme: scheme })).newPage()
      await bia.setViewportSize({ width: 1440, height: 900 })
      await bia.goto(ana.url())
      await bia.getByLabel(name).fill('Bia')
      await bia.getByRole('button', { name: join }).click()
      await bia.getByRole('heading', { level: 1 }).waitFor({ timeout: 15_000 })

      const prefix = `${locale}-${scheme}`
      const addCard = async (page, columnIndex, text) => {
        await page.getByRole('button', { name: add }).nth(columnIndex).click()
        const composer = page.getByRole('textbox').first()
        await composer.fill(text)
        await composer.press('Enter')
        await page.waitForTimeout(250)
      }
      for (const text of cards.slice(0, 3)) await addCard(ana, 0, text)
      await shoot(ana, `${prefix}-1-writing`)
      await addCard(ana, 1, cards[3])

      await ana.getByRole('button', { name: next[0] }).click()
      await ana.waitForTimeout(500)
      const voteOn = (page, index) =>
        page.getByRole('button', { name: /^(Vote for|Votar em)/ }).nth(index)
      await voteOn(ana, 1).click()
      await voteOn(ana, 3).click()
      await voteOn(bia, 1).click()
      await ana.waitForTimeout(400)
      await shoot(ana, `${prefix}-2-voting`)

      await ana.getByRole('button', { name: timer, exact: true }).click()
      await shoot(ana, `${prefix}-2-timer-menu`)
      await ana.getByRole('group', { name: timerLabel }).getByRole('button').first().click()
      await ana.waitForTimeout(600)
      await shoot(ana, `${prefix}-2-timer-running`)
      await shoot(bia, `${prefix}-2-timer-running-guest`)

      await ana.getByRole('button', { name: next[1] }).click()
      await ana.waitForTimeout(500)
      await shoot(ana, `${prefix}-3-summary`)
      await shoot(bia, `${prefix}-3-summary-guest`)

      await ana.getByRole('button', { name: next[2] }).click()
      await ana.waitForTimeout(500)
      await shoot(ana, `${prefix}-4-discussing`)

      await ana.context().close()
      await bia.context().close()
    }
  }
} finally {
  await browser.close()
}
