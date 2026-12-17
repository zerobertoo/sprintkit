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

  // Planning poker is "coming soon" on the home page; the preview flag unlocks it.
  await host.goto(`${baseUrl}/?preview=poker`)
  await host.getByLabel('Your name').fill('Ana')
  await host.getByRole('button', { name: 'Planning poker' }).click()
  await host.getByRole('button', { name: 'Create a room' }).click()
  await host.waitForURL(/\/r\//)

  await guest.goto(host.url())
  await guest.getByLabel('Seu nome').fill('Bia')
  await guest.getByRole('button', { name: 'Entrar na sala' }).click()
  await guest.getByText('2 na mesa').waitFor()
  await host.getByText('2 at the table').waitFor()

  check(
    'only the facilitator sees the reveal button',
    (await guest.getByRole('button', { name: 'Revelar cartas' }).count()) === 0,
  )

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

  await host.getByRole('button', { name: 'Make Bia the facilitator' }).click()
  await guest.getByRole('button', { name: 'Nova rodada' }).waitFor({ timeout: 5000 })
  check('handing over the room gives Bia the round controls', true)
  await host.getByText('Waiting for the facilitator').waitFor({ timeout: 5000 })
  check(
    'Ana no longer sees them',
    (await host.getByRole('button', { name: 'New round' }).count()) === 0,
  )
} catch (error) {
  console.log(`FAIL unexpected: ${error.message.split('\n')[0]}`)
  failures.push('unexpected')
} finally {
  await browser.close()
}
process.exit(failures.length === 0 ? 0 : 1)
