// The table must not move when the second person sits down: the top row of seats is reserved while the viewer is alone.
// Checks the table box with one person and with two, with and without groups, from 390 to 1872 px wide.
// Usage: node e2e/table-second-person.mjs <baseUrl> <outputDir>
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

const baseUrl = process.argv[2] ?? 'http://127.0.0.1:3000'
const outputDir = process.argv[3] ?? join(tmpdir(), 'sprintkit-second-person-shots')
mkdirSync(outputDir, { recursive: true })

const VIEWPORTS = [
  { name: '390x844', width: 390, height: 844 },
  { name: '800x900', width: 800, height: 900 },
  { name: '1280x768', width: 1280, height: 768 },
  { name: '1872x1000', width: 1872, height: 1000 },
]

const failures = []
const check = (label, ok) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`)
  if (!ok) failures.push(label)
}

const tableBox = (page) =>
  page.evaluate(() => {
    const table = document.querySelector('.table-surface')
    if (!table) return null
    const rect = table.getBoundingClientRect()
    return [rect.x + scrollX, rect.y + scrollY, rect.width, rect.height].map(Math.round)
  })

async function runOne(browser, { viewport, withGroups, reducedMotion }) {
  const label = `${viewport.name}${withGroups ? '-groups' : ''}${reducedMotion === 'reduce' ? '-calm' : ''}`
  const host = await (await browser.newContext({ reducedMotion })).newPage()
  await host.setViewportSize({ width: viewport.width, height: viewport.height })
  await host.goto(baseUrl)
  await host.getByLabel('Your name').fill('Ana')
  await host.getByRole('button', { name: 'Create a room' }).click()
  await host.waitForURL(/\/r\//)
  await host.waitForFunction(() => document.querySelectorAll('.seat').length === 1)
  if (withGroups) {
    await host.getByRole('button', { name: 'Add groups' }).click()
    await host.getByRole('textbox', { name: 'Group name' }).fill('Dev')
    await host.getByRole('button', { name: 'Add a group', exact: true }).click()
    await host.getByRole('textbox', { name: 'Group name' }).last().fill('QA')
    await host.getByRole('button', { name: 'Done' }).click()
    await host.getByRole('button', { name: /^Your group/ }).waitFor()
  }
  await host.waitForTimeout(500)
  const alone = await tableBox(host)
  await host.screenshot({ path: `${outputDir}/${label}-alone.png`, fullPage: true })

  const guest = await (await browser.newContext({ reducedMotion })).newPage()
  await guest.setViewportSize({ width: viewport.width, height: viewport.height })
  await guest.goto(host.url())
  await guest.getByLabel('Your name').fill('Davi')
  await guest.getByRole('button', { name: 'Join room' }).click()
  await host.waitForFunction(() => document.querySelectorAll('.seat').length === 2)
  await host.waitForTimeout(900)
  const together = await tableBox(host)
  await host.screenshot({ path: `${outputDir}/${label}-two.png`, fullPage: true })
  check(
    `${label} the table keeps its box when the second person joins (${alone} -> ${together})`,
    JSON.stringify(alone) === JSON.stringify(together),
  )
  await host.context().close()
  await guest.context().close()
}

const browser = await chromium.launch()
try {
  for (const viewport of VIEWPORTS) {
    for (const withGroups of [false, true]) {
      await runOne(browser, { viewport, withGroups, reducedMotion: 'no-preference' })
    }
    // Only on the larger screens: the server limits how many rooms one address creates per minute.
    if (viewport.width >= 1280)
      await runOne(browser, { viewport, withGroups: false, reducedMotion: 'reduce' })
  }
} finally {
  await browser.close()
}
console.log(failures.length === 0 ? 'PASS' : `FAIL ${failures.length}`)
process.exit(failures.length === 0 ? 0 : 1)
