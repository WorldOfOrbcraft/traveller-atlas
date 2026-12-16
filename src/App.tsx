import { LanguageToggle, Link, SiteShell } from '@dajiaohuang/orbcraft/react/shell'
import { Legend, MapCard, Swatch } from '@dajiaohuang/orbcraft/react/map-ui'
import { StateMessage } from '@dajiaohuang/orbcraft/react/ui'
import { lazy, useEffect, useMemo, useState } from 'react'
import MapCanvas, { worldView, type MapPick, type View } from './MapCanvas'
import { loadAllegiances, loadWorld, sectorByAbbr, type Allegiance, type Polity, type WorldRow } from './data'
import { pick, ui, type Lang } from './i18n'
import { allegianceName, polityName } from './names'
import { href, navigate, useLocation, type Route } from './router'
import Search from './Search'

const Pages = lazy(() => import('./Pages'))

export { Link as A } from '@dajiaohuang/orbcraft/react/shell'
const A = Link

export function useAllegiances() {
  const [data, setData] = useState<{ allegiances: Record<string, Allegiance>; polities: Record<string, Polity> } | null>(null)
  useEffect(() => { loadAllegiances().then(setData).catch(console.error) }, [])
  return data
}

export default function App() {
  const { lang, route } = useLocation()
  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
    const root = document.documentElement
    root.classList.toggle('map', route.page === 'map')
    if (route.page === 'map') root.dataset.ocTheme = 'dark'
    else delete root.dataset.ocTheme
    if (!/^\/(zh|en)(\/|$)/.test(location.pathname)) navigate(href(lang, route), { replace: true })
  }, [lang, route])
  const nav: [Route, string][] = [[{ page: 'map' }, ui('map', lang)], [{ page: 'articles' }, ui('articles', lang)], [{ page: 'about' }, ui('about', lang)]]
  return (
    <SiteShell className={`app page-${route.page}`} layout="wide" brand={ui('title', lang)}
      home={href(lang, { page: 'map' })} search={<Search lang={lang} />}
      nav={nav.map(([entry, label]) => ({ to: href(lang, entry), label, match: () => route.page === entry.page }))}
      language={<LanguageToggle languages={[{ id: 'zh', label: '中文' }, { id: 'en', label: 'English' }]}
        value={lang} onChange={next => navigate(href(next, route))} />}
      labels={{ skip: lang === 'zh' ? '跳至正文' : 'Skip to content', navigation: lang === 'zh' ? '主导航' : 'Main' }}
      fallback={<StateMessage kind="loading" language={lang}>{ui('loading', lang)}</StateMessage>}
      notice={<><p>{ui('disclaimer', lang)}</p><p>{ui('dataNote', lang)} <A to={href(lang, { page: 'about' })}>{ui('about', lang)}</A></p></>}>
      {route.page === 'map' ? <MapPage lang={lang} at={route.at} /> : <Pages lang={lang} route={route} />}
    </SiteShell>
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
      <aside className="panel" aria-live="polite">
        <MapCard static onClose={panelOpen ? () => { setPicked(null); if (at) navigate(href(lang, { page: 'map' }), { replace: true }) } : undefined}
          closeLabel={lang === 'zh' ? '关闭' : 'Close'}>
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
            {base && meta.polities[base] && <p><Swatch item={{ color: meta.polities[base].color }} />
              <A to={href(lang, { page: 'polity', base })}>{names[base]}</A></p>}
            {code && meta.allegiances[code] && <p className="small">{ui('allegiance', lang)}: {allegianceName(meta.allegiances[code].name, lang)} <code>{code}</code></p>}
          </section>
        )}
        {picked?.sector && <p className="small"><A to={href(lang, { page: 'sector', abbr: picked.sector })}>{lang === 'zh' ? '星区：' : 'Sector: '}{sectorByAbbr.get(picked.sector)?.name}</A></p>}

        {panelOpen && <Legend label={lang === 'zh' ? '航线图例' : 'Route legend'} items={[
          { kind: 'line', color: '#4fb3a2', label: lang === 'zh' ? '航线' : 'Route' },
          { kind: 'line', color: '#9bdac5', dash: '4 3', label: 'Trade' },
          { kind: 'line', color: '#cfb3ff', dash: '9 4', label: 'J-5' },
        ]} />}
        <p className="small muted">{ui('territoryNote', lang)}</p>
        </MapCard>
      </aside>
    </div>
  )
}

export function goToWorld(lang: Lang, id: string) { navigate(href(lang, { page: 'map', at: id })) }
export { pick }
