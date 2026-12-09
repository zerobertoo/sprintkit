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
    cards: ['Fast reviews', 'Flaky deploys', 'Clear goals', 'Slow pipeline'],
    next: ['Start voting', 'View the summary', 'Start the discussion'],
  },
  {
    locale: 'pt-BR',
    name: 'Seu nome',
    create: 'Retrospectiva',
    go: 'Criar uma retrospectiva',
    join: 'Entrar na sala',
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
  for (const { locale, name, create, go, join, cards, next } of LOCALES) {
    for (const scheme of ['light', 'dark']) {
      const ana = await (await browser.newContext({ locale, colorScheme: scheme })).newPage()
      await ana.setViewportSize({ width: 1440, height: 900 })
      await ana.goto(baseUrl)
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
      const composer = ana.getByRole('textbox').first()
      for (const text of cards.slice(0, 3)) {
        await composer.fill(text)
        await composer.press('Enter')
        await ana.waitForTimeout(250)
      }
      await shoot(ana, `${prefix}-1-writing`)

      const secondColumnComposer = ana.getByRole('textbox').nth(1)
      await secondColumnComposer.fill(cards[3])
      await secondColumnComposer.press('Enter')
      await ana.waitForTimeout(250)

      await ana.getByRole('button', { name: next[0] }).click()
      await ana.waitForTimeout(500)
      const voteOn = (page, index) =>
        page.getByRole('button', { name: /^(Vote for|Votar em)/ }).nth(index)
      await voteOn(ana, 1).click()
      await voteOn(ana, 3).click()
      await voteOn(bia, 1).click()
      await ana.waitForTimeout(400)
      await shoot(ana, `${prefix}-2-voting`)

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
