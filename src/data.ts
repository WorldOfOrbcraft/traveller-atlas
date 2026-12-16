/** Loaders for the generated data. Each one is fetched once, when something first needs it. */
import type { RegionLayer } from '@dajiaohuang/orbcraft/content'
import sectorsData from './generated/sectors.json'
import territoryUrl from './generated/territory.bin?url'
import type { Text } from './i18n'
import type { RecordedRoute } from './routes'

/** hex, name, UWP, bases, remarks, zone, PBG, allegiance, stars, {Ix}, (Ex), [Cx], nobility, worlds in system. */
export type WorldRow = [string, string, string, string, string, string, string, string, string, string, string, string, string, number]
export interface SectorChunk { abbr: string; x: number; y: number; worlds: WorldRow[]; routes: [number, number, number, number, string, string][] }
export interface SectorInfo {
  name: string; abbr: string; x: number; y: number; worlds: number; routes: number; subsectors: string[]
  source: string; author: string; publisher: string; products: { title: string; author: string; publisher: string }[]
}
export interface Allegiance { name: string; base: string; short: string; count: number; territory: boolean }
export interface Polity { name: string; color: string; worlds: number }
export interface ArticleHead { id: string; kind: string; title: Required<Text>; summary: Required<Text>; links: { polity?: string; world?: string; sector?: string }; /** How many points are still to be checked. */ toCheck?: number }
export interface Article extends Omit<ArticleHead, "links" | "toCheck"> { links?: ArticleHead["links"]; body: Required<Text>; related?: string[]; sources: { title: string; publisher?: string; year?: number; locator?: string; url?: string }[]; pending?: Required<Text>[] }

export const SECTORS = sectorsData.sectors as SectorInfo[]
export const FETCHED = sectorsData.fetched
export const MILIEU = sectorsData.milieu
export const sectorByAbbr = new Map(SECTORS.map(s => [s.abbr, s]))
export const sectorAt = (x: number, y: number) => SECTORS.find(s => s.x === x && s.y === y)

const once = <T>(load: () => Promise<T>) => { let p: Promise<T> | null = null; return () => (p ??= load()) }
const routeChunks = import.meta.glob<RecordedRoute[]>('./generated/routes/*.json', { import: 'default' })
export const loadRoutes = (abbr: string) => routeChunks[`./generated/routes/${abbr}.json`]()

const chunks = import.meta.glob<SectorChunk>('./generated/sector/*.json', { import: 'default' })
const sectorCache = new Map<string, Promise<SectorChunk>>()
const sectorReady = new Map<string, SectorChunk>()
export function loadSector(abbr: string): Promise<SectorChunk> {
  let p = sectorCache.get(abbr)
  if (!p) {
    const load = chunks[`./generated/sector/${abbr}.json`]
    if (!load) return Promise.reject(new Error(`no sector ${abbr}`))
    p = load().then(chunk => { sectorReady.set(abbr, chunk); return chunk })
    sectorCache.set(abbr, p)
  }
  return p
}
/** A sector chunk already loaded, or undefined. */
export const loadedSector = (abbr: string) => sectorReady.get(abbr)

export const loadTerritory = once(async (): Promise<{ polities: RegionLayer; allegiances: RegionLayer }> => {
  const [{ decodeRegionLayers }, bytes] = await Promise.all([
    import('./lib/decode'),
    fetch(territoryUrl).then(r => { if (!r.ok) throw new Error(`territory: HTTP ${r.status}`); return r.arrayBuffer() }),
  ])
  const [polities, allegiances] = decodeRegionLayers(new Uint8Array(bytes))
  return { polities, allegiances }
})
export const loadAllegiances = once(() => import('./generated/allegiances.json').then(m => m.default as unknown as { allegiances: Record<string, Allegiance>; polities: Record<string, Polity> }))
export const loadCapitals = once(() => import('./generated/capitals.json').then(m => m.default as [number, number, string, string, string, number][]))
export const loadWorldNames = once(() => import('./generated/search.json').then(m => m.default as [string, string][]))
export const loadArticleIndex = once(() => import('./generated/articles.json').then(m => m.default as ArticleHead[]))
const articles = import.meta.glob<Article>('./generated/article/*.json', { import: 'default' })
export function loadArticle(id: string): Promise<Article | null> {
  const load = articles[`./generated/article/${id}.json`]
  return load ? load() : Promise.resolve(null)
}

/** A world by its id, `Spin-1910`. */
export async function loadWorld(id: string): Promise<{ sector: SectorInfo; row: WorldRow; chunk: SectorChunk } | null> {
  const [abbr, hex] = id.split('-')
  const sector = sectorByAbbr.get(abbr)
  if (!sector || !/^\d{4}$/.test(hex ?? '')) return null
  const chunk = await loadSector(abbr)
  const row = chunk.worlds.find(w => w[0] === hex)
  return row ? { sector, row, chunk } : null
}
