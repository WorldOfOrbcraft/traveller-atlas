/** Checks on the generated data (run `bun run data` first): the territory file decodes to two seamless layers, each
 *  sector chunk is well formed, articles are bilingual, and vercel.json matches what scripts/vercel-json.ts writes. */
import { expect, test } from 'bun:test'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { checkRegionTopology, decodeRegionLayers, regionAt } from '@dajiaohuang/orbcraft/content'
import { globalHex, hexPoint } from '../src/hex'
import { vercelJson } from '../scripts/vercel-json'

const gen = 'src/generated'
test('generated data exists', () => { expect(existsSync(`${gen}/territory.bin`)).toBe(true) })

test('territory layers decode, have no topology problems and agree with world allegiances', () => {
  const [polities, allegiances] = decodeRegionLayers(new Uint8Array(readFileSync(`${gen}/territory.bin`)))
  expect(polities.id).toBe('polities')
  expect(allegiances.id).toBe('allegiances')
  expect(checkRegionTopology(polities, { tolerance: 1e-6 })).toEqual([])
  expect(checkRegionTopology(allegiances, { tolerance: 1e-6 })).toEqual([])
  const spin = JSON.parse(readFileSync(`${gen}/sector/Spin.json`, 'utf8'))
  for (const [hex, code] of [['1910', 'ImDd'], ['1223', 'SwCf'], ['0527', 'DaCf']]) {
    const point = hexPoint(globalHex(spin.x, spin.y, hex))
    expect(regionAt(allegiances, point)?.attributes?.code).toBe(code)
  }
  expect(regionAt(polities, hexPoint(globalHex(0, 0, '2118')))?.attributes?.base).toBe('Im')
})

test('sector chunks are well formed', () => {
  const sectors = JSON.parse(readFileSync(`${gen}/sectors.json`, 'utf8')).sectors
  expect(sectors.length).toBe(readdirSync(`${gen}/sector`).length)
  let worlds = 0
  for (const s of sectors) {
    const chunk = JSON.parse(readFileSync(`${gen}/sector/${s.abbr}.json`, 'utf8'))
    expect(chunk.worlds.length).toBe(s.worlds)
    for (const w of chunk.worlds) { expect(w.length).toBe(14); expect(w[0]).toMatch(/^(0[1-9]|[12]\d|3[0-2])(0[1-9]|[1-3]\d|40)$/) }
    worlds += s.worlds
  }
  expect(worlds).toBeGreaterThan(15000)
})

test('articles are bilingual and cite sources', () => {
  for (const file of readdirSync('content/articles')) {
    const a = JSON.parse(readFileSync(`content/articles/${file}`, 'utf8'))
    for (const f of ['title', 'summary', 'body']) { expect(a[f].en.length).toBeGreaterThan(0); expect(a[f].zh.length).toBeGreaterThan(0) }
    expect(a.sources.length).toBeGreaterThan(0)
  }
})

test('vercel.json is current and its Brotli rewrites cover what precompress.ts compresses', () => {
  expect(JSON.parse(readFileSync('vercel.json', 'utf8'))).toEqual(vercelJson())
})
