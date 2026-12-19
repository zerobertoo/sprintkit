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
    addLink: 'Add the card link',
    linkLabel: 'Link',
    nameLabel: 'Name (optional)',
    save: 'Save',
    newCard: 'New card',
    startNewCard: 'Start new card',
    historyTrigger: /^History/,
    historyDialog: 'History',
    historyLine: 'Dev 8',
    tshirtDeck: /T-shirt/,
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
    addLink: 'Adicionar o link do card',
    linkLabel: 'Link',
    nameLabel: 'Nome (opcional)',
    save: 'Salvar',
    newCard: 'Novo card',
    startNewCard: 'Começar novo card',
    historyTrigger: /^Histórico/,
    historyDialog: 'Histórico',
    historyLine: 'Dev 8',
    tshirtDeck: /Camiseta/,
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
    // document coordinates: the page scroll differs between the two measurements, the layout must not
    const box = (element, followsScroll = true) => {
      if (!element) return 'missing'
      const rect = element.getBoundingClientRect()
      const [offsetX, offsetY] = followsScroll ? [scrollX, scrollY] : [0, 0]
      return JSON.stringify([rect.x + offsetX, rect.y + offsetY, rect.width, rect.height])
    }
    return {
      results: box(document.querySelector(resultsSelector)),
      table: box(document.querySelector('.table-surface')),
      deck: box(document.querySelector('section[aria-labelledby="deck-title"]'), false),
    }
  }, RESULTS)

async function joinRoom(browser, locale, scheme, copy, url, name, reducedMotion) {
  const page = await (
    await browser.newContext({ locale, colorScheme: scheme, reducedMotion })
  ).newPage()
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

async function runOne({ locale, scheme, reducedMotion = 'no-preference' }, browser) {
  const copy = COPY[locale]
  const prefix = `${locale}-${scheme}${reducedMotion === 'reduce' ? '-calm' : ''}`
  const host = await (
    await browser.newContext({ locale, colorScheme: scheme, reducedMotion })
  ).newPage()
  await host.setViewportSize({ width: 1440, height: 900 })
  await host.goto(baseUrl)
  await host.getByLabel(copy.name).fill('Ana')
  await host.getByRole('button', { name: copy.create }).click()
  await host.waitForURL(/\/r\//)
  const dev = await joinRoom(browser, locale, scheme, copy, host.url(), 'Davi', reducedMotion)
  const qa = await joinRoom(browser, locale, scheme, copy, host.url(), 'Quenia', reducedMotion)
  for (const page of [host, dev, qa]) {
    await page.waitForFunction(() => document.querySelectorAll('.seat').length === 3)
  }

  await host.getByRole('button', { name: copy.addLink }).click()
  await host.getByLabel(copy.linkLabel, { exact: true }).fill('https://example.com/PROJ-1')
  await host.getByLabel(copy.nameLabel).fill('PROJ-1')
  await host.getByRole('button', { name: copy.save, exact: true }).click()
  await host.getByText('PROJ-1').first().waitFor()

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
  if (reducedMotion === 'reduce') {
    await host.waitForTimeout(500)
    check(
      `${prefix} calm mode only switches the text: no stamp animation`,
      (await host.locator('.stamp-drop').count()) === 0,
    )
  } else {
    await host
      .waitForFunction(() => document.querySelector('.stamp-drop') !== null, null, {
        timeout: 3000,
      })
      .then(
        () => check(`${prefix} the confirmed value drops in with the stamp animation`, true),
        () => check(`${prefix} the confirmed value drops in with the stamp animation`, false),
      )
    await host
      .waitForFunction(() => document.querySelector('.stamp-drop') === null, null, {
        timeout: 3000,
      })
      .then(
        () => check(`${prefix} the stamp class is gone after the animation`, true),
        () => check(`${prefix} the stamp class is gone after the animation`, false),
      )
  }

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

  // Watches from the first paint: a stamp lasts well under a second, so a late look at the DOM would miss it.
  await dev.addInitScript(() => {
    window.__stampSeen = false
    const watch = () =>
      new MutationObserver(() => {
        if (document.querySelector('.stamp-drop')) window.__stampSeen = true
      }).observe(document.documentElement, { subtree: true, childList: true, attributes: true })
    watch()
  })
  await dev.reload()
  await dev.waitForFunction(
    () => document.querySelector('[data-group-value]')?.textContent === '8',
    null,
    { timeout: 8000 },
  )
  await dev.waitForTimeout(700)
  check(
    `${prefix} a reloaded tab sees the final without any stamp`,
    (await dev.evaluate(() => window.__stampSeen)) === false,
  )

  // The socket reports itself online before the fresh state arrives: catching up must not stamp.
  await dev.context().setOffline(true)
  await dev.waitForTimeout(500)
  await host.getByRole('button', { name: copy.finalDialog }).click()
  await pickFromPopover(host, copy.finalDialog, '13')
  await host.waitForFunction(
    () => document.querySelector('[data-group-value]')?.textContent === '13',
    null,
    { timeout: 5000 },
  )
  await dev.context().setOffline(false)
  await dev.waitForFunction(
    () => document.querySelector('[data-group-value]')?.textContent === '13',
    null,
    { timeout: 20000 },
  )
  await dev.waitForTimeout(800)
  check(
    `${prefix} a tab that reconnects and catches up on a changed final does not stamp it`,
    (await dev.evaluate(() => window.__stampSeen)) === false,
  )
  await host.getByRole('button', { name: copy.finalDialog }).click()
  await pickFromPopover(host, copy.finalDialog, '8')
  await dev.waitForFunction(
    () => document.querySelector('[data-group-value]')?.textContent === '8',
    null,
    { timeout: 5000 },
  )

  const historyTrigger = (page) => page.getByRole('button', { name: copy.historyTrigger })
  check(
    `${prefix} the history starts empty for everyone`,
    (await historyTrigger(host).textContent())?.includes('0') === true &&
      (await historyTrigger(dev).textContent())?.includes('0') === true,
  )
  const controlsRowHeight = () =>
    host.evaluate(
      () =>
        document.querySelector('#vote-again-button')?.closest('section')?.getBoundingClientRect()
          .height,
    )
  const rowBefore = {}
  for (const viewport of WIDTHS) {
    await host.setViewportSize({ width: viewport.width, height: viewport.height })
    await host.waitForTimeout(300)
    rowBefore[viewport.name] = await controlsRowHeight()
  }
  await host.setViewportSize({ width: 1440, height: 900 })

  await host.getByRole('button', { name: copy.newCard }).click()
  await host.getByRole('button', { name: copy.startNewCard }).click()
  await host.getByText(copy.addLink).first().waitFor()
  check(
    `${prefix} a new card clears the card link strip`,
    (await host.getByText('PROJ-1').count()) === 0,
  )

  for (const [label, page] of [
    ['host', host],
    ['dev', dev],
    ['qa', qa],
  ]) {
    await historyTrigger(page).filter({ hasText: '1' }).waitFor({ timeout: 5000 })
    check(`${prefix} ${label} sees the history count at 1`, true)
    await historyTrigger(page).click()
    const panel = page.getByRole('dialog', { name: copy.historyDialog })
    check(
      `${prefix} ${label} sees the closed card with its link name and final`,
      (await panel.getByText('PROJ-1').count()) > 0 &&
        (await panel.getByText(copy.historyLine, { exact: false }).count()) > 0,
    )
    check(
      `${prefix} ${label} sees the unconfirmed state in text`,
      (await panel.getByText('QA').count()) > 0,
    )
    await page.screenshot({ path: `${outputDir}/${prefix}-history-${label}.png`, fullPage: true })
    await page.keyboard.press('Escape')
  }

  for (const viewport of WIDTHS) {
    await host.setViewportSize({ width: viewport.width, height: viewport.height })
    await host.waitForTimeout(300)
    const rowAfter = await controlsRowHeight()
    check(
      `${prefix} host@${viewport.name} controls row keeps its height once the history has an entry (${rowBefore[viewport.name]} -> ${rowAfter})`,
      rowAfter === rowBefore[viewport.name],
    )
  }
  await host.setViewportSize({ width: 1440, height: 900 })
}

const EXTENDED_GROUP_NAMES = ['Dev', 'QA', 'Ops', 'Data', 'UX', 'Sec', 'Doc', 'Mobile']
const MISSING_VOTERS_TEXT = { 'en-US': /1 vote missing from Dev/, 'pt-BR': /Falta 1 voto de Dev/ }

// Eight groups on the T-shirt deck, with a voter missing from the group in turn: the proposal, the
// open popover, the final and a changed final must never move the table or the results block.
async function runExtended({ locale, scheme, reducedMotion = 'no-preference' }, browser) {
  const copy = COPY[locale]
  const prefix = `${locale}-${scheme}${reducedMotion === 'reduce' ? '-calm' : ''}-8groups-tshirt`
  const host = await (
    await browser.newContext({ locale, colorScheme: scheme, reducedMotion })
  ).newPage()
  await host.setViewportSize({ width: 1440, height: 900 })
  await host.goto(baseUrl)
  await host.getByRole('button', { name: copy.tshirtDeck }).click()
  await host.getByLabel(copy.name).fill('Ana')
  await host.getByRole('button', { name: copy.create }).click()
  await host.waitForURL(/\/r\//)
  const dev = await joinRoom(browser, locale, scheme, copy, host.url(), 'Davi', reducedMotion)
  const second = await joinRoom(browser, locale, scheme, copy, host.url(), 'Quenia', reducedMotion)
  for (const page of [host, dev, second]) {
    await page.waitForFunction(() => document.querySelectorAll('.seat').length === 3)
  }

  await host.getByRole('button', { name: copy.addGroups }).click()
  for (const [index, groupName] of EXTENDED_GROUP_NAMES.entries()) {
    if (index > 0) await host.getByRole('button', { name: copy.addGroup, exact: true }).click()
    await host.getByRole('textbox', { name: copy.groupName }).last().fill(groupName)
  }
  await host.getByRole('button', { name: copy.done }).click()
  await host.getByRole('button', { name: copy.pickTrigger }).waitFor()

  for (const page of [dev, second]) {
    await page.getByRole('button', { name: copy.pickTrigger }).click()
    await pickFromPopover(page, copy.pickDialog, 'Dev')
    await page.getByRole('button', { name: copy.pickTrigger }).filter({ hasText: 'Dev' }).waitFor()
  }

  const measureAt = async (state) => {
    const layouts = {}
    for (const viewport of WIDTHS) {
      await host.setViewportSize({ width: viewport.width, height: viewport.height })
      await host.waitForTimeout(350)
      layouts[viewport.name] = await layoutOf(host)
      await host.screenshot({
        path: `${outputDir}/${prefix}-${state}-host-${viewport.name}.png`,
        fullPage: true,
      })
    }
    await host.setViewportSize({ width: 1440, height: 900 })
    return layouts
  }
  const sameLayout = (label, reference, current) => {
    for (const viewport of WIDTHS) {
      check(
        `${prefix} host@${viewport.name} table and results keep their box in "${label}"`,
        current[viewport.name].table === reference[viewport.name].table &&
          current[viewport.name].results === reference[viewport.name].results,
      )
    }
  }

  await host.getByRole('button', { name: copy.turnTrigger }).click()
  await pickFromPopover(host, copy.turnDialog, 'Dev')
  const beforeRevealLayouts = await measureAt('before-reveal')
  await dev.getByRole('button', { name: copy.vote('M'), exact: true }).click()
  await host.getByRole('button', { name: copy.reveal }).click()
  // Letter cards have no median, so the group has no proposal: the facilitator picks the value by hand.
  await host.getByRole('button', { name: copy.finalDialog }).waitFor({ timeout: 8000 })

  const proposalLayouts = await measureAt('proposal')
  sameLayout('proposal after the reveal', beforeRevealLayouts, proposalLayouts)
  const finalControl = host.getByRole('button', { name: copy.finalDialog })
  await finalControl.click()
  const popover = host.getByRole('dialog', { name: copy.finalDialog })
  check(
    `${prefix} the popover says in text who has not voted yet`,
    (await popover.getByText(MISSING_VOTERS_TEXT[locale]).count()) === 1,
  )
  await host.screenshot({ path: `${outputDir}/${prefix}-popover-host-1440.png`, fullPage: true })
  await popover.getByRole('button', { name: 'L', exact: true }).click()
  await host.waitForFunction(
    () => document.querySelector('[data-group-value]')?.textContent === 'L',
    null,
    { timeout: 5000 },
  )
  sameLayout('final', proposalLayouts, await measureAt('final'))

  await finalControl.click()
  await host
    .getByRole('dialog', { name: copy.finalDialog })
    .getByRole('button', { name: 'XL', exact: true })
    .click()
  await host.waitForFunction(
    () => document.querySelector('[data-group-value]')?.textContent === 'XL',
    null,
    { timeout: 5000 },
  )
  sameLayout('changed final', proposalLayouts, await measureAt('changed-final'))
  for (const [label, page] of [
    ['dev', dev],
    ['second member', second],
  ]) {
    await page.waitForFunction(
      () => document.querySelector('[data-group-value]')?.textContent === 'XL',
      null,
      { timeout: 5000 },
    )
    check(`${prefix} ${label} sees the changed final XL`, true)
    check(
      `${prefix} ${label} gets no final value control`,
      (await page.getByRole('button', { name: copy.finalDialog }).count()) === 0,
    )
  }
}

const browser = await chromium.launch()
try {
  for (const locale of ['en-US', 'pt-BR']) {
    for (const scheme of ['light', 'dark']) await runOne({ locale, scheme }, browser)
    await runOne({ locale, scheme: 'light', reducedMotion: 'reduce' }, browser)
    await runExtended({ locale, scheme: 'light' }, browser)
    await runExtended({ locale, scheme: 'dark' }, browser)
    await runExtended({ locale, scheme: 'light', reducedMotion: 'reduce' }, browser)
  }
} finally {
  await browser.close()
}
console.log(failures.length === 0 ? 'PASS' : `FAIL ${failures.length}`)
process.exit(failures.length === 0 ? 0 : 1)
