/** Phone page load in a local Chrome against dist/ (precompressed, served like Vercel): Lighthouse's mobile preset
 *  conditions (390 × 844 at 2×, 4× CPU slowdown, 150 ms RTT, 1.6 Mbit/s down), median of N runs per route.
 *  bun scripts/perf.ts [--runs=3] */
import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { serveDist } from './serve.ts'

const runs = Number(process.argv.find(a => a.startsWith('--runs='))?.slice(7) ?? 3)
const chrome = process.env.CHROME_PATH ?? ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome'].find(p => existsSync(p))
if (!chrome) throw new Error('Set CHROME_PATH')
const routes = ['/zh/', '/en/world/Spin-1910', '/zh/sector/Spin', '/zh/article/third-imperium']
const server = serveDist('dist')
const browser = await chromium.launch({ executablePath: chrome })
const median = (xs: number[]) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)]
try {
  for (const route of routes) {
    const lcp: number[] = [], fcp: number[] = [], bytes: number[] = [], tbt: number[] = []
    for (let i = 0; i < runs; i++) {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
      const page = await context.newPage()
      const cdp = await context.newCDPSession(page)
      await cdp.send('Network.enable')
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 })
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
      let transferred = 0
      cdp.on('Network.loadingFinished', e => { transferred += e.encodedDataLength })
      await page.addInitScript(() => {
        const m = (window as unknown as { __perf: { lcp: number; fcp: number; long: number } }).__perf = { lcp: 0, fcp: 0, long: 0 }
        new PerformanceObserver(l => { for (const e of l.getEntries()) m.lcp = e.startTime }).observe({ type: 'largest-contentful-paint', buffered: true })
        new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') m.fcp = e.startTime }).observe({ type: 'paint', buffered: true })
        new PerformanceObserver(l => { for (const e of l.getEntries()) m.long += Math.max(0, e.duration - 50) }).observe({ type: 'longtask', buffered: true })
      })
      await page.goto(`http://localhost:${server.port}${route}`, { waitUntil: 'networkidle' })
      await page.waitForTimeout(1500)
      const m = await page.evaluate(() => (window as unknown as { __perf: { lcp: number; fcp: number; long: number } }).__perf)
      lcp.push(m.lcp); fcp.push(m.fcp); tbt.push(m.long); bytes.push(transferred)
      await context.close()
    }
    console.log(`${route.padEnd(28)} LCP ${median(lcp).toFixed(0)} ms · FCP ${median(fcp).toFixed(0)} ms · TBT~ ${median(tbt).toFixed(0)} ms · ${(median(bytes) / 1024).toFixed(0)} KB transferred (median of ${runs})`)
  }
} finally { await browser.close(); server.stop(true) }
