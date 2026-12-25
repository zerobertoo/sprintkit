// Four real browsers (facilitator, Dev, QA, observer) run a poker room with groups: define the groups, pick them,
// run Dev's turn, reveal, run QA's turn, reveal. Screenshots every state in en/pt-BR x light/dark x 390/800/1872 px
// and asserts that the table and hint boxes keep their size between states and that no group text is under 12 px.
// One room per run: the server limits how many rooms one address may create.
// Usage: node e2e/groups-capture.mjs <baseUrl> <outputDir>
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

const baseUrl = process.argv[2] ?? 'http://127.0.0.1:3000'
const outputDir = process.argv[3] ?? join(tmpdir(), 'sprintkit-group-shots')
mkdirSync(outputDir, { recursive: true })

const MIN_FONT_PX = 12
// Every viewer (host, member in turn, member waiting, observer) must see the same deck height in every turn state.
const DECK_COMPARED_STATES = new Set([
  '3-groups-no-turn',
  '6-first-turn',
  '6-first-turn-in-turn',
  '7-first-turn-waiting',
  '8-first-turn-observer',
  '10-second-turn-in-turn',
  '10-second-turn-waiting',
])
const WIDTHS = [
  { name: '390', width: 390, height: 844 },
  { name: '800', width: 800, height: 900 },
  { name: '1872', width: 1872, height: 1000 },
]
const SHORT_WIDTHS = [
  { name: '390x768', width: 390, height: 768 },
  { name: '1280x768', width: 1280, height: 768 },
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
    groupsButton: 'Groups',
    pickTrigger: /^Your group/,
    pickDialog: 'Your group',
    call: (group) => `Call ${group}`,
    people: 'People',
    vote: (card) => `Vote ${card}`,
    newRound: 'New round',
    voteAgain: 'Vote again',
    newCard: 'New card',
    keep: 'Keep it',
  },
  'pt-BR': {
    name: 'Seu nome',
    create: 'Criar uma sala',
    join: 'Entrar na sala',
    addGroups: 'Adicionar grupos',
    addGroup: 'Adicionar grupo',
    done: 'Concluir',
    groupName: 'Nome do grupo',
    groupsButton: 'Grupos',
    pickTrigger: /^Seu grupo/,
    pickDialog: 'Seu grupo',
    call: (group) => `Chamar ${group}`,
    people: 'Pessoas',
    vote: (card) => `Votar ${card}`,
    newRound: 'Nova rodada',
    voteAgain: 'Votar de novo',
    newCard: 'Novo card',
    keep: 'Manter',
  },
}

const SHORT_NAMES = ['Dev', 'QA']
const LONG_NAMES = ['Platform Engineering', 'Quality Assurance QA']

const RUNS = [
  ...['en-US', 'pt-BR'].flatMap((locale) =>
    ['light', 'dark'].map((scheme) => ({ locale, scheme, label: 'std', groups: SHORT_NAMES })),
  ),
  { locale: 'pt-BR', scheme: 'light', label: 'long-names', groups: LONG_NAMES },
  { locale: 'en-US', scheme: 'light', label: 'crowd', groups: SHORT_NAMES, extraSeats: 3 },
]

const failures = []
const check = (label, ok) => {
  if (!ok) failures.push(label)
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`)
}

const sizeOf = (box) => (box ? `${box.width}x${box.height}` : 'missing')
const heightOf = (box) => (box ? box.height : 'missing')

async function measureLayout(page) {
  return page.evaluate(() => {
    const table = document.querySelector('.table-surface')
    const hint = table?.querySelector('div.h-10')
    const box = (element) => {
      if (!element) return null
      const { width, height } = element.getBoundingClientRect()
      return { width, height }
    }
    const deck = document.querySelector('section[aria-labelledby="deck-title"]')
    const hintText = hint?.querySelector('p')
    const hintClipped = hintText ? hintText.scrollHeight > hintText.clientHeight : false
    const changeVoteRow = deck?.querySelector('div.basis-full button')?.parentElement
    return {
      table: box(table),
      hint: box(hint),
      deck: box(deck),
      hintClipped,
      foldedRowHeight: changeVoteRow ? changeVoteRow.getBoundingClientRect().height : null,
    }
  })
}

async function smallestGroupFontPx(page) {
  return page.evaluate((minimum) => {
    const roots = [
      ...document.querySelectorAll(
        'section[aria-label] , .seat span[title], [role="dialog"], section[aria-labelledby="deck-title"] [data-turn-notice]',
      ),
    ]
    const offenders = []
    for (const root of roots) {
      for (const element of [root, ...root.querySelectorAll('*')]) {
        const ownText = [...element.childNodes]
          .filter((node) => node.nodeType === Node.TEXT_NODE)
          .map((node) => node.textContent.trim())
          .join('')
        if (ownText === '') continue
        const size = Number.parseFloat(getComputedStyle(element).fontSize)
        if (size < minimum) offenders.push(`${ownText.slice(0, 24)} (${size}px)`)
      }
    }
    return offenders
  }, MIN_FONT_PX)
}

/** Every box measured per viewer and viewport; the first one measured after the groups exist is the reference. */
function createLayoutLedger() {
  const references = new Map()
  const deckReferences = new Map()
  return {
    async record(page, viewer, viewport, state) {
      const key = `${viewer}@${viewport.name}`
      const measured = await measureLayout(page)
      if (viewport.width <= 390) {
        check(`${key} hint text is not clipped in "${state}"`, !measured.hintClipped)
      }
      if (measured.foldedRowHeight !== null) {
        check(
          `${key} folded deck keeps Change vote on the vote row in "${state}" (${measured.foldedRowHeight}px)`,
          measured.foldedRowHeight <= 48,
        )
      }
      if (DECK_COMPARED_STATES.has(state)) {
        const deckKey = viewport.name
        const deckExpected = deckReferences.get(deckKey)
        if (!deckExpected) deckReferences.set(deckKey, { deck: measured.deck, state, viewer })
        else {
          check(
            `${key} deck ${sizeOf(measured.deck)} in "${state}" equals ${deckExpected.viewer} "${deckExpected.state}" (${sizeOf(deckExpected.deck)})`,
            sizeOf(measured.deck) === sizeOf(deckExpected.deck),
          )
        }
      }
      const expected = references.get(key)
      if (!expected) {
        references.set(key, { ...measured, state })
        return
      }
      check(
        `${key} table ${sizeOf(measured.table)} and hint height ${heightOf(measured.hint)} in "${state}" equal "${expected.state}" (${sizeOf(expected.table)} / ${heightOf(expected.hint)})`,
        sizeOf(measured.table) === sizeOf(expected.table) &&
          heightOf(measured.hint) === heightOf(expected.hint),
      )
    },
  }
}

async function focusLandsOn(page, elementId) {
  try {
    await page.waitForFunction((id) => document.activeElement?.id === id, elementId, {
      timeout: 3000,
    })
    return true
  } catch {
    return false
  }
}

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

const STEP_BUTTON = '#card-step-button'

/** The row's own button: the step button can carry the same name. */
const callGroup = (page, copy, group) =>
  page
    .locator('li')
    .getByRole('button', { name: copy.call(group), exact: true })
    .click()

/** Presses the step button and waits for it to offer something else. */
async function pressStep(page) {
  await page.locator(`${STEP_BUTTON}[aria-disabled="false"]`).waitFor()
  const before = await page.locator(STEP_BUTTON).textContent()
  await page.locator(STEP_BUTTON).click()
  await page.waitForFunction(
    ([selector, label]) => document.querySelector(selector)?.textContent !== label,
    [STEP_BUTTON, before],
    { timeout: 10_000 },
  )
}

// Without room beside the table, or on a short 3D stage, the panel waits behind its button.
async function openPanel(page) {
  const toggle = page.locator('[data-groups-toggle]')
  if ((await toggle.isVisible()) && (await toggle.getAttribute('aria-expanded')) !== 'true') {
    await toggle.click()
  }
}

async function runOne({ locale, scheme, label, groups, extraSeats = 0 }, browser, ledger) {
  const copy = COPY[locale]
  const prefix = `${locale}-${scheme}-${label}`
  const [firstGroup, secondGroup] = groups
  const widths = extraSeats > 0 ? [...WIDTHS, ...SHORT_WIDTHS] : WIDTHS

  const host = await (await browser.newContext({ locale, colorScheme: scheme })).newPage()
  await host.setViewportSize({ width: 1440, height: 900 })
  await host.goto(baseUrl)
  await host.getByLabel(copy.name).fill('Ana')
  await host.getByRole('button', { name: copy.create }).click()
  await host.waitForURL(/\/r\//)
  const dev = await joinRoom(browser, locale, scheme, copy, host.url(), 'Davi')
  const qa = await joinRoom(browser, locale, scheme, copy, host.url(), 'Quenia')
  const observer = await joinRoom(browser, locale, scheme, copy, host.url(), 'Olga')
  const extras = []
  for (let index = 0; index < extraSeats; index++) {
    extras.push(await joinRoom(browser, locale, scheme, copy, host.url(), `Guest ${index + 1}`))
  }
  const seatTotal = 4 + extraSeats
  for (const page of [host, dev, qa, observer]) {
    await page.waitForFunction(
      (total) => document.querySelectorAll('.seat').length === total,
      seatTotal,
    )
  }

  async function shoot(page, viewer, state, { skipLayout = false, open = null } = {}) {
    for (const viewport of widths) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height })
      await page.waitForTimeout(400)
      if (open) {
        await openPanel(page)
        await open()
        await page.waitForTimeout(200)
      }
      if (!skipLayout) await ledger.record(page, viewer, viewport, state)
      const small = await smallestGroupFontPx(page)
      check(
        `${prefix} ${viewer}@${viewport.name} "${state}" has no group text under ${MIN_FONT_PX}px${small.length ? `: ${small.join(', ')}` : ''}`,
        small.length === 0,
      )
      await page.screenshot({
        path: `${outputDir}/${prefix}-${state}-${viewer}-${viewport.name}.png`,
        fullPage: viewport.height >= 844,
      })
      if (open) await page.keyboard.press('Escape')
    }
    await page.setViewportSize({ width: 1440, height: 900 })
  }

  // The first group is a one-time configuration event: the "Add groups" entry on the felt becomes the controls row.
  await shoot(host, 'host', '0-no-groups', { skipLayout: true })
  await shoot(host, 'host', '1-editor-first-group', {
    skipLayout: true,
    open: async () => {
      await host.getByRole('button', { name: copy.addGroups }).click()
      await host.getByRole('textbox', { name: copy.groupName }).fill(firstGroup)
    },
  })
  await host.getByRole('button', { name: copy.addGroups }).click()
  await host.getByRole('textbox', { name: copy.groupName }).fill(firstGroup)
  await host.getByRole('button', { name: copy.addGroups }).click()
  check(
    `${prefix} clicking the editor trigger with a draft keeps the editor open`,
    (await host.getByRole('dialog').count()) === 1,
  )
  await host.getByRole('button', { name: copy.addGroup, exact: true }).click()
  await host.getByRole('textbox', { name: copy.groupName }).last().fill(secondGroup)
  await host.getByRole('button', { name: copy.done }).click()
  await host.getByRole('button', { name: copy.pickTrigger }).waitFor()
  check(
    `${prefix} focus lands on the Groups button once the first group exists`,
    await focusLandsOn(host, 'groups-editor-trigger'),
  )
  check(
    `${prefix} New card announces no popup while there is nothing to confirm`,
    (await host.getByRole('button', { name: copy.newCard }).getAttribute('aria-haspopup')) === null,
  )

  await shoot(dev, 'dev', '2-group-picker-open', {
    skipLayout: true,
    open: () => dev.getByRole('button', { name: copy.pickTrigger }).click(),
  })
  await dev.getByRole('button', { name: copy.pickTrigger }).click()
  await pickFromPopover(dev, copy.pickDialog, firstGroup)
  await qa.getByRole('button', { name: copy.pickTrigger }).click()
  await pickFromPopover(qa, copy.pickDialog, secondGroup)
  await dev
    .getByRole('button', { name: copy.pickTrigger })
    .filter({ hasText: firstGroup })
    .waitFor()
  await qa
    .getByRole('button', { name: copy.pickTrigger })
    .filter({ hasText: secondGroup })
    .waitFor()
  await host.waitForTimeout(500)

  await shoot(host, 'host', '3-groups-no-turn')
  await shoot(dev, 'dev', '3-groups-no-turn')
  await shoot(observer, 'observer', '3-groups-no-turn')

  await shoot(host, 'host', '4-editor-open', {
    open: () => host.getByRole('button', { name: copy.groupsButton, exact: true }).click(),
  })
  await shoot(host, 'host', '5-people-open', {
    open: () => host.getByRole('button', { name: copy.people, exact: true }).click(),
  })
  await callGroup(host, copy, firstGroup)
  await dev.getByRole('status').filter({ hasText: firstGroup }).first().waitFor()
  await host.waitForTimeout(500)

  await shoot(host, 'host', '6-first-turn')
  await shoot(dev, 'dev', '6-first-turn-in-turn')
  await shoot(qa, 'qa', '7-first-turn-waiting')
  await shoot(observer, 'observer', '8-first-turn-observer')

  await dev.getByRole('button', { name: copy.vote('5') }).click()
  await host.waitForTimeout(500)
  await shoot(dev, 'dev', '6-first-turn-voted')
  check(
    `${prefix} Vote again does not announce N while voting`,
    (await host.getByRole('button', { name: copy.voteAgain }).getAttribute('aria-keyshortcuts')) ===
      null,
  )
  await pressStep(host)
  check(
    `${prefix} focus stays on the step button once it offers the value`,
    await focusLandsOn(host, 'card-step-button'),
  )
  await host.waitForTimeout(1200)
  check(
    `${prefix} Vote again announces the N shortcut`,
    (await host.getByRole('button', { name: copy.voteAgain }).getAttribute('aria-keyshortcuts')) ===
      'N',
  )
  check(
    `${prefix} a revealed round with groups has one reset button: Vote again, and no New round on the felt`,
    (await host.getByRole('button', { name: copy.newRound }).count()) === 0 &&
      (await host.getByRole('button', { name: copy.voteAgain }).count()) === 1,
  )
  await shoot(host, 'host', '9-first-revealed')
  await shoot(dev, 'dev', '9-first-revealed')
  await shoot(qa, 'qa', '9-first-revealed')

  await callGroup(host, copy, secondGroup)
  await qa.getByRole('status').filter({ hasText: secondGroup }).first().waitFor()
  await host.waitForTimeout(500)
  await shoot(host, 'host', '10-second-turn')
  await shoot(qa, 'qa', '10-second-turn-in-turn')
  await shoot(dev, 'dev', '10-second-turn-waiting')

  await qa.getByRole('button', { name: copy.vote('3') }).click()
  await host.waitForTimeout(500)
  await pressStep(host)
  await host.waitForTimeout(1200)
  await shoot(host, 'host', '11-both-results')
  await shoot(dev, 'dev', '11-both-results')
  await shoot(qa, 'qa', '11-both-results')
  await shoot(observer, 'observer', '11-both-results')
  const resultsText = await host
    .locator('section[aria-label]')
    .filter({ hasText: /5/ })
    .last()
    .textContent()
  check(
    `${prefix} the panel shows both values and the total`,
    /5/.test(resultsText) && /3/.test(resultsText) && /8/.test(resultsText),
  )

  // QA's value first, then Dev's, which was left behind when the card moved on.
  await pressStep(host)
  await pressStep(host)
  await host.waitForTimeout(1200)
  await shoot(host, 'host', '13-all-confirmed')
  await shoot(dev, 'dev', '13-all-confirmed')
  await shoot(qa, 'qa', '13-all-confirmed')
  await shoot(observer, 'observer', '13-all-confirmed')

  check(
    `${prefix} New card announces its confirmation once results are kept`,
    (await host.getByRole('button', { name: copy.newCard }).getAttribute('aria-haspopup')) ===
      'dialog',
  )
  await shoot(host, 'host', '12-new-card-confirm', {
    open: () => host.getByRole('button', { name: copy.newCard }).click(),
  })

  for (const page of [host, dev, qa, observer, ...extras]) await page.context().close()
}

const browser = await chromium.launch()
try {
  for (const run of RUNS) {
    console.log(`\n== ${run.locale} ${run.scheme} ${run.label}`)
    await runOne(run, browser, createLayoutLedger())
  }
} finally {
  await browser.close()
}

console.log(`\nscreenshots in ${outputDir}`)
if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed`)
  process.exit(1)
}
