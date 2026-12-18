// Three real browsers (facilitator, Dev member, QA member) run Dev's turn in a room with groups and confirm a final value.
// Asserts that only the facilitator gets the final value control, that the proposal turns into "Final" for everyone, and that
// the results block, the table and the deck never change size between states. en/pt-BR x light/dark x 390/800/1872 px.
// Usage: node e2e/final-values-capture.mjs <baseUrl> <outputDir>
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

const baseUrl = process.argv[2] ?? 'http://127.0.0.1:3000'
const outputDir = process.argv[3] ?? join(tmpdir(), 'sprintkit-final-shots')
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
    addGroups: 'Add groups',
    addGroup: 'Add a group',
    done: 'Done',
    groupName: 'Group name',
    pickTrigger: /^Your group/,
    pickDialog: 'Your group',
    turnTrigger: /^(Open a turn|Turn:)/,
    turnDialog: 'Group turns',
    vote: (card) => `Vote ${card}`,
    reveal: 'Reveal cards',
    finalValue: 'Final value',
    finalDialog: 'Final value for Dev',
    proposal: 'Proposal',
    final: 'Final',
  },
  'pt-BR': {
    name: 'Seu nome',
    create: 'Criar uma sala',
    join: 'Entrar na sala',
    addGroups: 'Adicionar grupos',
    addGroup: 'Adicionar grupo',
    done: 'Concluir',
    groupName: 'Nome do grupo',
    pickTrigger: /^Seu grupo/,
    pickDialog: 'Seu grupo',
    turnTrigger: /^(Abrir uma vez|Vez:)/,
    turnDialog: 'Vez dos grupos',
    vote: (card) => `Votar ${card}`,
    reveal: 'Revelar cartas',
    finalValue: 'Valor final',
    finalDialog: 'Valor final de Dev',
    proposal: 'Proposta',
    final: 'Final',
  },
}

const failures = []
const check = (label, ok) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`)
  if (!ok) failures.push(label)
}

const RESULTS = 'section[aria-label]:has([data-group-value])'
const layoutOf = (page) =>
  page.evaluate((resultsSelector) => {
    const box = (element) => (element ? JSON.stringify(element.getBoundingClientRect()) : 'missing')
    return {
      results: box(document.querySelector(resultsSelector)),
      table: box(document.querySelector('.table-surface')),
      deck: box(document.querySelector('section[aria-labelledby="deck-title"]')),
    }
  }, RESULTS)

async function joinRoom(browser, locale, scheme, copy, url, name) {
  const page = await (await browser.newContext({ locale, colorScheme: scheme })).newPage()
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(url)
  await page.getByLabel(copy.name).fill(name)
  await page.getByRole('button', { name: copy.join }).click()
  return page
}

async function pickFromPopover(page, dialogName, optionName) {
  await page
    .getByRole('dialog', { name: dialogName })
    .getByRole('button', { name: optionName, exact: true })
    .click()
}

async function runOne({ locale, scheme }, browser) {
  const copy = COPY[locale]
  const prefix = `${locale}-${scheme}`
  const host = await (await browser.newContext({ locale, colorScheme: scheme })).newPage()
  await host.setViewportSize({ width: 1440, height: 900 })
  await host.goto(baseUrl)
  await host.getByLabel(copy.name).fill('Ana')
  await host.getByRole('button', { name: copy.create }).click()
  await host.waitForURL(/\/r\//)
  const dev = await joinRoom(browser, locale, scheme, copy, host.url(), 'Davi')
  const qa = await joinRoom(browser, locale, scheme, copy, host.url(), 'Quenia')
  for (const page of [host, dev, qa]) {
    await page.waitForFunction(() => document.querySelectorAll('.seat').length === 3)
  }

  await host.getByRole('button', { name: copy.addGroups }).click()
  await host.getByRole('textbox', { name: copy.groupName }).fill('Dev')
  await host.getByRole('button', { name: copy.addGroup, exact: true }).click()
  await host.getByRole('textbox', { name: copy.groupName }).last().fill('QA')
  await host.getByRole('button', { name: copy.done }).click()
  await host.getByRole('button', { name: copy.pickTrigger }).waitFor()

  await dev.getByRole('button', { name: copy.pickTrigger }).click()
  await pickFromPopover(dev, copy.pickDialog, 'Dev')
  await qa.getByRole('button', { name: copy.pickTrigger }).click()
  await pickFromPopover(qa, copy.pickDialog, 'QA')
  await dev.getByRole('button', { name: copy.pickTrigger }).filter({ hasText: 'Dev' }).waitFor()

  await host.getByRole('button', { name: copy.turnTrigger }).click()
  await pickFromPopover(host, copy.turnDialog, 'Dev')
  await dev.getByRole('button', { name: copy.vote('5'), exact: true }).click()
  await host.getByRole('button', { name: copy.reveal }).click()
  await host.waitForFunction(
    () => document.querySelector('[data-group-value]')?.textContent === '5',
    null,
    {
      timeout: 8000,
    },
  )

  const beforeByWidth = {}
  for (const viewport of WIDTHS) {
    await host.setViewportSize({ width: viewport.width, height: viewport.height })
    await host.waitForTimeout(400)
    beforeByWidth[viewport.name] = await layoutOf(host)
    await host.screenshot({
      path: `${outputDir}/${prefix}-proposal-host-${viewport.name}.png`,
      fullPage: true,
    })
  }
  await host.setViewportSize({ width: 1440, height: 900 })

  check(
    `${prefix} the proposal is labeled in text for the facilitator`,
    (await host.getByText(copy.proposal, { exact: true }).count()) > 0,
  )
  check(
    `${prefix} the facilitator gets the final value control`,
    (await host.getByRole('button', { name: copy.finalDialog }).count()) === 1,
  )
  check(
    `${prefix} a member does not get the final value control`,
    (await dev.getByRole('button', { name: copy.finalValue }).count()) === 0,
  )

  await host.getByRole('button', { name: copy.finalDialog }).click()
  await pickFromPopover(host, copy.finalDialog, '8')

  for (const [label, page] of [
    ['host', host],
    ['dev', dev],
    ['qa', qa],
  ]) {
    await page.waitForFunction(
      () => document.querySelector('[data-group-value]')?.textContent === '8',
      null,
      {
        timeout: 5000,
      },
    )
    check(`${prefix} ${label} sees the final value 8`, true)
    check(
      `${prefix} ${label} sees "${copy.final}" in text`,
      (await page.getByText(copy.final, { exact: true }).count()) > 0,
    )
  }

  for (const viewport of WIDTHS) {
    await host.setViewportSize({ width: viewport.width, height: viewport.height })
    await host.waitForTimeout(400)
    const after = await layoutOf(host)
    const before = beforeByWidth[viewport.name]
    check(
      `${prefix} host@${viewport.name} results block keeps its box after confirming`,
      after.results === before.results,
    )
    check(
      `${prefix} host@${viewport.name} table keeps its box after confirming`,
      after.table === before.table,
    )
    check(
      `${prefix} host@${viewport.name} deck keeps its box after confirming`,
      after.deck === before.deck,
    )
    await host.screenshot({
      path: `${outputDir}/${prefix}-final-host-${viewport.name}.png`,
      fullPage: true,
    })
  }
}

const browser = await chromium.launch()
try {
  for (const locale of ['en-US', 'pt-BR']) {
    for (const scheme of ['light', 'dark']) await runOne({ locale, scheme }, browser)
  }
} finally {
  await browser.close()
}
console.log(failures.length === 0 ? 'PASS' : `FAIL ${failures.length}`)
process.exit(failures.length === 0 ? 0 : 1)
