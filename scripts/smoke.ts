/** Interaction checks in a local Chrome against the built dist/ (served like Vercel by scripts/serve.ts):
 *  the map paints territories and loads sectors when zoomed, a deep link selects a world, a click on a hex picks it,
 *  search finds a world, and every kind of page renders in both languages without console errors.
 *  bun scripts/smoke.ts [screenshotDir] */
import { existsSync, mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { serveDist } from './serve.ts'

const shots = process.argv[2]
if (shots) mkdirSync(shots, { recursive: true })
const chrome = process.env.CHROME_PATH ?? ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome'].find(p => existsSync(p))
if (!chrome) throw new Error('Set CHROME_PATH')
const server = serveDist('dist')
const base = `http://localhost:${server.port}`
const browser = await chromium.launch({ executablePath: chrome })
const failures: string[] = []
const check = (ok: unknown, what: string) => { if (!ok) failures.push(what); console.log(`${ok ? 'ok ' : 'FAIL'} ${what}`) }
try {
  for (const [name, viewport] of [['desktop', { width: 1280, height: 800 }], ['phone', { width: 390, height: 844 }]] as const) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: name === 'phone' ? 2 : 1, hasTouch: name === 'phone' })
    const errors: string[] = []
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
    page.on('pageerror', e => errors.push(String(e)))
    await page.goto(`${base}/zh/`)
    await page.waitForFunction(() => document.querySelector('canvas')?.dataset.k)
    await page.waitForTimeout(600)
    check(page.url().endsWith('/zh/'), `${name}: root stays /zh/`)
    if (shots) await page.screenshot({ path: `${shots}/${name}-map.png` })
    // Deep link to Regina: the panel shows it and the sector chunk loads.
    await page.goto(`${base}/en/?at=Spin-1910`)
    await page.waitForSelector('.panel h2 a')
    check((await page.textContent('.panel h2')) === 'Regina', `${name}: deep link selects Regina`)
    await page.waitForFunction(() => Number(document.querySelector('canvas')?.dataset.worlds) > 0)
    check(true, `${name}: zoomed map loads sector worlds`)
    if (shots) await page.screenshot({ path: `${shots}/${name}-regina.png` })
    // Click a hex: the centre of the canvas is Regina.
    const box = (await page.locator('canvas').boundingBox())!
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await page.waitForTimeout(200)
    check((await page.textContent('.panel h2')) === 'Regina', `${name}: clicking the hex picks Regina`)
    // Zoom with the button keeps the map working.
    const k0 = Number(await page.locator('canvas').getAttribute('data-k'))
    await page.click('.map-zoom button:first-child')
    await page.waitForTimeout(150)
    check(Number(await page.locator('canvas').getAttribute('data-k')) > k0, `${name}: zoom button zooms in`)
    // Search.
    await page.fill('.search input', 'Rhylanor')
    await page.waitForSelector('.hits li', { timeout: 10000 })
    check((await page.textContent('.hits li'))?.includes('Rhylanor'), `${name}: search finds Rhylanor`)
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => location.search.includes('at=Spin-2716'))
    check(true, `${name}: search result opens the map at Rhylanor`)
    for (const [path, text] of [['/en/world/Spin-1910', 'A788899-C'], ['/zh/world/Core-2118', '星港'], ['/zh/sector/Spin', 'Regina'], ['/en/polity/Im', 'Domain of Deneb'],
      ['/zh/articles', '通用世界档案'], ['/zh/article/uwp', '通用世界档案'], ['/en/about', 'Mongoose Publishing'], ['/zh/world/Spin-9999', '找不到']] as const) {
      await page.goto(base + path)
      try { await page.waitForFunction(t => document.body.innerText.includes(t), text, { timeout: 10000 }); check(true, `${name}: ${path} shows "${text}"`) }
      catch { check(false, `${name}: ${path} shows "${text}"`) }
      if (shots && name === 'phone' && /world\/Spin|sector/.test(path)) await page.screenshot({ path: `${shots}/${name}-${path.split('/').slice(2).join('-')}.png`, fullPage: false })
    }
    check(errors.length === 0, `${name}: no console errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`)
    await page.close()
  }
} finally {
  await browser.close()
  server.stop(true)
}
if (failures.length) { console.error(`${failures.length} failed`); process.exit(1) }
console.log('all interaction checks passed')
