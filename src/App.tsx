import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import MapCanvas, { worldView, type MapPick, type View } from './MapCanvas'
import { loadAllegiances, loadWorld, sectorByAbbr, type Allegiance, type Polity, type WorldRow } from './data'
import { pick, ui, type Lang } from './i18n'
import { allegianceName, polityName } from './names'
import { href, navigate, onLink, useLocation, type Route } from './router'
import Search from './Search'

const Pages = lazy(() => import('./Pages'))

export function A({ to, children, className }: { to: string; children: React.ReactNode; className?: string }) {
  return <a href={to} onClick={onLink} className={className}>{children}</a>
}

export function useAllegiances() {
  const [data, setData] = useState<{ allegiances: Record<string, Allegiance>; polities: Record<string, Polity> } | null>(null)
  useEffect(() => { loadAllegiances().then(setData).catch(console.error) }, [])
  return data
}

export default function App() {
  const { lang, route } = useLocation()
  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
    if (!/^\/(zh|en)(\/|$)/.test(location.pathname)) history.replaceState(null, '', href(lang, route))
  }, [lang, route])
  const other: Lang = lang === 'zh' ? 'en' : 'zh'
  const nav: [Route, string][] = [[{ page: 'map' }, ui('map', lang)], [{ page: 'articles' }, ui('articles', lang)], [{ page: 'about' }, ui('about', lang)]]
  return (
    <div className={`app page-${route.page}`}>
      <header className="top">
        <A to={href(lang, { page: 'map' })} className="brand">{ui('title', lang)}</A>
        <nav>{nav.map(([r, label]) => <A key={r.page} to={href(lang, r)} className={route.page === r.page ? 'on' : ''}>{label}</A>)}</nav>
        <Search lang={lang} />
        <a className="lang" href={href(other, route)} onClick={onLink} hrefLang={other}>{ui('language', lang)}</a>
      </header>
      <main>
        {route.page === 'map' ? <MapPage lang={lang} at={route.at} /> : (
          <Suspense fallback={<p className="loading">{ui('loading', lang)}</p>}><Pages lang={lang} route={route} /></Suspense>
        )}
      </main>
      <footer className="notice">
        <p>{ui('disclaimer', lang)}</p>
        <p>{ui('dataNote', lang)} <A to={href(lang, { page: 'about' })}>{ui('about', lang)}</A></p>
      </footer>
    </div>
  )
}

function MapPage({ lang, at }: { lang: Lang; at?: string }) {
  const meta = useAllegiances()
  const [picked, setPicked] = useState<MapPick | null>(null)
  const [world, setWorld] = useState<{ row: WorldRow; sector: string } | null>(null)
  const target = useMemo<View | null>(() => (at ? worldView(at) : null), [at])
  const selected = picked?.world ?? (at && !picked ? at : null)
  useEffect(() => {
    let live = true
    if (!selected) { setWorld(null); return }
    loadWorld(selected).then(w => { if (live) setWorld(w ? { row: w.row, sector: w.sector.abbr } : null) })
    return () => { live = false }
  }, [selected])
  const names = useMemo(() => Object.fromEntries(Object.entries(meta?.polities ?? {}).map(([base, p]) => [base, polityName(base, p.name, lang)])), [meta, lang])
  const base = picked?.polity ? String(picked.polity.attributes?.base) : null
  const code = world?.row[7] ?? (picked?.allegiance ? String(picked.allegiance.attributes?.code) : null)
  const panelOpen = Boolean(world || picked)
  return (
    <div className="map-page">
      <MapCanvas lang={lang} view={target} selected={selected} polityNames={names}
        onPick={p => { setPicked(p); if (at) history.replaceState(null, '', href(lang, { page: 'map' })) }} />
      <aside className={`panel ${panelOpen ? 'open' : ''}`} aria-live="polite">
        {!panelOpen && <p className="hint">{ui('zoomHint', lang)}</p>}
        {world && (
          <section>
            <h2><A to={href(lang, { page: 'world', id: `${world.sector}-${world.row[0]}` })}>{world.row[1] || world.row[0]}</A></h2>
            <p className="uwp-line"><code>{world.row[2]}</code> · {sectorByAbbr.get(world.sector)?.name} {world.row[0]}</p>
            <p>{world.row[4]}</p>
            <p><A to={href(lang, { page: 'world', id: `${world.sector}-${world.row[0]}` })}>{lang === 'zh' ? '世界详情 →' : 'World details →'}</A></p>
          </section>
        )}
        {!world && picked && (
          <section>
            <h2>{sectorByAbbr.get(picked.sector ?? '')?.name} {picked.hex}</h2>
            <p>{lang === 'zh' ? '此六角格内没有主世界记录。' : 'No mainworld is listed in this hex.'}</p>
          </section>
        )}
        {(code || base) && meta && (
          <section className="polity-box">
            {base && meta.polities[base] && <p><span className="swatch" style={{ background: meta.polities[base].color }} />
              <A to={href(lang, { page: 'polity', base })}>{names[base]}</A></p>}
            {code && meta.allegiances[code] && <p className="small">{ui('allegiance', lang)}: {allegianceName(meta.allegiances[code].name, lang)} <code>{code}</code></p>}
          </section>
        )}
        {picked?.sector && <p className="small"><A to={href(lang, { page: 'sector', abbr: picked.sector })}>{lang === 'zh' ? '星区：' : 'Sector: '}{sectorByAbbr.get(picked.sector)?.name}</A></p>}
        {panelOpen && <button type="button" className="close" onClick={() => setPicked(null)} aria-label="Close">×</button>}
        <p className="small muted">{ui('territoryNote', lang)}</p>
      </aside>
    </div>
  )
}

export function goToWorld(lang: Lang, id: string) { navigate(href(lang, { page: 'map', at: id })) }
export { pick }
