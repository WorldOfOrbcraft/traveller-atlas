/** Writes vercel.json (or with --check, fails when it differs): the Brotli rewrites from Orbcraft's
 *  vercelBrotliRoutes() for the extensions precompress.ts compresses, the routes of the single-page app, a year's
 *  immutable cache for the hashed /assets/ files and no-cache for the files without a hash. */
import { readFileSync, writeFileSync } from 'node:fs'
import { vercelBrotliRoutes } from '@dajiaohuang/orbcraft/bundler'
import { EXTENSIONS } from './routes.ts'

export function vercelJson() {
  const brotli = vercelBrotliRoutes({ path: '/assets', extensions: EXTENSIONS })
  return {
    $schema: 'https://openapi.vercel.sh/vercel.json',
    framework: 'vite',
    installCommand: 'bun install --frozen-lockfile',
    buildCommand: 'bun run fetch && bun run build && bun run precompress',
    outputDirectory: 'dist',
    rewrites: [
      ...brotli.rewrites,
      { source: '/', destination: '/index.html' },
      { source: '/(en|zh)', destination: '/index.html' },
      { source: '/(en|zh)/(.*)', destination: '/index.html' },
    ],
    headers: [
      ...brotli.headers,
      { source: '/((?!assets/|assets-br/|assets-identity/).*)', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
    ],
  }
}

if (import.meta.main) {
  const text = JSON.stringify(vercelJson(), null, 2) + '\n'
  if (process.argv.includes('--check')) {
    if (readFileSync('vercel.json', 'utf8') !== text) { console.error('vercel.json is out of date: run bun scripts/vercel-json.ts'); process.exit(1) }
  } else writeFileSync('vercel.json', text)
}
