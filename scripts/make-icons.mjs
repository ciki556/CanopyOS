// Regenerates the PNG app icons from the leaf mark. Run: node scripts/make-icons.mjs
import { chromium } from 'playwright'
const leaf = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="100%" height="100%"><rect width="64" height="64" fill="#8dbb6f"/><g transform="translate(32 32) scale(${pad}) translate(-32 -32)" fill="none" stroke="#10140e" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M19 46c0-18 9-28 28-28 0 19-9 29-26 29"/><path d="M19 46c5-9 11-15 19-19"/></g></svg>`
const browser = await chromium.launch()
for (const [name, size, pad] of [['icon-192', 192, 1], ['icon-512', 512, 1], ['icon-maskable-512', 512, 0.72], ['apple-touch-icon', 180, 0.9]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(`<body style="margin:0">${leaf(pad)}</body>`)
  await page.screenshot({ path: `public/icons/${name}.png` })
  await page.close()
}
await browser.close()
