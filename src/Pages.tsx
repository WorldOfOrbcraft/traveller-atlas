import { Swatch } from '@dajiaohuang/orbcraft/react/map-ui'
import { StateMessage } from '@dajiaohuang/orbcraft/react/ui'
import { Breadcrumbs } from '@dajiaohuang/orbcraft/react/shell'
/** Every page apart from the map: worlds, sectors, polities, articles and the about page. Loaded on demand. */
import { useEffect, useMemo, useState } from 'react'
import { LocatorCite, VerificationMark } from '@dajiaohuang/orbcraft/react/model'
import { sourceLocator } from './articleSource'
import { A, useAllegiances } from './App'
import { FETCHED, loadArticle, loadArticleIndex, loadRoutes, loadSector, loadWorld, MILIEU, sectorAt, sectorByAbbr, SECTORS, type Article, type ArticleHead, type SectorChunk, type SectorInfo, type WorldRow } from './data'
import { globalHex, hexDistance, localHex } from './hex'
import { pick, ui, type Lang } from './i18n'
import { allegianceName, polityName } from './names'
import { href, type Route } from './router'
import { routeEndpoints, type RecordedRoute } from './routes'
import { BASES, parseUwp, population, readPbg, readRemarks, TRADE, ZONES } from './uwp'

export default function Pages({ lang, route }: { lang: Lang; route: Route }) {
  useEffect(() => { document.title = ui('title', lang) }, [lang, route])
  switch (route.page) {
    case 'world': return <WorldPage lang={lang} id={route.id} />
    case 'sector': return <SectorPage lang={lang} abbr={route.abbr} />
    case 'polity': return <PolityPage lang={lang} base={route.base} />
    case 'articles': return <ArticlesPage lang={lang} />
    case 'article': return <ArticlePage lang={lang} id={route.id} />
    case 'about': return <AboutPage lang={lang} />
    default: return null
  }
}

function useArticles() {
  const [list, setList] = useState<ArticleHead[]>([])
  useEffect(() => { loadArticleIndex().then(setList).catch(console.error) }, [])
  return list
}
function RelatedArticles({ lang, match }: { lang: Lang; match: (a: ArticleHead) => boolean }) {
  const found = useArticles().filter(match)
  if (!found.length) return null
  return <section><h2>{ui('articles', lang)}</h2><ul>{found.map(a => <li key={a.id}><A to={href(lang, { page: 'article', id: a.id })}>{pick(a.title, lang)}</A> — {pick(a.summary, lang)}</li>)}</ul></section>
}
function Credits({ lang, sector }: { lang: Lang; sector: SectorInfo }) {
  return (
    <p className="small muted">
      {ui('source', lang)}: Traveller Map, {sector.source || 'Second Survey'}{sector.author ? ` (${sector.author})` : ''} · {MILIEU} · {lang === 'zh' ? '获取于' : 'fetched'} {FETCHED}.
      {sector.products.length > 0 && <> {lang === 'zh' ? '主要出版物：' : 'Published in: '}{sector.products.map(p => `${p.title} (${p.publisher}${p.author ? `, ${p.author}` : ''})`).join('; ')}.</>}
    </p>
  )
}

function WorldPage({ lang, id }: { lang: Lang; id: string }) {
  const [data, setData] = useState<{ sector: SectorInfo; row: WorldRow; chunk: SectorChunk } | null | undefined>(undefined)
  const [nearby, setNearby] = useState<{ id: string; name: string; uwp: string; d: number }[]>([])
  const [connections, setConnections] = useState<{ name: string; id?: string; type: string; allegiance: string; source: SectorInfo }[]>([])
  const meta = useAllegiances()
  useEffect(() => {
    let live = true
    setData(undefined); setNearby([]); setConnections([])
    loadWorld(id).then(async w => {
      if (!live) return
      setData(w)
      if (!w) return
      document.title = `${w.row[1] || id} · ${ui('title', lang)}`
      // Worlds within jump-2, in this sector and the eight around it.
      const here = globalHex(w.sector.x, w.sector.y, w.row[0])
      const around = [] as SectorInfo[]
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const s = sectorAt(w.sector.x + dx, w.sector.y + dy); if (s) around.push(s) }
      const chunks = await Promise.all(around.map(s => loadSector(s.abbr)))
      const out: { id: string; name: string; uwp: string; d: number }[] = []
      for (const c of chunks) for (const r of c.worlds) {
        const h = globalHex(c.x, c.y, r[0]), d = hexDistance(here, h)
        if (d > 0 && d <= 2) out.push({ id: `${c.abbr}-${r[0]}`, name: r[1] || r[0], uwp: r[2], d })
      }
      if (!live) return
      setNearby(out.sort((a, b) => a.d - b.d || a.name.localeCompare(b.name)))
      const links = new Map<string, (typeof connections)[number]>()
      for (const [ax, ay, bx, by, allegiance, type, source] of await loadRoutes(w.sector.abbr)) {
        const startsHere = ax === here.gx && ay === here.gy
        if (!startsHere && (bx !== here.gx || by !== here.gy)) continue
        const [gx, gy] = startsHere ? [bx, by] : [ax, ay]
        const endpoint = localHex(gx, gy)
        const sector = sectorAt(endpoint.sx, endpoint.sy)
        const world = sector && (await loadSector(sector.abbr)).worlds.find(row => row[0] === endpoint.hex)
        links.set([gx, gy, allegiance, type, source].join(','), {
          name: [world?.[1], sector?.name ?? `(${endpoint.sx}, ${endpoint.sy})`, endpoint.hex].filter(Boolean).join(' · '),
          id: sector && world ? `${sector.abbr}-${endpoint.hex}` : undefined,
          type, allegiance, source: sectorByAbbr.get(source)!,
        })
      }
      if (live) setConnections([...links.values()])
    }).catch(console.error)
    return () => { live = false }
  }, [id, lang])
  if (data === undefined) return <StateMessage kind="loading" language={lang}>{ui('loading', lang)}</StateMessage>
  if (!data) return <NotFound lang={lang} />
  const { sector, row } = data
  const [hex, name, uwp, bases, remarks, zone, pbg, code, stars, ix, ex, cx, nobility, w] = row
  const profile = parseUwp(uwp)
  const { trade, other } = readRemarks(remarks)
  const belts = readPbg(pbg)
  const pop = population(profile, pbg)
  const sub = localHex(globalHex(sector.x, sector.y, hex).gx, globalHex(sector.x, sector.y, hex).gy).subsector
  const subName = sector.subsectors[sub.charCodeAt(0) - 65]
  const all = meta?.allegiances[code]
  const digits = profile ? ([['starport', profile.starport], ['size', profile.size], ['atmosphere', profile.atmosphere], ['hydrographics', profile.hydrographics],
    ['population', profile.population], ['government', profile.government], ['law', profile.law], ['tech', profile.tech]] as const) : []
  return (
    <article className="page">
      <Breadcrumbs className="crumbs" separator="/" label={lang === 'zh' ? '路径' : 'Breadcrumb'} items={[{ label: sector.name, href: href(lang, { page: 'sector', abbr: sector.abbr }) }, { label: subName || sub }, { label: hex }]} />
      <h1>{name || hex} <code className="uwp">{uwp}</code></h1>
      <p><A to={href(lang, { page: 'map', at: id })}>{ui('openMap', lang)} →</A></p>
      <section>
        <h2>{ui('uwp', lang)}</h2>
        {profile ? <table className="uwp-table"><tbody>{digits.map(([key, d]) => <tr key={key}><th>{ui(key, lang)}</th><td><code>{d.code}</code></td><td>{pick(d.label, lang)}</td></tr>)}</tbody></table>
          : <p>{lang === 'zh' ? '无法解读此 UWP。' : 'This UWP could not be read.'}</p>}
      </section>
      <section className="facts">
        {trade.length > 0 && <p><b>{ui('trade', lang)}:</b> {trade.map(t => <span key={t} className="tag" title={t}>{pick(TRADE[t], lang)} <code>{t}</code></span>)}</p>}
        {other.length > 0 && <p><b>{ui('remarks', lang)}:</b> <code>{other.join(' ')}</code></p>}
        {bases && <p><b>{ui('bases', lang)}:</b> {bases.split('').map(b => <span key={b} className="tag">{pick(BASES[b], lang) || b} <code>{b}</code></span>)}</p>}
        {zone && ZONES[zone] && <p><b>{ui('zone', lang)}:</b> <span className={`zone zone-${zone}`}>{pick(ZONES[zone], lang)}</span></p>}
        <p><b>{ui('allegiance', lang)}:</b> {all ? <>{allegianceName(all.name, lang)} <code>{code}</code> · <A to={href(lang, { page: 'polity', base: all.base })}>{polityName(all.base, meta!.polities[all.base]?.name ?? all.name, lang)}</A></> : <code>{code}</code>}</p>
        {stars && <p><b>{ui('stars', lang)}:</b> <code>{stars}</code></p>}
        {belts && <p><b>{ui('pbg', lang)}:</b> {lang === 'zh' ? `${belts.belts} 个小行星带，${belts.giants} 颗气态巨行星；星系内共 ${w || '?'} 个世界` : `${belts.belts} belts, ${belts.giants} gas giants; ${w || '?'} worlds in the system`}</p>}
        {pop !== null && <p><b>{ui('estimate', lang)}:</b> {lang === 'zh' ? `约 ${pop.toLocaleString('zh-CN')} 人` : `about ${pop.toLocaleString('en')} people`}</p>}
        <p className="small muted">{`{Ix} ${ix || '—'} · (Ex) ${ex || '—'} · [Cx] ${cx || '—'}${nobility ? ` · ${lang === 'zh' ? '贵族' : 'Nobility'} ${nobility}` : ''}`}</p>
      </section>
      <section>
        <h2>{ui('nearby', lang)}</h2>
        {nearby.length ? <ul className="cols">{nearby.map(n => <li key={n.id}><A to={href(lang, { page: 'world', id: n.id })}>{n.name}</A> <code>{n.uwp}</code> <span className="muted">{n.d} {ui('parsecs', lang)}</span></li>)}</ul>
          : <p className="muted">{lang === 'zh' ? '跃迁 2 以内没有其他世界。' : 'No other world within jump-2.'}</p>}
      </section>
      {connections.length > 0 && <section>
        <h2>{lang === 'zh' ? '已记录航线' : 'Recorded routes'}</h2>
        <ul>{connections.map((route, i) => <li key={i}>
          {route.id ? <A to={href(lang, { page: 'world', id: route.id })}>{route.name}</A> : route.name}
          {route.type && <> · <code>{route.type}</code></>}
          {route.allegiance && <> · <code>{route.allegiance}</code></>}
          <span className="muted"> · <A to={href(lang, { page: 'sector', abbr: route.source.abbr })}>{route.source.name}</A></span>
        </li>)}</ul>
      </section>}
      <RelatedArticles lang={lang} match={a => a.links.world === id} />
      <Credits lang={lang} sector={sector} />
    </article>
  )
}

function SectorPage({ lang, abbr }: { lang: Lang; abbr: string }) {
  const sector = sectorByAbbr.get(abbr)
  const [chunk, setChunk] = useState<SectorChunk | null>(null)
  const [sub, setSub] = useState<number | null>(null)
  useEffect(() => { if (sector) { document.title = `${sector.name} · ${ui('title', lang)}`; loadSector(abbr).then(setChunk) } }, [abbr, lang])
  const bySub = useMemo(() => {
    const out: WorldRow[][] = Array.from({ length: 16 }, () => [])
    for (const w of chunk?.worlds ?? []) {
      const c = Number(w[0].slice(0, 2)), r = Number(w[0].slice(2))
      out[Math.floor((c - 1) / 8) + 4 * Math.floor((r - 1) / 10)].push(w)
    }
    return out
  }, [chunk])
  if (!sector) return <NotFound lang={lang} />
  const shown = sub === null ? chunk?.worlds ?? [] : bySub[sub]
  const neighbours = [[0, -1, lang === 'zh' ? '核心方向' : 'Coreward'], [0, 1, lang === 'zh' ? '边缘方向' : 'Rimward'], [-1, 0, lang === 'zh' ? '旋臂方向' : 'Spinward'], [1, 0, lang === 'zh' ? '拖尾方向' : 'Trailing']] as const
  return (
    <article className="page">
      <h1>{sector.name} <span className="muted">{sector.abbr}</span></h1>
      <p>{lang === 'zh' ? `星区坐标 (${sector.x}, ${sector.y})，${sector.worlds} 个世界，${sector.routes} 条航线。` : `Sector (${sector.x}, ${sector.y}), ${sector.worlds} worlds, ${sector.routes} routes.`}{' '}
        <A to={href(lang, { page: 'map', at: `${abbr}-1620` })}>{ui('openMap', lang)} →</A></p>
      <p className="small">{neighbours.map(([dx, dy, label]) => { const n = sectorAt(sector.x + dx, sector.y + dy); return n ? <span key={label}>{label}: <A to={href(lang, { page: 'sector', abbr: n.abbr })}>{n.name}</A>　</span> : null })}</p>
      <section>
        <h2>{ui('subsectors', lang)}</h2>
        <div className="subgrid">
          {sector.subsectors.map((name, i) => (
            <button type="button" key={i} className={sub === i ? 'on' : ''} onClick={() => setSub(sub === i ? null : i)}>
              <b>{String.fromCharCode(65 + i)}</b> {name}<br /><span className="muted">{bySub[i].length} {ui('worlds', lang)}</span>
            </button>
          ))}
        </div>
      </section>
      <section>
        <h2>{sub === null ? (lang === 'zh' ? '全部世界' : 'All worlds') : `${String.fromCharCode(65 + sub)} · ${sector.subsectors[sub]}`} ({shown.length})</h2>
        {!chunk ? <StateMessage kind="loading" language={lang}>{ui('loading', lang)}</StateMessage> : (
          <div className="table-wrap"><table className="worlds">
            <thead><tr><th>Hex</th><th>{lang === 'zh' ? '名称' : 'Name'}</th><th>UWP</th><th>{ui('bases', lang)}</th><th>{ui('remarks', lang)}</th><th>{lang === 'zh' ? '区' : 'Zone'}</th><th>{ui('allegiance', lang)}</th></tr></thead>
            <tbody>{shown.map(w => <tr key={w[0]}><td>{w[0]}</td><td><A to={href(lang, { page: 'world', id: `${abbr}-${w[0]}` })}>{w[1] || '—'}</A></td><td><code>{w[2]}</code></td><td>{w[3]}</td><td className="small">{w[4]}</td><td>{w[5]}</td><td><code>{w[7]}</code></td></tr>)}</tbody>
          </table></div>
        )}
      </section>
      <SectorRoutes key={abbr} lang={lang} sector={sector} />
      <RelatedArticles lang={lang} match={a => a.links.sector === abbr} />
      <Credits lang={lang} sector={sector} />
    </article>
  )
}

function SectorRoutes({ lang, sector }: { lang: Lang; sector: SectorInfo }) {
  const [routes, setRoutes] = useState<RecordedRoute[]>([])
  useEffect(() => {
    let live = true
    loadRoutes(sector.abbr).then(rows => { if (live) setRoutes(rows) }).catch(console.error)
    return () => { live = false }
  }, [sector.abbr])
  const crossSector = routes.map(route => ({ route, endpoints: routeEndpoints(route) }))
    .filter(({ endpoints: [a, b] }) => a.sx !== b.sx || a.sy !== b.sy)
  if (!crossSector.length) return null
  const zh = lang === 'zh'
  return <section>
    <h2>{zh ? '跨星区航线' : 'Cross-sector routes'} ({crossSector.length})</h2>
    <p>{zh
      ? '点选端点可在地图上查看对应六角格。距离以六角格间距计，来源指记录该航段的星区元数据。'
      : 'Open either endpoint to find its hex on the map. Distances are measured on the hex grid. The source identifies the sector metadata that records the segment.'}</p>
    <div className="table-wrap"><table className="worlds">
      <thead><tr><th>{zh ? '起点' : 'Start'}</th><th>{zh ? '终点' : 'End'}</th><th>{ui('parsecs', lang)}</th><th>{zh ? '类型 / 效忠' : 'Type / allegiance'}</th><th>{ui('source', lang)}</th></tr></thead>
      <tbody>{crossSector.map(({ route: [ax, ay, bx, by, allegiance, type, source], endpoints }, i) => <tr key={i}>
        {endpoints.map(({ sx, sy, hex }, j) => {
          const target = sectorAt(sx, sy)
          return <td key={j}>{target
            ? <A to={href(lang, { page: 'map', at: `${target.abbr}-${hex}` })}>{target.name} {hex}</A>
            : `(${sx}, ${sy}) ${hex}`}</td>
        })}
        <td>{hexDistance({ gx: ax, gy: ay }, { gx: bx, gy: by })}</td>
        <td><code>{[type, allegiance].filter(Boolean).join(' / ') || '—'}</code></td>
        <td><A to={href(lang, { page: 'sector', abbr: source })}>{source}</A></td>
      </tr>)}</tbody>
    </table></div>
  </section>
}

function PolityPage({ lang, base }: { lang: Lang; base: string }) {
  const meta = useAllegiances()
  if (!meta) return <StateMessage kind="loading" language={lang}>{ui('loading', lang)}</StateMessage>
  const polity = meta.polities[base]
  const members = Object.entries(meta.allegiances).filter(([, a]) => a.base === base).sort((a, b) => b[1].count - a[1].count)
  if (!polity && !members.length) return <NotFound lang={lang} />
  const name = polityName(base, polity?.name ?? members[0][1].name, lang)
  return (
    <article className="page">
      <h1>{polity && <Swatch item={{ color: polity.color }} />} {name}</h1>
      {polity && <p>{lang === 'zh' ? `本图覆盖范围内共 ${polity.worlds} 个成员世界。` : `${polity.worlds} member worlds within the area this atlas covers.`}</p>}
      <section>
        <h2>{ui('members', lang)}</h2>
        <ul>{members.map(([code, a]) => <li key={code}><code>{code}</code> {allegianceName(a.name, lang)} — {a.count} {ui('worlds', lang)}</li>)}</ul>
      </section>
      <RelatedArticles lang={lang} match={a => a.links.polity === base} />
      <p className="small muted">{ui('territoryNote', lang)}</p>
    </article>
  )
}

const KINDS: [string, string, string][] = [['polity', 'Polities', '政体'], ['species', 'Sophonts', '智慧种族'], ['history', 'History', '历史'], ['organisation', 'Institutions', '机构'], ['concept', 'Concepts', '概念'], ['sector', 'Sectors', '星区'], ['world', 'Worlds', '世界']]
/** The site's word for an open point (Orbcraft's VerificationMark, `unverified`). */
const TO_CHECK = { unverified: { en: 'To be checked', zh: '待核' } }
const toCheck = (n: number) => ({ unverified: { en: `${n} to be checked`, zh: `${n} 处待核` } })
function ArticlesPage({ lang }: { lang: Lang }) {
  const all = useArticles()
  // Editors' filter: only the articles with points still to be checked.
  const [open, setOpen] = useState(false)
  const pending = all.filter(a => a.toCheck).length
  const list = open ? all.filter(a => a.toCheck) : all
  return (
    <article className="page">
      <h1>{ui('articles', lang)}</h1>
      <p className="small muted">{lang === 'zh' ? '条目由本站以自己的话写成，概述官方设定，并注明出处；不确定之处标为「待核」。' : 'Articles are written in this site’s own words, summarise the published setting and cite their sources; uncertain points are marked "to be checked".'}</p>
      {pending > 0 && <label className="filter small"><input type="checkbox" checked={open} onChange={e => setOpen(e.target.checked)} /> {lang === 'zh' ? `只看有待核之处的条目（${pending}）` : `Only articles with points to check (${pending})`}</label>}
      {KINDS.map(([kind, en, zh]) => {
        const items = list.filter(a => a.kind === kind)
        return items.length ? <section key={kind}><h2>{lang === 'zh' ? zh : en}</h2><ul className="article-list">{items.map(a => <li key={a.id}><A to={href(lang, { page: 'article', id: a.id })}>{pick(a.title, lang)}</A>{a.toCheck ? <> <VerificationMark verification="unverified" language={lang} labels={toCheck(a.toCheck)} className="to-check" /></> : null}<span className="muted"> — {pick(a.summary, lang)}</span></li>)}</ul></section> : null
      })}
    </article>
  )
}

function ArticlePage({ lang, id }: { lang: Lang; id: string }) {
  const [article, setArticle] = useState<Article | null | undefined>(undefined)
  const list = useArticles()
  useEffect(() => { setArticle(undefined); loadArticle(id).then(a => { setArticle(a); if (a) document.title = `${pick(a.title, lang)} · ${ui('title', lang)}` }) }, [id, lang])
  if (article === undefined) return <StateMessage kind="loading" language={lang}>{ui('loading', lang)}</StateMessage>
  if (!article) return <NotFound lang={lang} />
  const other = lang === 'zh' ? 'en' : 'zh'
  return (
    <article className="page article">
      <Breadcrumbs className="crumbs" label={lang === 'zh' ? '路径' : 'Breadcrumb'} items={[{ label: ui('articles', lang), href: href(lang, { page: 'articles' }) }]} />
      <h1>{pick(article.title, lang)} <span className="muted small">{article.title[other]}</span></h1>
      <p className="lead">{pick(article.summary, lang)}</p>
      {pick(article.body, lang).split(/\n\n+/).map((p, i) => <p key={i}>{p}</p>)}
      {article.links?.world && <p><A to={href(lang, { page: 'world', id: article.links?.world })}>{lang === 'zh' ? '世界资料 →' : 'World data →'}</A> · <A to={href(lang, { page: 'map', at: article.links?.world })}>{ui('openMap', lang)} →</A></p>}
      {article.links?.sector && <p><A to={href(lang, { page: 'sector', abbr: article.links?.sector })}>{lang === 'zh' ? '星区资料 →' : 'Sector data →'}</A></p>}
      {article.links?.polity && <p><A to={href(lang, { page: 'polity', base: article.links?.polity })}>{lang === 'zh' ? '政体资料 →' : 'Polity data →'}</A></p>}
      {article.pending?.length ? <section className="pending"><h2>{ui('pending', lang)}</h2><ul>{article.pending.map((p, i) => <li key={i}><VerificationMark verification="unverified" language={lang} labels={TO_CHECK} compact className="to-check" /> {pick(p, lang)}</li>)}</ul></section> : null}
      {article.related?.length ? <section><h2>{ui('related', lang)}</h2><p>{article.related.map(r => { const a = list.find(x => x.id === r); return a ? <span key={r}><A to={href(lang, { page: 'article', id: r })}>{pick(a.title, lang)}</A>　</span> : null })}</p></section> : null}
      <section className="sources"><h2>{ui('sourcesHeading', lang)}</h2><ul>{article.sources.map((s, i) => <li key={i}><i>{s.title}</i>{s.publisher ? `, ${s.publisher}` : ''}{s.year ? `, ${s.year}` : ''}{s.locator ? <> — <LocatorCite locator={sourceLocator(s)} language={lang} /></> : null}{s.url ? <> · <a href={s.url} rel="noopener">{s.url}</a></> : null}</li>)}</ul></section>
      <p className="small muted">{lang === 'zh' ? '本条目为本站编写的设定概述（编辑内容），不是官方文本。' : 'This article is an editorial summary of the published setting written for this site, not official text.'}</p>
    </article>
  )
}

function AboutPage({ lang }: { lang: Lang }) {
  const zh = lang === 'zh'
  return (
    <article className="page about">
      <h1>{ui('about', lang)}</h1>
      <p>{ui('tagline', lang)}。</p>
      <section>
        <h2>{zh ? '版权与许可' : 'Copyright and permission'}</h2>
        <p>{zh ? '本站依照 Mongoose Publishing 的 Traveller Fair Use Policy（2024 年 9 月 3 日版）运营：非商业、免费，不出售任何内容，不托管官方图片、标志或字体，条目以本站自己的话写成，不转载规则或整段原文。' : 'This site follows Mongoose Publishing’s Traveller Fair Use Policy (version of 3 September 2024): it is free and non-commercial, sells nothing, hosts no official art, logos or fonts, and its articles are written in its own words without reproducing rules or passages of the books.'}</p>
        <blockquote lang="en">The Traveller game in all forms is owned by Mongoose Publishing. Copyright 1977 - 2024 Mongoose Publishing. Traveller is a registered trademark of Mongoose Publishing. Mongoose Publishing permits web sites and fanzines for this game, provided it contains this notice, that Mongoose Publishing is notified, and subject to a withdrawal of permission on 90 days notice. The contents of this site are for personal, non-commercial use only. Any use of Mongoose Publishing's copyrighted material or trademarks anywhere on this web site and its files should not be viewed as a challenge to those copyrights or trademarks. In addition, any program/articles/file on this site cannot be republished or distributed without the consent of the author who contributed it.</blockquote>
      </section>
      <section>
        <h2>{zh ? '数据从哪里来' : 'Where the data comes from'}</h2>
        <p>{zh ? `星区、世界、UWP、效忠代码和航线取自 Traveller Map（travellermap.com）的第二次巡查数据（${MILIEU}），在构建时获取（${FETCHED}），网站运行时不调用其 API。数据的著作权属于各星区的作者与出版方，见下表。` : `Sectors, worlds, UWPs, allegiance codes and routes come from Traveller Map’s Second Survey data (travellermap.com, ${MILIEU}), fetched at build time (${FETCHED}); the site does not call its API while you browse. The data belongs to each sector’s authors and publishers, listed below.`}</p>
        <h3>{zh ? '三类内容分开标注' : 'Three kinds of content, kept apart'}</h3>
        <ul>
          <li><b>{zh ? '设定数据' : 'Setting data'}</b>{zh ? '：世界表、UWP、航线，原样取自 Traveller Map，未作修改。' : ': world lists, UWPs and routes, as Traveller Map gives them, unchanged.'}</li>
          <li><b>{zh ? '编辑内容' : 'Editorial'}</b>{zh ? '：条目和 UWP 解读，由本站编写并注明出处。' : ': the articles and the UWP readings, written for this site with their sources.'}</li>
          <li><b>{zh ? '示意' : 'Illustrative'}</b>{zh ? '：地图上的疆域色块由本站从效忠代码推算，不是官方边界；颜色为本站自选。' : ': the territories on the map, derived by this site from allegiance codes, are not official borders; the colours are this site’s own.'}</li>
        </ul>
      </section>
      <section>
        <h2>{ui('credits', lang)}</h2>
        <div className="table-wrap"><table className="worlds"><thead><tr><th>{zh ? '星区' : 'Sector'}</th><th>{zh ? '数据' : 'Data'}</th><th>{zh ? '出版物' : 'Publications'}</th></tr></thead>
          <tbody>{SECTORS.map(s => <tr key={s.abbr}><td><A to={href(lang, { page: 'sector', abbr: s.abbr })}>{s.name}</A></td><td className="small">{s.source}{s.author ? `; ${s.author}` : ''}</td><td className="small">{s.products.map(p => `${p.title} (${p.publisher}${p.author ? `, ${p.author}` : ''})`).join('; ')}</td></tr>)}</tbody></table></div>
      </section>
      <section>
        <h2>{zh ? '技术' : 'Built with'}</h2>
        <p>{zh ? '地图用 Orbcraft 绘制（平面坐标系、分区溶解、区域编码、搜索）。' : 'The map is drawn with Orbcraft (plane frames, region dissolving, region encoding, search).'}</p>
      </section>
    </article>
  )
}

function NotFound({ lang }: { lang: Lang }) {
  return <article className="page"><h1>{lang === 'zh' ? '找不到此页' : 'Not found'}</h1><p><A to={href(lang, { page: 'map' })}>{ui('map', lang)}</A></p></article>
}
