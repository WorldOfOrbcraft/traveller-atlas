/** Reads content/articles/*.json (written for this site, never copied text), checks them as an Orbcraft content
 *  pack (validateContentPack and auditContentPack with Orbcraft's model profile, which checks the citation locators)
 *  and writes the index and one body file per article. */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { auditContentPack, CONTENT_PACK_FORMAT, coreProfile, createRegistry, validateContentPack, type CitationLocator, type Claim, type ContentEntity, type ContentPack, type SourceRecord } from '@dajiaohuang/orbcraft/content'
import { modelProfile } from '@dajiaohuang/orbcraft/content/model'

/** `locator`: where in the source — a section of a book, or the title of a Traveller Map page (`url` publishers). */
export interface ArticleSource { title: string; publisher?: string; year?: number; authors?: string; locator?: string; url?: string }
export interface Article {
  id: string
  kind: 'polity' | 'species' | 'concept' | 'history' | 'world' | 'sector' | 'organisation'
  title: { en: string; zh: string }
  summary: { en: string; zh: string }
  body: { en: string; zh: string }
  links?: { polity?: string; world?: string; sector?: string }
  related?: string[]
  sources: ArticleSource[]
  /** Statements the writers could not confirm; shown as "to be checked". */
  pending?: { en: string; zh: string }[]
}

export function readArticles(dir = 'content/articles'): Article[] {
  return readdirSync(dir).filter(f => f.endsWith('.json')).sort().map(f => {
    const a = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as Article
    if (`${a.id}.json` !== f) throw new Error(`${f}: id ${a.id} does not match the file name`)
    for (const field of ['title', 'summary', 'body'] as const) if (!a[field]?.en || !a[field]?.zh) throw new Error(`${f}: ${field} needs en and zh`)
    if (!a.sources?.length) throw new Error(`${f}: no sources`)
    return a
  })
}

export function articlePack(articles: Article[]): ContentPack {
  const sources = new Map<string, SourceRecord>()
  const claims: Claim[] = []
  const entities: ContentEntity[] = articles.map(a => {
    const ref = `traveller:${a.kind}:${a.id}`
    const links = a.sources.map(s => {
      const id = 'src-' + s.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      sources.set(id, { id, title: s.title, publisher: s.publisher, year: s.year, authors: s.authors, url: s.url })
      return { sourceId: id, relation: 'supports' as const, ...(s.locator ? { locator: locatorOf(s) } : {}) }
    })
    claims.push({ id: `claim-${a.id}`, subject: ref, statement: a.summary, nature: 'editorial', confidence: a.pending?.length ? 'medium' : 'high', links })
    return { id: a.id, ref, type: a.kind, name: a.title, summary: a.summary, body: a.body, claims: [`claim-${a.id}`] } as ContentEntity
  })
  return {
    format: CONTENT_PACK_FORMAT, id: 'traveller-atlas', version: '0.1.0', producer: 'traveller', generatedAt: '2026-12-11T00:00:00Z',
    title: { en: 'Traveller Atlas articles', zh: '旅行者星图条目' }, sources: [...sources.values()], claims, entities,
  }
}

/** A web source's locator names a page of it; a publication's names a section. */
const locatorOf = (s: ArticleSource): CitationLocator => /^https?:/.test(s.publisher ?? '') || s.url ? { kind: 'page', title: s.locator } : { kind: 'book', section: s.locator }
/** The core vocabulary and the model profile (locators); open, since the article kinds are the site's own types. */
const registry = createRegistry([coreProfile, modelProfile], { open: true })

export function buildArticles(out: string): string {
  const articles = readArticles()
  const pack = articlePack(articles)
  const problems = validateContentPack(pack, { registry })
  if (problems.length) throw new Error(`content pack: ${problems.length} problems, first ${JSON.stringify(problems[0])}`)
  const audit = auditContentPack(pack, { registry })
  mkdirSync(`${out}/article`, { recursive: true })
  for (const a of articles) writeFileSync(`${out}/article/${a.id}.json`, JSON.stringify(a))
  writeFileSync(`${out}/articles.json`, JSON.stringify(articles.map(a => ({ id: a.id, kind: a.kind, title: a.title, summary: a.summary, links: a.links ?? {} }))))
  return `${articles.length} articles, ${pack.sources.length} sources, audit ${JSON.stringify(Object.fromEntries(Object.entries(audit).filter(([, v]) => typeof v === 'number')))}`
}
