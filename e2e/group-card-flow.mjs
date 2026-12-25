// A facilitator and three more browsers take one card through two groups: assign, call, vote, reveal, confirm,
// ask before anything is thrown away, next card and history. Also people coming and going in the middle of a
// turn, the role changing hands and a keyboard-only pass. The panel and the table keep their size on the way.
// Usage: node e2e/group-card-flow.mjs <baseUrl> [screenshotDir]
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

const baseUrl = process.argv[2] ?? 'http://127.0.0.1:3000'
const outputDir = process.argv[3]
if (outputDir) mkdirSync(outputDir, { recursive: true })

const WIDE = { width: 1440, height: 900 }
const failures = []
const check = (label, ok) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`)
  if (!ok) failures.push(label)
}

const browser = await chromium.launch()

async function open(name, url, viewport = WIDE) {
  const context = await browser.newContext({ locale: 'en-US', viewport })
  const page = await context.newPage()
  page.on('pageerror', (error) => failures.push(error.message))
  await page.goto(url)
  await page.getByLabel('Your name').fill(name)
  await page.getByRole('button', { name: url === baseUrl ? 'Create a room' : 'Join room' }).click()
  await page.waitForURL(/\/r\//)
  return page
}

const panelOf = (page) => page.getByRole('region', { name: 'Current card' })
const stepOf = (page) => page.locator('#card-step-button')
const groupValueOf = (page, group) =>
  panelOf(page).locator('li').filter({ hasText: group }).locator('[data-group-value]')

async function waitForStep(page, label) {
  try {
    await page.waitForFunction(
      (text) => document.querySelector('#card-step-button')?.textContent?.startsWith(text),
      label,
      { timeout: 8000 },
    )
    check(`step reads "${label}"`, true)
  } catch {
    check(`step reads "${label}" (got "${await stepOf(page).textContent()}")`, false)
  }
}

// The accessible name of what has the focus, once it settles.
async function focusIsOn(page, name) {
  try {
    await page.waitForFunction(
      (text) => {
        const element = document.activeElement
        const label = element?.getAttribute('aria-label') ?? element?.textContent ?? ''
        return label.startsWith(text)
      },
      name,
      { timeout: 3000 },
    )
    return true
  } catch {
    return false
  }
}

async function press(page, label) {
  await waitForStep(page, label)
  await stepOf(page).click()
}

const vote = (page, card) => page.getByRole('button', { name: `Vote ${card}`, exact: true }).click()

const sizeOf = async (locator) => {
  const box = await locator.boundingBox()
  return box ? `${Math.round(box.width)}x${Math.round(box.height)}` : 'missing'
}

const sizes = []
async function measure(page, state) {
  sizes.push({
    state,
    panel: await sizeOf(panelOf(page)),
    table: await sizeOf(page.locator('.table-surface')),
  })
  if (outputDir) await page.screenshot({ path: `${outputDir}/flow-${state}.png` })
}

async function assign(page, person, group) {
  await page
    .getByRole('group', { name: `Group for ${person}` })
    .getByRole('button', { name: group, exact: true })
    .click()
}

try {
  const host = await open('Ana', baseUrl)
  const davi = await open('Davi', host.url())
  const quenia = await open('Quenia', host.url())
  const olga = await open('Olga', host.url())

  await host.getByRole('button', { name: 'Add groups' }).click()
  await host.getByRole('textbox', { name: 'Group name' }).fill('Dev')
  await host.getByRole('button', { name: 'Add a group', exact: true }).click()
  await host.getByRole('textbox', { name: 'Group name' }).last().fill('QA')
  await host.getByRole('button', { name: 'Done' }).click()

  const prompt = (page) => page.getByRole('button', { name: /Choose your group/ })
  await prompt(davi).waitFor()
  check('a member without a group is asked on the deck', true)
  check('the facilitator is not asked', (await prompt(host).count()) === 0)

  await measure(host, '01-nobody-assigned')
  await press(host, 'Assign people')
  await assign(host, 'Davi', 'Dev')
  await assign(host, 'Quenia', 'QA')
  await host.keyboard.press('Escape')

  await measure(host, '02-queued')
  await press(host, 'Call Dev')
  await waitForStep(host, 'Reveal Dev')
  check('reveal waits for a vote', await stepOf(host).isDisabled())
  await measure(host, '03-voting')

  // Calling another group with a vote on the table asks first, and keeping changes nothing.
  await vote(davi, 5)
  await panelOf(host).getByRole('button', { name: 'Call QA' }).click()
  await host.getByRole('alert').filter({ hasText: 'votes of Dev' }).waitFor()
  await measure(host, '04-discard-question')
  check('the question takes the focus', await focusIsOn(host, 'Keep it'))
  await host.keyboard.press('Enter')
  await waitForStep(host, 'Reveal Dev')
  check('keeping gives the focus back to the row', await focusIsOn(host, 'Call QA'))

  await press(host, 'Reveal Dev')
  await waitForStep(host, 'Confirm 5 and call QA')
  await measure(host, '05-revealed')
  check(
    'a new step is announced',
    (await host.locator('[data-step-announcement]').allTextContents()).join() ===
      'Confirm 5 and call QA',
  )

  // Without room beside the table the panel is a sheet over the deck, leaving the step button in sight.
  for (const viewport of [
    { width: 800, height: 900 },
    { width: 390, height: 844 },
  ]) {
    const at = `at ${viewport.width}px`
    await host.setViewportSize(viewport)
    await host.locator('.table-surface #card-step-button').waitFor()
    const toggle = host.getByRole('button', { name: 'Current card', exact: true })
    check(`the sheet starts closed ${at}`, !(await panelOf(host).isVisible()))
    await toggle.click({ timeout: 3000 })
    const decision = await host.locator('[data-decision]').boundingBox()
    const sheet = await host.locator('[data-card-sheet]').boundingBox()
    const step = await stepOf(host).boundingBox()
    check(`the value to confirm is in sight ${at}`, decision.y + decision.height <= viewport.height)
    check(`the sheet leaves the step button in sight ${at}`, sheet.y >= step.y + step.height)
    check(
      `no sideways scroll ${at}`,
      await host.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    )
    await host.keyboard.press('Escape')
    check(`Escape closes the sheet ${at}`, !(await panelOf(host).isVisible()))
    check(`and gives the focus back ${at}`, await focusIsOn(host, 'Current card'))
    await toggle.click()
    const close = host.getByRole('button', { name: 'Close the current card' })
    check(`the sheet has a close button ${at}`, (await close.count()) === 1)
    await close.click({ timeout: 3000 })
    check(`which closes it ${at}`, !(await panelOf(host).isVisible()))
  }
  await host.setViewportSize(WIDE)
  await host.locator('.table-surface #card-step-button').waitFor({ state: 'detached' })

  await panelOf(host).getByRole('button', { name: '8', exact: true }).click()
  await press(host, 'Confirm 8 and call QA')
  await waitForStep(host, 'Reveal QA')
  check('Dev keeps the confirmed value', (await groupValueOf(host, 'Dev').textContent()) === '8')
  check('the member sees it too', (await groupValueOf(davi, 'Dev').textContent()) === '8')

  // A late joiner has no group until somebody gives them one, then votes in the turn under way.
  const late = await open('Lia', host.url())
  await panelOf(host).getByRole('button', { name: 'People' }).click()
  await assign(host, 'Lia', 'QA')
  await host.keyboard.press('Escape')
  await vote(late, 3)
  await vote(quenia, 3)
  await late.context().close()
  await press(host, 'Reveal QA')
  // A double click takes one step only: the second one would close the card.
  await waitForStep(host, 'Confirm 3 for QA')
  await stepOf(host).dblclick()
  await waitForStep(host, 'Next card')
  await host.waitForTimeout(500)
  check(
    'a double click does not reach the next card',
    (await stepOf(host).textContent()) === 'Next card',
  )
  await measure(host, '06-all-confirmed')
  check('total', (await panelOf(host).locator('[data-group-total]').textContent()) === '11')

  await panelOf(host).getByRole('button', { name: 'Estimate Dev again' }).click()
  await host.getByRole('alert').filter({ hasText: 'already has a confirmed value' }).waitFor()
  await host.getByRole('button', { name: 'Keep it' }).click()

  // A second press on the value gives up the edit.
  await panelOf(host).getByRole('button', { name: "Change Dev's value, now 8" }).click()
  await waitForStep(host, 'Confirm 8 for Dev')
  await panelOf(host).getByRole('button', { name: "Change Dev's value, now 8" }).click()
  await waitForStep(host, 'Next card')

  // Changing a confirmed value does not open a turn.
  await panelOf(host).getByRole('button', { name: "Change Dev's value, now 8" }).click()
  await panelOf(host).getByRole('button', { name: '13', exact: true }).click()
  await press(host, 'Confirm 13 for Dev')
  await waitForStep(host, 'Next card')

  await press(host, 'Next card')
  await waitForStep(host, 'Call Dev')
  await panelOf(host).getByRole('button', { name: 'History (1)' }).click()
  const history = await host.getByRole('dialog', { name: 'History' }).textContent()
  check('history keeps both confirmed values', /Dev 13/.test(history) && /QA 3/.test(history))
  await host.keyboard.press('Escape')

  // Calling from a row hides that button, so the step button takes the focus.
  await panelOf(host).getByRole('button', { name: 'Call QA' }).press('Enter')
  await waitForStep(host, 'Reveal QA')
  check(
    'a call from the row leaves the focus on the step button',
    await focusIsOn(host, 'Reveal QA'),
  )

  // Keyboard only: the step button keeps the focus from one step to the next.
  await panelOf(host).getByRole('button', { name: 'New card' }).click()
  await waitForStep(host, 'Call Dev')
  await stepOf(host).focus()
  await host.keyboard.press('Enter')
  await waitForStep(host, 'Reveal Dev')
  await vote(davi, 2)
  await waitForStep(host, 'Reveal Dev')
  await host.locator('#card-step-button[aria-disabled="false"]').waitFor()
  await host.keyboard.press('r')
  await waitForStep(host, 'Confirm 2 and call QA')
  await stepOf(host).focus()
  await host.keyboard.press('Enter')
  await waitForStep(host, 'Reveal QA')
  check(
    'focus stays on the step button',
    await host.evaluate(() => document.activeElement?.id === 'card-step-button'),
  )

  // The member only follows: no step button and no row actions.
  check('member has no step button', (await stepOf(davi).count()) === 0)
  check(
    'member cannot call groups',
    (await panelOf(davi)
      .getByRole('button', { name: /^Call / })
      .count()) === 0,
  )

  // Narrow: the step button moves to the felt.
  await host.setViewportSize({ width: 390, height: 844 })
  await host.locator('.table-surface #card-step-button').waitFor()
  check('step button on the felt on a phone', true)
  check(
    'no sideways scroll on a phone',
    await host.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  )
  await host.setViewportSize(WIDE)

  // The role changes hands in the middle of the turn.
  // Crossing the breakpoint animates the seats between lists, so two can exist for a moment, starting late.
  await host.waitForTimeout(1000)
  await host.waitForFunction(
    () => document.querySelectorAll('[aria-label="Options for Olga"]').length === 1,
  )
  await host.getByRole('button', { name: 'Options for Olga' }).click()
  await host.getByRole('button', { name: 'Make facilitator' }).click()
  await host.getByRole('button', { name: 'Confirm', exact: true }).click()
  await waitForStep(olga, 'Reveal QA')
  await stepOf(host).waitFor({ state: 'detached' })
  check('the former facilitator loses the step button', true)

  const [first] = sizes
  for (const { state, panel, table } of sizes) {
    check(`table keeps its size in ${state} (${table})`, table === first.table)
    check(`panel keeps its size in ${state} (${panel})`, panel === first.panel)
  }
} catch (error) {
  failures.push(error.message)
  console.error(error.message.split('\n').slice(0, 8).join('\n'))
} finally {
  await browser.close()
}

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed`)
  process.exit(1)
}
