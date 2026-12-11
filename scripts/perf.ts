/** Phone page loads against dist/ served by its own vercel.json (Orbcraft's serveVercel: the Brotli copies, the cache
 *  headers, the fallback), measured by Orbcraft's ./perf (Lighthouse's mobile preset applied in the browser), median
 *  of N runs per route. Run after `bun run build && orbcraft-site precompress`. bun scripts/perf.ts [--runs=3] */
import { readFileSync } from 'node:fs'
import { serveVercel } from '@dajiaohuang/orbcraft/site'
import { measurePages } from '@dajiaohuang/orbcraft/perf'

const runs = Number(process.argv.find(a => a.startsWith('--runs='))?.slice(7) ?? 3)
const pages = ['/zh/', '/en/world/Spin-1910', '/zh/sector/Spin', '/zh/article/third-imperium']
const site = await serveVercel({ dir: 'dist', config: JSON.parse(readFileSync('vercel.json', 'utf8')) })
try {
  for (const { samples: _, ...row } of await measurePages({ origin: site.origin, pages, runs, mark: 'map-drawn' })) console.log(JSON.stringify(row))
} finally { await site.close() }
process.exit(0)
