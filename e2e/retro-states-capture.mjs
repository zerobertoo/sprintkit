// Screenshots the retro states that open or toggle things (room menu, column editor, composer, offline).
// Usage: node e2e/retro-states-capture.mjs <baseUrl> <outputDir>
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

const baseUrl = process.argv[2] ?? 'http://127.0.0.1:3000'
const outputDir = process.argv[3] ?? 'retro-state-shots'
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
    menu: 'Room',
    edit: 'Edit columns',
    add: 'Add a card',
  },
  {
    locale: 'pt-BR',
    name: 'Seu nome',
    create: 'Retrospectiva',
    go: 'Criar uma retrospectiva',
    menu: 'Sala',
    edit: 'Editar colunas',
    add: 'Adicionar um cartão',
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
  for (const { locale, name, create, go, menu, edit, add } of LOCALES) {
    const page = await (await browser.newContext({ locale, colorScheme: 'light' })).newPage()
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(new URL('/?preview=retro', baseUrl).href)
    await page.getByLabel(name).fill('Ana')
    await page.getByRole('button', { name: create }).click()
    await page.getByRole('button', { name: go }).click()
    await page.getByRole('heading', { level: 1 }).waitFor({ timeout: 15_000 })

    await shoot(page, `${locale}-0-idle`)
    await page.getByRole('button', { name: menu, exact: true }).click()
    await shoot(page, `${locale}-1-menu-open`)
    await page.getByRole('button', { name: edit }).click()
    await shoot(page, `${locale}-2-editing-columns`)
    await page.getByRole('button', { name: menu, exact: true }).click()
    await page.getByRole('button', { name: /Done|Concluir/ }).click()
    await page.getByRole('button', { name: add }).first().click()
    await page.getByRole('textbox').first().fill('A card being written')
    await shoot(page, `${locale}-3-composer-open`)
    await page.context().setOffline(true)
    await page.waitForTimeout(1500)
    await shoot(page, `${locale}-4-offline`)
    await page.context().close()
  }
} finally {
  await browser.close()
}
