/** First-screen budget: the scripts and stylesheets dist/index.html loads (entry, modulepreloads, CSS), at Brotli
 *  quality 11, must stay within BUDGET. Also prints the build's file count and size. Run after `vite build`. */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { brotliCompressSync, constants } from 'node:zlib'

const BUDGET = 160 * 1024
const root = process.argv[2] ?? 'dist'
const html = readFileSync(`${root}/index.html`, 'utf8')
const files = [...html.matchAll(/(?:src|href)="\/assets\/([^"]+\.(?:js|css))"/g)].map(m => m[1])
const read = (name: string) => ['assets', 'assets-identity'].map(d => join(root, d, name)).find(existsSync)!
let total = 0
for (const name of files) {
  const bytes = readFileSync(read(name))
  const br = brotliCompressSync(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length
  total += br
  console.log(`${String(br).padStart(8)} B br  ${String(bytes.length).padStart(8)} B  ${name}`)
}
function walk(dir: string): string[] { return readdirSync(dir).flatMap(f => statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]) }
const all = walk(root)
console.log(`first screen: ${(total / 1024).toFixed(1)} KB br (budget ${BUDGET / 1024} KB); build: ${all.length} files, ${(all.reduce((n, f) => n + statSync(f).size, 0) / 1024 / 1024).toFixed(2)} MB`)
if (total > BUDGET) { console.error('first-screen budget exceeded'); process.exit(1) }
