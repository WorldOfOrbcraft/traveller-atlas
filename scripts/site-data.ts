import { hexPartition } from '@dajiaohuang/orbcraft/content/hex'
/** Builds src/generated from the cached Traveller Map files (scripts/fetch-travellermap.ts):
 *  - sectors.json: the sectors, their subsectors, sources and credits;
 *  - allegiances.json: every allegiance code with its name, polity and number of worlds;
 *  - sector/<abbr>.json: one chunk per sector with its worlds and routes, loaded when the map shows it;
 *  - capitals.json: capitals and high-population worlds, the labels of the zoomed-out map;
 *  - search.json: world names for the search box, loaded on demand;
 *  - territory.bin: two region layers (polities, allegiances) in Orbcraft's shared region encoding.
 *
 *  Territories are derived here, not copied: every hex within TERRITORY_RANGE parsecs of a world with a polity's
 *  allegiance code belongs to the nearest such world (ties go to the first in a fixed order), the hexes become hexagon
 *  regions on an integer lattice, and Orbcraft's dissolveRegions merges them by allegiance and again by polity. */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { checkRegionTopology, dissolveRegions, encodeRegionLayers, regionLayerStats, type Region, type RegionLayer } from '@dajiaohuang/orbcraft/content'
import { roundingGuard } from '@dajiaohuang/orbcraft/content/repair'
import { globalHex, latticeRing, grid, localHex, UX, UY, type Hex } from '../src/hex.ts'
import type { RecordedRoute } from '../src/routes.ts'
import { territoryColor } from '../src/palette.ts'
import { buildArticles } from './articles.ts'

const cache = '.cache/travellermap'
const out = 'src/generated'
const TERRITORY_RANGE = 2

if (!existsSync(`${cache}/manifest.json`)) {
  console.error('No Traveller Map cache: run `bun run fetch` first (docs/licensing.md says why the data is not in git).')
  process.exit(1)
}
interface Manifest { fetched: string; milieu: string; sectors: { name: string; abbreviation: string; x: number; y: number; sec: string; metadata: string }[] }
const manifest = JSON.parse(readFileSync(`${cache}/manifest.json`, 'utf8')) as Manifest
rmSync(out, { recursive: true, force: true })
mkdirSync(`${out}/sector`, { recursive: true })

interface Meta {
  Names: { Text: string; Lang?: string }[]; Abbreviation?: string; X: number; Y: number
  Credits?: unknown; Products?: { Author?: string; Title?: string; Publisher?: string; Ref?: string }[]
  DataFile?: { Source?: string; Author?: string; Publisher?: string; Milieu?: string }
  Subsectors?: { Name: string; Index: string }[]
  Allegiances?: { Name: string; Code: string; Base?: string; ShortName?: string }[]
  Routes?: { Start: string; End: string; StartOffsetX?: number; StartOffsetY?: number; EndOffsetX?: number; EndOffsetY?: number; Allegiance?: string; Type?: string }[]
}
/** A world row: hex, name, UWP, bases, remarks, zone, PBG, allegiance, stars, {Ix}, (Ex), [Cx], nobility, worlds in system. */
export type WorldRow = [string, string, string, string, string, string, string, string, string, string, string, string, string, number]
const fileOf = (name: string) => name.replace(/[^A-Za-z0-9]+/g, '-')

const allegiances = new Map<string, { name: string; base: string; short: string; count: number }>()
const owners = new Map<string, { hex: Hex; code: string; order: number }>() // hex key → world
const sectors: unknown[] = []
const capitals: [number, number, string, string, string, number][] = []
const search: [string, string][] = []
const routesBySector = new Map(manifest.sectors.map(s => [`${s.x},${s.y}`, [] as RecordedRoute[]]))
const key = (h: Hex) => `${h.gx},${h.gy}`
let total = 0, order = 0

for (const s of manifest.sectors) {
  const meta = JSON.parse(readFileSync(`${cache}/meta/${fileOf(s.name)}.json`, 'utf8')) as Meta
  const lines = readFileSync(`${cache}/sec/${fileOf(s.name)}.tab`, 'utf8').split(/\r?\n/).filter(Boolean)
  const head = lines[0].split('\t')
  const col = (name: string) => head.indexOf(name)
  const c = { hex: col('Hex'), name: col('Name'), uwp: col('UWP'), bases: col('Bases'), remarks: col('Remarks'), zone: col('Zone'), pbg: col('PBG'), alleg: col('Allegiance'), stars: col('Stars'), ix: col('{Ix}'), ex: col('(Ex)'), cx: col('[Cx]'), nob: col('Nobility'), w: col('W') }
  for (const [k, v] of Object.entries(c)) if (v < 0) throw new Error(`${s.name}: no ${k} column`)
  for (const a of meta.Allegiances ?? []) if (!allegiances.has(a.Code)) allegiances.set(a.Code, { name: a.Name, base: a.Base ?? a.Code, short: a.ShortName ?? '', count: 0 })
  const worlds: WorldRow[] = []
  for (const line of lines.slice(1)) {
    const f = line.split('\t').map(v => v.trim())
    const row: WorldRow = [f[c.hex], f[c.name], f[c.uwp], f[c.bases], f[c.remarks], f[c.zone], f[c.pbg], f[c.alleg], f[c.stars],
      f[c.ix].replace(/[{}\s]/g, ''), f[c.ex].replace(/[()]/g, ''), f[c.cx].replace(/[[\]]/g, ''), f[c.nob], Number(f[c.w]) || 0]
    worlds.push(row)
    const hex = globalHex(s.x, s.y, row[0])
    const code = row[7]
    const entry = allegiances.get(code) ?? { name: code, base: code, short: '', count: 0 }
    entry.count++; allegiances.set(code, entry)
    owners.set(key(hex), { hex, code, order: order++ })
    const remarks = row[4].split(/\s+/)
    const rank = remarks.includes('Cx') ? 3 : remarks.includes('Cs') ? 2 : remarks.includes('Cp') ? 1 : /^[A-HX?].{3}[A-F]/.test(row[2]) ? 0 : -1
    if (rank >= 0) capitals.push([hex.gx, hex.gy, row[1] || row[0], s.abbreviation, row[0], rank])
    search.push([row[1] || `${s.abbreviation} ${row[0]}`, `${s.abbreviation}-${row[0]}`])
  }
  total += worlds.length
  const routes = (meta.Routes ?? []).map(r => {
    const a = globalHex(s.x + (r.StartOffsetX ?? 0), s.y + (r.StartOffsetY ?? 0), r.Start)
    const b = globalHex(s.x + (r.EndOffsetX ?? 0), s.y + (r.EndOffsetY ?? 0), r.End)
    const start = localHex(a.gx, a.gy), end = localHex(b.gx, b.gy)
    const record: RecordedRoute = [a.gx, a.gy, b.gx, b.gy, r.Allegiance ?? '', r.Type ?? '', s.abbreviation]
    for (const position of new Set([`${start.sx},${start.sy}`, `${end.sx},${end.sy}`])) routesBySector.get(position)?.push(record)
    return [a.gx, a.gy, b.gx, b.gy, r.Allegiance ?? '', r.Type ?? ''] as const
  })
  writeFileSync(`${out}/sector/${s.abbreviation}.json`, JSON.stringify({ abbr: s.abbreviation, x: s.x, y: s.y, worlds, routes }))
  sectors.push({
    name: s.name, abbr: s.abbreviation, x: s.x, y: s.y, worlds: worlds.length, routes: routes.length,
    subsectors: 'ABCDEFGHIJKLMNOP'.split('').map(index => meta.Subsectors?.find(sub => sub.Index === index)?.Name ?? ''),
    source: meta.DataFile?.Source ?? '', author: meta.DataFile?.Author ?? '', publisher: meta.DataFile?.Publisher ?? '',
    products: (meta.Products ?? []).map(p => ({ title: p.Title ?? '', author: p.Author ?? '', publisher: p.Publisher ?? '' })),
  })
}

mkdirSync(`${out}/routes`, { recursive: true })
for (const s of manifest.sectors) {
  writeFileSync(`${out}/routes/${s.abbreviation}.json`, JSON.stringify(routesBySector.get(`${s.x},${s.y}`)))
}

// Territories: a multi-source breadth-first search over hexes inside the covered sectors.
const covered = new Set(manifest.sectors.map(s => `${s.x},${s.y}`))
const inside = ({ gx, gy }: Hex) => covered.has(`${Math.floor((gx - 1) / 32)},${Math.floor((gy - 1) / 40)}`)
const unaligned = (code: string) => /^(Na|Cs|--|XX|\?\?)/.test(code) || !code
const seeds = [...owners.values()].filter(o => !unaligned(o.code)).sort((a, b) => a.order - b.order)
const claim = hexPartition(grid, seeds.map(o => ({ hex: o.hex, value: o.code })), TERRITORY_RANGE,
  h => inside(h) && !owners.has(key(h))) // Unaligned worlds keep their own hex.
const cells: Region[] = [...claim.entries()].map(([k, { value: code, hex: { gx, gy } }]) => {
  return { id: k, name: { en: k }, kind: 'space', geometry: { type: 'Polygon', coordinates: [latticeRing({ gx, gy })] }, attributes: { code } }
})
const cellLayer: RegionLayer = { id: 'cells', title: { en: 'Hexes' }, regions: cells, claims: [] }
const baseOf = (code: string) => allegiances.get(code)?.base ?? code
/** Bases that group several states: Traveller Map gives the many Vargr polities the base Va. */
const GROUP_NAMES: Record<string, string> = { Va: 'Vargr states', Na: 'Non-aligned' }
const polityName = (base: string) => {
  if (GROUP_NAMES[base]) return GROUP_NAMES[base]
  const members = [...allegiances.entries()].filter(([, a]) => a.base === base)
  const own = allegiances.get(base)
  if (own && own.base === base && members.length <= 1) return own.name
  const names = members.map(([, a]) => a.name.split(',')[0].trim())
  return names.sort((a, b) => names.filter(n => n === b).length - names.filter(n => n === a).length)[0] ?? base
}
const byAllegiance = dissolveRegions(cellLayer, {
  group: region => String(region.attributes?.code),
  describe: code => ({ id: `a:${code}`, name: { en: allegiances.get(code)?.name ?? code }, kind: 'space', attributes: { code, base: baseOf(code), color: territoryColor(baseOf(code), code) } }),
})
// Polities from the allegiance layer: the same arcs, so the two layers share every border exactly.
const byPolity = dissolveRegions(byAllegiance, {
  group: region => String(region.attributes?.base),
  describe: base => ({ id: `p:${base}`, name: { en: polityName(base) }, kind: 'space', attributes: { base, color: territoryColor(base) } }),
})
const toPlane = (layer: RegionLayer, id: string, title: RegionLayer['title']): RegionLayer => ({
  ...layer, id, title, frame: 'charted-space', claims: ['territory-derived'],
  regions: layer.regions.map(r => ({ ...r, geometry: scale(r.geometry) })),
})
function scale(g: Region['geometry']): Region['geometry'] {
  const ring = (ring: number[][]) => ring.map(([x, y]) => [x * UX, y * UY])
  return g.type === 'Polygon' ? { type: 'Polygon', coordinates: g.coordinates.map(ring) } : { type: 'MultiPolygon', coordinates: g.coordinates.map(p => p.map(ring)) }
}
const polities = toPlane(byPolity, 'polities', { en: 'Polities', zh: '政体' })
const domains = toPlane(byAllegiance, 'allegiances', { en: 'Allegiances', zh: '效忠' })
for (const layer of [byPolity, byAllegiance]) {
  const problems = checkRegionTopology(layer)
  if (problems.length) throw new Error(`${layer.id}: ${problems.length} topology problems, first ${JSON.stringify(problems[0])}`)
}
// roundingGuard decodes the 3-digit encoding and checks its topology again (repairing and re-encoding if rounding
// broke a border); with nothing to repair the bytes are those of the plain encoding.
const bytes = encodeRegionLayers([polities, domains], { digits: 3, verify: roundingGuard })
writeFileSync(`${out}/territory.bin`, bytes)

const used = new Set(byAllegiance.regions.map(r => String(r.attributes?.code)))
const allegianceOut = Object.fromEntries([...allegiances.entries()].sort(([a], [b]) => a.localeCompare(b))
  .map(([code, a]) => [code, { name: a.name, base: a.base, short: a.short, count: a.count, territory: used.has(code) }]))
const polityOut = Object.fromEntries(byPolity.regions.map(r => [String(r.attributes?.base), { name: r.name.en, color: territoryColor(String(r.attributes?.base)),
  worlds: [...allegiances.entries()].filter(([code, a]) => a.base === r.attributes?.base && !unaligned(code)).reduce((n, [, a]) => n + a.count, 0) }]))
writeFileSync(`${out}/sectors.json`, JSON.stringify({ fetched: manifest.fetched, milieu: manifest.milieu, sectors }))
writeFileSync(`${out}/allegiances.json`, JSON.stringify({ allegiances: allegianceOut, polities: polityOut }))
writeFileSync(`${out}/capitals.json`, JSON.stringify(capitals.sort((a, b) => b[5] - a[5])))
writeFileSync(`${out}/search.json`, JSON.stringify(search))
const articles = buildArticles(out)

const stats = (l: RegionLayer) => regionLayerStats(l)
console.log(`${manifest.sectors.length} sectors, ${total} worlds, ${allegiances.size} allegiance codes, ${capitals.length} labelled worlds`)
console.log(`territory: ${cells.length} hexes → ${polities.regions.length} polities (${stats(polities).vertices} vertices), ${domains.regions.length} allegiances; ${bytes.length} bytes`)
console.log(`articles: ${articles}`)
console.log(`sector chunks: ${readdirSync(`${out}/sector`).length}`)
