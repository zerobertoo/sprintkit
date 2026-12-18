// Two real browsers against the built app: create, join, vote, reveal, hand over the room.
// Usage: node e2e/two-browsers.mjs <baseUrl>
import { chromium } from 'playwright'

const baseUrl = process.argv[2] ?? 'http://127.0.0.1:3000'

const browser = await chromium.launch()
const failures = []
const check = (label, ok) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`)
  if (!ok) failures.push(label)
}

try {
  const host = await (await browser.newContext({ locale: 'en-US' })).newPage()
  const guest = await (await browser.newContext({ locale: 'pt-BR' })).newPage()

  await host.goto(baseUrl)
  await host.getByLabel('Your name').fill('Ana')
  await host.getByRole('button', { name: 'Create a room' }).click()
  await host.waitForURL(/\/r\//)

  await guest.goto(host.url())
  await guest.getByLabel('Seu nome').fill('Bia')
  await guest.getByRole('button', { name: 'Entrar na sala' }).click()
  await guest.getByText('0/2 votaram').waitFor()
  await host.getByText('0/2 voted').waitFor()

  check(
    'only the facilitator sees the reveal button',
    (await guest.getByRole('button', { name: 'Revelar cartas' }).count()) === 0,
  )

  const avatarSources = (page) =>
    page.locator('img[alt=""]').evaluateAll((images) => images.map((image) => image.src).join())
  const avatarsSeenByGuest = await avatarSources(guest)
  await host.getByRole('button', { name: 'New face' }).click()
  await guest.waitForFunction(
    (before) =>
      [...document.querySelectorAll('img[alt=""]')].map((image) => image.src).join() !== before,
    avatarsSeenByGuest,
    { timeout: 5000 },
  )
  check('clicking your own avatar draws a new one for everybody', true)
  check(
    'only your own avatar is clickable',
    (await guest.getByRole('button', { name: 'Novo rosto' }).count()) === 1,
  )

  const revealButton = host.getByRole('button', { name: /Reveal cards|Waiting for votes/ })
  const revealYBeforeTimer = (await revealButton.boundingBox()).y
  await host.getByRole('button', { name: 'Timer', exact: true }).click()
  await host.getByRole('button', { name: '1 min' }).click()
  await host.getByRole('button', { name: 'Stop the timer' }).waitFor()
  check(
    'starting the timer does not move the reveal button',
    (await revealButton.boundingBox()).y === revealYBeforeTimer,
  )
  await host.getByRole('button', { name: 'Stop the timer' }).click()

  await host.getByRole('button', { name: 'Vote 5' }).click()
  await guest.keyboard.press('3')
  await host.getByText('2/2 voted').waitFor()
  check('both votes were counted', true)
  check(
    'the guest vote stays hidden before the reveal',
    (await host.getByText('Median').count()) === 0,
  )

  await host.getByRole('button', { name: 'Reveal cards' }).click()
  await host.getByText('Median').waitFor({ timeout: 10_000 })
  await guest.getByText('Mediana').waitFor({ timeout: 10_000 })
  check('everyone sees the results after the reveal', true)

  await host.locator('.seat').filter({ hasText: 'Bia' }).hover()
  await host.getByRole('button', { name: 'Options for Bia' }).click()
  await host.getByRole('button', { name: 'Make facilitator' }).click()
  await host.getByRole('button', { name: 'Confirm' }).click()
  await guest.getByRole('button', { name: 'Nova rodada' }).waitFor({ timeout: 5000 })
  check('handing over the room gives Bia the round controls', true)
  await host
    .getByRole('button', { name: 'New round' })
    .waitFor({ state: 'detached', timeout: 5000 })
  check(
    'Ana no longer sees them',
    (await host.getByRole('button', { name: 'New round' }).count()) === 0,
  )

  const custom = await (await browser.newContext({ locale: 'en-US' })).newPage()
  await custom.goto(baseUrl)
  await custom.getByLabel('Your name').fill('Caio')
  await custom.getByText('Custom', { exact: true }).click()
  const cardsField = custom.getByLabel('Your cards')
  await cardsField.fill('3, 6 9;12 6 ')
  await custom.getByRole('button', { name: 'Add the "?" card' }).click()
  await custom.getByRole('button', { name: 'Add the coffee break card' }).click()
  await custom.getByRole('button', { name: 'Remove card 6' }).click()
  check(
    'the custom deck becomes one chip per card, without duplicates',
    (await custom.locator('ul button[aria-label^="Remove card"]').count()) === 5,
  )
  await custom.getByRole('button', { name: 'Create a room' }).click()
  await custom.waitForURL(/\/r\//)
  await custom.getByRole('button', { name: 'Vote 12' }).waitFor()
  check(
    'the room deck is the chips, in order',
    (await custom.getByRole('button', { name: /^Vote / }).count()) === 5,
  )
} catch (error) {
  console.log(`FAIL unexpected: ${error.message.split('\n').slice(0, 14).join('\n')}`)
  failures.push('unexpected')
} finally {
  await browser.close()
}
process.exit(failures.length === 0 ? 0 : 1)
