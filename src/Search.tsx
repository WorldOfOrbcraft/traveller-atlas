/** The search box: worlds, sectors, subsectors, polities and articles, with Orbcraft's createScanSearch. The world
 *  names (17,000) load when the box is first focused. */
import { useEffect, useRef, useState } from 'react'
import type { ScanSearch } from '@dajiaohuang/orbcraft/content'
import { loadAllegiances, loadArticleIndex, loadWorldNames, SECTORS } from './data'
import { ui, type Lang } from './i18n'
import { polityName } from './names'
import { href, navigate, type Route } from './router'

interface Doc { ref: string; kind: string; label: string; detail: string; route: Route }

let built: Promise<{ index: ScanSearch; docs: Doc[] }> | null = null
function build(lang: Lang) {
  return (built ??= (async () => {
    const [{ createScanSearch }, names, articles, meta] = await Promise.all([import('./lib/scan'), loadWorldNames(), loadArticleIndex(), loadAllegiances()])
    const docs: Doc[] = []
    for (const a of articles) docs.push({ ref: `article:${a.id}`, kind: 'article', label: a.title.en, detail: a.title.zh, route: { page: 'article', id: a.id } })
    for (const [base, p] of Object.entries(meta.polities)) docs.push({ ref: `polity:${base}`, kind: 'polity', label: p.name, detail: polityName(base, p.name, 'zh'), route: { page: 'polity', base } })
    for (const s of SECTORS) {
      docs.push({ ref: `sector:${s.abbr}`, kind: 'sector', label: s.name, detail: s.abbr, route: { page: 'sector', abbr: s.abbr } })
      s.subsectors.forEach((name, i) => name && docs.push({ ref: `sub:${s.abbr}-${i}`, kind: 'subsector', label: name, detail: s.name, route: { page: 'sector', abbr: s.abbr } }))
    }
    const sectorName = new Map(SECTORS.map(s => [s.abbr, s.name]))
    for (const [name, id] of names) docs.push({ ref: `world:${id}`, kind: 'world', label: name, detail: `${sectorName.get(id.split('-')[0])} ${id.split('-')[1]}`, route: { page: 'map', at: id } })
    const index = createScanSearch(docs.map(d => ({ ref: d.ref, kind: d.kind, fields: { name: d.label, alt: d.detail } })), { })
    void lang
    return { index, docs }
  })())
}

const KIND: Record<string, [string, string]> = { article: ['Article', '条目'], polity: ['Polity', '政体'], sector: ['Sector', '星区'], subsector: ['Subsector', '星分区'], world: ['World', '世界'] }
const RANK: Record<string, number> = { article: 0, polity: 1, sector: 2, world: 3, subsector: 4 }

export default function Search({ lang }: { lang: Lang }) {
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<Doc[] | null>(null)
  const [active, setActive] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let live = true
    const q = query.trim()
    if (!q) { setHits(null); return }
    build(lang).then(({ index, docs }) => {
      if (!live) return
      const found = index.search(q, { limit: 60 }).map(h => docs[h.index])
      found.sort((a, b) => Number(b.label.toLowerCase() === q.toLowerCase()) - Number(a.label.toLowerCase() === q.toLowerCase()) || RANK[a.kind] - RANK[b.kind])
      setHits(found.slice(0, 12)); setActive(0)
    })
    return () => { live = false }
  }, [query, lang])
  useEffect(() => {
    const close = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setHits(null) }
    addEventListener('pointerdown', close)
    return () => removeEventListener('pointerdown', close)
  }, [])
  const go = (d: Doc) => { setQuery(''); setHits(null); navigate(href(lang, d.route)) }
  return (
    <div className="search" ref={box} role="search">
      <input type="search" value={query} placeholder={ui('search', lang)} aria-label={ui('search', lang)}
        onFocus={() => void build(lang)} onChange={e => setQuery(e.target.value)}
        onKeyDown={e => {
          if (!hits?.length) return
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(hits.length - 1, a + 1)) }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(0, a - 1)) }
          if (e.key === 'Enter') go(hits[active])
          if (e.key === 'Escape') setHits(null)
        }} />
      {hits && (
        <ul className="hits">
          {hits.length === 0 && <li className="muted">{ui('noResults', lang)}</li>}
          {hits.map((d, i) => (
            <li key={d.ref} className={i === active ? 'on' : ''} onPointerDown={e => { e.preventDefault(); go(d) }}>
              <span className="kind">{KIND[d.kind][lang === 'zh' ? 1 : 0]}</span> {lang === 'zh' && d.kind === 'article' ? d.detail : d.label}
              <span className="muted"> {lang === 'zh' && d.kind === 'article' ? d.label : d.kind === 'polity' && lang === 'zh' ? d.detail : d.kind === 'polity' ? '' : d.detail}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
