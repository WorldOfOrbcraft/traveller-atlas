/** The site kit's configuration (Orbcraft 0.17 `orbcraft-site`): vercel.json is written from it (`orbcraft-site vercel`),
 *  the build is precompressed with exactly the extensions the rewrites serve (`orbcraft-site precompress`), served by
 *  that vercel.json (`orbcraft-site serve`, `bun run perf` = orbcraft-phone-perf --site), smoke-tested (`orbcraft-site smoke`) and checked
 *  (`orbcraft-site check`: vercel.json against the build, .vercelignore, docs/licensing.md), and its first screen measured
 *  (`orbcraft-site size`: the scripts and stylesheets index.html loads, Brotli as sent, and the whole build's size;
 *  printed only, no budget). */
import { defineSite } from '@dajiaohuang/orbcraft/site'

const text = (page, value, timeout = 10000) => page.waitForFunction(t => document.body.innerText.includes(t), value, { timeout })
const heading = async page => (await page.textContent('.panel h2'))?.trim()

/** The map's interactions: a deep link selects Regina and loads its sector, a click on the centre hex picks it,
 *  the zoom button zooms, and the search box opens the map at Rhylanor. */
async function mapInteractions(page) {
  await page.waitForSelector('.panel h2 a')
  if (await heading(page) !== 'Regina') throw new Error(`deep link selects ${await heading(page)}, not Regina`)
  await page.waitForFunction(() => Number(document.querySelector('canvas')?.dataset.worlds) > 0)
  const box = await page.locator('canvas').boundingBox()
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await page.waitForFunction(() => document.querySelector('.panel h2')?.textContent?.trim() === 'Regina', null, { timeout: 5000 })
  const k0 = Number(await page.locator('canvas').getAttribute('data-k'))
  await page.click('.map-zoom button:first-child')
  await page.waitForFunction(k => Number(document.querySelector('canvas')?.dataset.k) > k, k0, { timeout: 5000 })
  await page.fill('.search input', 'Rhylanor')
  await page.waitForSelector('.oc-search-hit', { timeout: 10000 })
  if (!(await page.textContent('.oc-search-hit'))?.includes('Rhylanor')) throw new Error('search does not find Rhylanor')
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => location.search.includes('at=Spin-2716'), null, { timeout: 5000 })
}

export default defineSite({
  vercel: {
    buildCommand: 'bun run fetch && bun run build && orbcraft-site precompress',
    spa: ['/', '/(en|zh)', '/(en|zh)/(.*)'],
  },
  firstScreen: { from: 'html' },
  routes: ['/', '/zh/', '/en/', '/zh/world/Core-2118', '/en/sector/Spin', '/en/polity/Im', '/zh/articles', '/zh/article/uwp', '/en/about'],
  smoke: {
    waitUntil: 'networkidle',
    routes: [
      { path: '/zh/', mark: 'map-drawn', canvas: true, act: async page => { if (!page.url().endsWith('/zh/')) throw new Error(`root moved to ${page.url()}`) } },
      { path: '/en/?at=Spin-1910', name: 'regina', canvas: true, act: mapInteractions },
      { path: '/en/world/Spin-1910', act: async page => { await text(page, 'A788899-C'); await text(page, 'Recorded routes') } },
      { path: '/zh/world/Core-2118', act: page => text(page, '星港') },
      { path: '/zh/sector/Spin', act: page => text(page, 'Regina') },
      { path: '/en/polity/Im', act: page => text(page, 'Domain of Deneb') },
      { path: '/zh/articles', act: page => text(page, '通用世界档案') },
      { path: '/zh/article/uwp', act: page => text(page, '通用世界档案') },
      { path: '/en/about', act: page => text(page, 'Mongoose Publishing') },
      { path: '/zh/world/Spin-9999', name: 'missing-world', act: page => text(page, '找不到') },
    ],
  },
})
