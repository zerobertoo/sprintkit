// The GitHub image is 1280x640; the Open Graph image served by the app is 1200x630.
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const outputPath = resolve(process.argv[2] ?? 'docs/social-preview.png')
const width = Number(process.argv[3] ?? 1280)
const height = Number(process.argv[4] ?? 640)
const templateUrl = pathToFileURL(resolve('scripts/social-preview.html')).href

mkdirSync(dirname(outputPath), { recursive: true })

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width, height } })
  await page.goto(templateUrl)
  await page.addStyleTag({ content: `body { width: ${width}px; height: ${height}px; }` })
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: outputPath })
} finally {
  await browser.close()
}

console.log(`Saved ${outputPath}`)
