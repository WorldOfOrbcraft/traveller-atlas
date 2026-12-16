import { ZoomControls } from '@dajiaohuang/orbcraft/react/map-ui'
import { mergeTheme, themeFor } from '@dajiaohuang/orbcraft/themes'
import { createDrawMarker } from '@dajiaohuang/orbcraft/view'
/** The map of charted space: territories (Orbcraft region layers drawn with drawPlaneRegions), the sector and
 *  subsector grid, routes and worlds, on a plane frame in parsecs. Sector chunks load as the view reaches them. */
import { useEffect, useRef } from 'react'
import type { GeoProjection } from 'd3-geo'
import { addAreaLabels, createMapLabels, drawMapLabel, MAP_LABEL_HEIGHT, MAP_LABEL_LAYOUT, mapLabelCandidates } from '@dajiaohuang/orbcraft/labels'
import { drawPlaneRegions } from '@dajiaohuang/orbcraft/overlays'
import { createPointCloud, fillCloudClasses } from '@dajiaohuang/orbcraft/overlays/cloud'
import { defaultGestures, mountCameraView, planeCameras, tapPick } from '@dajiaohuang/orbcraft/view/interact'
import { regionArea, regionAt, type Region, type RegionLayer } from '@dajiaohuang/orbcraft/content'
import { hexAt, hexPoint, latticeRing, localHex, SECTOR_H, SECTOR_W, UX, UY } from './hex'
import { loadCapitals, loadedSector, loadRoutes, loadSector, loadTerritory, sectorAt, SECTORS, sectorByAbbr, type SectorChunk } from './data'
import type { RecordedRoute } from './routes'
import type { Lang } from './i18n'

export interface View { x: number; y: number; k: number }
export interface MapPick { world?: string; polity?: Region; allegiance?: Region; hex: string; sector?: string }

const box = SECTORS.reduce((b, s) => ({ x0: Math.min(b.x0, s.x), x1: Math.max(b.x1, s.x), y0: Math.min(b.y0, s.y), y1: Math.max(b.y1, s.y) }), { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity })
/** Sector boundaries on the plane, between the hex rows and columns of neighbouring sectors. */
const colX = (gx: number) => (gx + 0.5) * 3 * UX
const rowY = (gy: number) => -(gy + 0.75)
/** Plane extent of the covered sectors, [west, south, east, north] in parsecs. */
export const EXTENT: [number, number, number, number] = [colX(box.x0 * SECTOR_W), rowY((box.y1 + 1) * SECTOR_H), colX((box.x1 + 1) * SECTOR_W), rowY(box.y0 * SECTOR_H)]
export function fitView(width: number, height: number): View {
  const [w, s, e, n] = EXTENT
  return { x: (w + e) / 2, y: (s + n) / 2, k: Math.min(width / (e - w), height / (n - s)) * 0.98 }
}
export const worldView = (id: string, k = 42): View | null => {
  const [abbr, hex] = id.split('-')
  const sector = SECTORS.find(s => s.abbr === abbr)
  if (!sector || !hex) return null
  const [x, y] = hexPoint({ gx: sector.x * SECTOR_W + Number(hex.slice(0, 2)), gy: sector.y * SECTOR_H + Number(hex.slice(2)) })
  return { x, y, k }
}

const chart = mergeTheme(themeFor('starChart', 'dark'), {
  background: '#080b10',
  region: { stroke: { stroke: '#0b0f14' }, group: { stroke: '#d8c9a4aa', width: 1.4 } },
  graticule: { stroke: '#7f93a866' },
  point: { fill: '#e9e2d0', selected: '#ffd36b' },
  label: { place: { fill: '#d6dde6', halo: '#05070acc', haloWidth: 3 } },
})
const ZONE = { A: '#e0a526', R: '#d9483b' } as Record<string, string>

/** The camera of Orbcraft's plane frames: x and y in parsecs, k = 2^zoom pixels per parsec (unitWidth 256). The camera
 *  clips at the viewport's edge, where d3 would stroke the cut as a border, so it clips 8 px outside it (clipMargin). */
const FRAME = { extent: EXTENT, unitWidth: 256 }
const CAMERAS = planeCameras(FRAME, { clipMargin: 8 })
/** A world of a loaded sector, as the point cloud holds it. */
interface WorldDot { id: string; x: number; y: number; name: string; uwp: string; zone: string; capital: boolean; water: boolean }
const LIMITS = { min: Math.log2(1.2), max: Math.log2(240) }
const cameraOf = (v: View) => ({ longitude: v.x, latitude: v.y, zoom: Math.log2(v.k) })
type Controller = ReturnType<typeof mountCameraView>['controller']

export default function MapCanvas({ lang, view: initial, selected, onPick, polityNames }: {
  lang: Lang
  view: View | null
  selected: string | null
  onPick: (pick: MapPick | null) => void
  polityNames: Record<string, string>
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const state = useRef({
    view: null as View | null, width: 0, height: 0, controller: null as Controller | null,
    territory: null as { polities: RegionLayer; allegiances: RegionLayer } | null,
    capitals: null as [number, number, string, string, string, number][] | null,
    bySize: null as (readonly [Region, number])[] | null,
    projection: null as GeoProjection | null,
    // The worlds of the loaded sectors in view (rebuilt when that set changes) and their dots on screen.
    dots: { key: '', items: [] as WorldDot[] }, cloud: createPointCloud<WorldDot>(),
    selected, selectedRoutes: [] as RecordedRoute[], lang, polityNames,
  })
  const draw = useRef<() => void>(() => {})
  state.current.selected = selected
  state.current.lang = lang
  state.current.polityNames = polityNames

  // A new target view from the page (a deep link, a search result).
  useEffect(() => {
    if (!initial) return
    const s = state.current
    s.view = { ...initial }
    s.controller?.jumpTo(cameraOf(initial))
  }, [initial?.x, initial?.y, initial?.k])
  useEffect(() => { draw.current() }, [selected, lang, polityNames])
  useEffect(() => {
    const s = state.current
    s.selectedRoutes = []
    if (!selected) return
    const [abbr, hex] = selected.split('-')
    const sector = sectorByAbbr.get(abbr)
    if (!sector || !hex) return
    const gx = sector.x * SECTOR_W + Number(hex.slice(0, 2)), gy = sector.y * SECTOR_H + Number(hex.slice(2))
    let live = true
    loadRoutes(abbr).then(routes => {
      if (!live) return
      s.selectedRoutes = routes.filter(([ax, ay, bx, by]) => (ax === gx && ay === gy) || (bx === gx && by === gy))
      draw.current()
    }).catch(console.error)
    return () => { live = false }
  }, [selected])

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    const s = state.current
    let alive = true
    const schedule = () => mounted.invalidate()
    draw.current = schedule
    // Orbcraft's camera view: drag, pinch, wheel and keys (with inertia), a tap picks; each change draws one frame.
    const mounted = mountCameraView(canvas, {
      model: CAMERAS, camera: cameraOf(s.view ?? { x: 0, y: 0, k: 1.2 }), limits: LIMITS,
      pixelRatio: () => Math.min(devicePixelRatio || 1, 2),
      gestures: [...defaultGestures(), tapPick({ onPick: pick })],
      render({ viewport, pixelRatio, camera, projection }) {
        const width = Math.round(viewport.width * pixelRatio), height = Math.round(viewport.height * pixelRatio)
        if (canvas.width !== width) canvas.width = width
        if (canvas.height !== height) canvas.height = height
        ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
        s.width = viewport.width; s.height = viewport.height
        s.view = { x: camera.longitude, y: camera.latitude, k: 2 ** camera.zoom }
        s.projection = projection
        paint(s.view, projection)
      },
    })
    s.controller = mounted.controller
    if (!s.view) { const { viewport } = mounted.measure(); mounted.controller.jumpTo(cameraOf(fitView(viewport.width, viewport.height))) }

    loadTerritory().then(t => { if (alive) { s.territory = t; s.bySize = null; schedule() } }).catch(console.error)
    loadCapitals().then(c => { if (alive) { s.capitals = c; schedule() } }).catch(console.error)

    function visibleSectors(view: View) {
      const [w, sN] = [s.width / 2 / view.k, s.height / 2 / view.k]
      const gx0 = Math.floor((view.x - w) / (3 * UX)) - 1, gx1 = Math.ceil((view.x + w) / (3 * UX)) + 1
      const gy0 = Math.floor(-(view.y + sN)) - 1, gy1 = Math.ceil(-(view.y - sN)) + 1
      const out: { abbr: string; x: number; y: number }[] = []
      for (let sy = Math.floor((gy0 - 1) / SECTOR_H); sy <= Math.floor((gy1 - 1) / SECTOR_H); sy++)
        for (let sx = Math.floor((gx0 - 1) / SECTOR_W); sx <= Math.floor((gx1 - 1) / SECTOR_W); sx++) {
          const sector = sectorAt(sx, sy)
          if (sector) out.push(sector)
        }
      return { out, gx0, gx1, gy0, gy1 }
    }

    function paint(view: View, projection: GeoProjection) {
      const { width, height } = s
      const k = view.k
      // Everything is placed with the camera's projection (parsecs to CSS pixels), as the territories are.
      const P = (x: number, y: number) => projection([x, y]) as [number, number]
      ctx.fillStyle = chart.background
      ctx.fillRect(0, 0, width, height)
      const { out: sectors, gx0, gx1, gy0, gy1 } = visibleSectors(view)

      // Territories.
      if (s.territory) {
        const layer = k < 7 ? s.territory.polities : s.territory.allegiances
        drawPlaneRegions(ctx, projection, layer, {
          fill: r => String(r.attributes?.color ?? '#556'), fillOpacity: k < 7 ? 0.42 : 0.3, stroke: chart.region.stroke.stroke, strokeWidth: k < 7 ? 0.6 : 1,
        })
        // Polity outlines over the allegiance fills.
        if (k >= 7) drawPlaneRegions(ctx, projection, s.territory.polities, { fill: () => null, stroke: chart.region.group.stroke, strokeWidth: chart.region.group.width })
      }

      // Hex grid when hexes are large.
      if (k >= 26) {
        ctx.beginPath()
        for (let gx = gx0; gx <= gx1; gx++) for (let gy = gy0; gy <= gy1; gy++) {
          const ring = latticeRing({ gx, gy })
          ring.forEach(([lx, ly], i) => { const [px, py] = P(lx * UX, ly * UY); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py) })
        }
        ctx.strokeStyle = '#ffffff14'; ctx.lineWidth = 1; ctx.stroke()
      }

      // Sector and subsector grid.
      ctx.beginPath()
      for (const sec of SECTORS) {
        const [x0, y0] = P(colX(sec.x * SECTOR_W), rowY(sec.y * SECTOR_H)), [x1, y1] = P(colX((sec.x + 1) * SECTOR_W), rowY((sec.y + 1) * SECTOR_H))
        ctx.rect(x0, y0, x1 - x0, y1 - y0)
      }
      ctx.strokeStyle = chart.graticule.stroke; ctx.lineWidth = 1; ctx.stroke()
      if (k >= 5) {
        ctx.beginPath()
        for (const sec of sectors) for (let i = 1; i < 4; i++) {
          const [ax, ay] = P(colX(sec.x * SECTOR_W + i * 8), rowY(sec.y * SECTOR_H)), [, by] = P(0, rowY((sec.y + 1) * SECTOR_H))
          ctx.moveTo(ax, ay); ctx.lineTo(ax, by)
          const [cx, cy] = P(colX(sec.x * SECTOR_W), rowY(sec.y * SECTOR_H + i * 10)), [dx] = P(colX((sec.x + 1) * SECTOR_W), 0)
          ctx.moveTo(cx, cy); ctx.lineTo(dx, cy)
        }
        ctx.setLineDash([4, 4]); ctx.strokeStyle = '#7f93a840'; ctx.stroke(); ctx.setLineDash([])
      }

      // Names of sectors (far) and subsectors (nearer).
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      if (k < 14) {
        ctx.font = `600 ${Math.max(10, Math.min(22, k * 2.2))}px system-ui, sans-serif`
        ctx.fillStyle = '#c7d3df55'
        for (const sec of SECTORS) {
          const [x, y] = P((colX(sec.x * SECTOR_W) + colX((sec.x + 1) * SECTOR_W)) / 2, (rowY(sec.y * SECTOR_H) + rowY((sec.y + 1) * SECTOR_H)) / 2)
          // Only where the name fits inside its sector.
          if (x > -200 && x < width + 200 && y > -50 && y < height + 50 && ctx.measureText(sec.name.toUpperCase()).width < SECTOR_W * 3 * UX * k * 0.92) ctx.fillText(sec.name.toUpperCase(), x, y)
        }
      } else if (k < 40) {
        ctx.font = `600 ${Math.min(18, k * 0.6)}px system-ui, sans-serif`
        ctx.fillStyle = '#c7d3df40'
        for (const sec of sectors) {
          const info = SECTORS.find(x => x.abbr === sec.abbr)!
          for (let i = 0; i < 16; i++) {
            const c = i % 4, r = Math.floor(i / 4)
            const [x, y] = P(colX(sec.x * SECTOR_W + c * 8 + 4), rowY(sec.y * SECTOR_H + r * 10 + 5))
            ctx.fillText(info.subsectors[i] || String.fromCharCode(65 + i), x, y)
          }
        }
      }

      // Orbcraft's label set (createMapLabels). World and capital names are asked for the four places placeMapLabels
      // tried (mapLabelCandidates with MAP_LABEL_LAYOUT's gaps); the first 400 names within reach, in this order.
      const labels = createMapLabels<{ color: string }>()
      let named = 0
      const addName = (id: string, x: number, y: number, text: string, color: string, font: string, priority = 0) => {
        if (x > -100 && x < width + 100 && named++ < 400) labels.point(x, y, ctx.measureText(text).width, MAP_LABEL_HEIGHT, text, { id, font, priority, candidates: mapLabelCandidates, source: { color } })
      }
      // Polity names when zoomed out: area names (addAreaLabels), each at its polity's anchors (the pole of its largest
      // part, its centre, its next parts) with shifted copies, then smaller or moved before it is left out; the room a
      // polity gives on the canvas is its priority, so the great powers keep their names when names collide. The
      // smallest wait for zoom, as before.
      if (s.territory && k < 7) {
        ctx.font = '600 12px system-ui, sans-serif'
        s.bySize ??= [...s.territory.polities.regions].map(r => [r, regionArea(r)] as const).sort((a, b) => b[1] - a[1])
        const min = 600 / (k * k), font = ctx.font
        const polities: Region[] = []
        for (const [region, area] of s.bySize) { if (area < min) break; polities.push(region) }
        addAreaLabels(labels, polities.map(region => ({ id: region.id, geometry: region.geometry, source: { color: '#f3e6c8' },
          text: s.polityNames[String(region.attributes?.base)] ?? region.name.en })), (p: readonly [number, number]) => P(p[0], p[1]),
        { measure: text => [ctx.measureText(text).width + 4, MAP_LABEL_HEIGHT], font })
      }

      // Worlds and routes of loaded sectors.
      const showWorlds = k >= 12
      const chunks: SectorChunk[] = []
      if (showWorlds) for (const sec of sectors) {
        const chunk = loadedSector(sec.abbr)
        if (chunk) chunks.push(chunk)
        else loadSector(sec.abbr).then(schedule, console.error)
      }
      if (k >= 12) {
        // Type is explicit in the cached metadata; missing types use the generic route stroke.
        const routeStyles = [
          { type: '', stroke: '#4fb3a2aa', dash: [] },
          { type: 'Trade', stroke: '#9bdac5cc', dash: [4, 3] },
          { type: 'J-5', stroke: '#cfb3ffcc', dash: [9, 4] },
        ]
        ctx.lineWidth = Math.max(1, Math.min(3, k / 18))
        for (const { type, stroke, dash } of routeStyles) {
          ctx.strokeStyle = stroke
          ctx.setLineDash(dash)
          ctx.beginPath()
          for (const chunk of chunks) for (const [ax, ay, bx, by, , recordedType] of chunk.routes) {
            if (type ? recordedType !== type : recordedType === 'Trade' || recordedType === 'J-5') continue
            const [p1, q1] = P(...hexPoint({ gx: ax, gy: ay })), [p2, q2] = P(...hexPoint({ gx: bx, gy: by }))
            ctx.moveTo(p1, q1); ctx.lineTo(p2, q2)
          }
          ctx.stroke()
        }
        ctx.setLineDash([])
        ctx.strokeStyle = chart.point.selected
        ctx.lineWidth = 2.5
        ctx.beginPath()
        for (const [ax, ay, bx, by] of s.selectedRoutes) {
          ctx.moveTo(...P(...hexPoint({ gx: ax, gy: ay })))
          ctx.lineTo(...P(...hexPoint({ gx: bx, gy: by })))
        }
        ctx.stroke()
      }
      if (showWorlds) {
        const r = Math.max(1.6, Math.min(6, k / 9))
        const key = chunks.map(c => c.abbr).join()
        if (s.dots.key !== key) s.dots = { key, items: chunks.flatMap(chunk => chunk.worlds.map((w): WorldDot => {
          const [x, y] = hexPoint({ gx: chunk.x * SECTOR_W + Number(w[0].slice(0, 2)), gy: chunk.y * SECTOR_H + Number(w[0].slice(2)) })
          return { id: `${chunk.abbr}-${w[0]}`, x, y, name: w[1], uwp: w[2], zone: w[5], capital: /\bC[xsp]\b/.test(w[4]), water: /^.{3}[1-9A]/.test(w[2]) }
        })) }
        // Orbcraft's point cloud: the worlds in view projected once, filled by class (wet and dry), picked by distance.
        const cloud = s.cloud
        cloud.update(s.dots.items, { width, height, padding: 20, project: d => P(d.x, d.y) })
        fillCloudClasses(ctx, cloud, r, { by: d => d.water, style: water => water ? '#6fb7ff' : chart.point.fill, keepOrder: true })
        const xy = cloud.screen
        if (k >= 70) for (const i of cloud.visible) labels.marker(xy[2 * i], xy[2 * i + 1], r + 1)
        for (const i of cloud.visible) {
          const d = s.dots.items[i], px = xy[2 * i], py = xy[2 * i + 1]
          if (ZONE[d.zone] && k >= 20) { ctx.strokeStyle = ZONE[d.zone]; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(px, py, r + 5, 0, Math.PI * 2); ctx.stroke() }
          if (k >= 20 && (d.capital || k >= 28)) {
            ctx.font = `${d.capital ? '600 ' : ''}${Math.min(13, 9 + k / 20)}px system-ui, sans-serif`
            const hex = d.id.slice(-4)
            const text = k >= 70 ? [hex, d.name, d.uwp].filter(Boolean).join(' · ') : d.name
            if (text) addName(d.id, px, py + r + 1, text, d.capital ? '#ffe3a3' : chart.label.place.fill, ctx.font, d.id === s.selected ? 2 : Number(d.capital))
          }
        }
      } else s.cloud.update([], { width, height, project: () => null })
      // Capitals and populous worlds between the two scales.
      if (s.capitals && k >= 3 && k < 20) {
        const min = k < 6 ? 2 : k < 12 ? 1 : 0
        for (const [gx, gy, name, abbr, hex, rank] of s.capitals) {
          if (rank < min) continue
          const [x, y] = hexPoint({ gx, gy })
          const [px, py] = P(x, y)
          if (px < 0 || py < 0 || px > width || py > height) continue
          ctx.font = `${rank >= 2 ? '600 ' : ''}11px system-ui, sans-serif`
          if (!showWorlds) { ctx.fillStyle = rank === 3 ? '#ffd36b' : '#f0e6d2'; ctx.beginPath(); ctx.arc(px, py, rank >= 2 ? 2.6 : 1.8, 0, Math.PI * 2); ctx.fill() }
          addName(`${abbr}-${hex}`, px, py + 3, name, rank >= 2 ? '#ffe3a3' : chart.label.place.fill, ctx.font)
        }
      }

      // Selection.
      if (s.selected) {
        const v = worldView(s.selected)
        if (v) {
          const [px, py] = P(v.x, v.y)
          ctx.strokeStyle = chart.point.selected; ctx.lineWidth = 2
          ctx.beginPath(); ctx.arc(px, py, Math.max(7, k / 3), 0, Math.PI * 2); ctx.stroke()
        }
      }

      const placed = labels.layout({ ...MAP_LABEL_LAYOUT, width, height, keepOut: [[width - 62, 0, width, 110]] })
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'
      for (const label of placed) {
        if (label.request.kind === 'region') { drawMapLabel(ctx, label, { fill: label.request.data!.source!.color, halo: chart.label.place.halo, haloWidth: chart.label.place.haloWidth }); continue }
        const { text, font } = label.request.data!, [left, top] = label.box
        ctx.font = font!
        ctx.lineWidth = chart.label.place.haloWidth; ctx.strokeStyle = chart.label.place.halo; ctx.strokeText(text, left, top + 4)
        ctx.fillStyle = label.request.data!.source!.color; ctx.fillText(text, left, top + 4)
      }
      canvas.dataset.k = k.toFixed(2)
      if (s.territory) markDrawn()
      canvas.dataset.worlds = String(chunks.reduce((n, c) => n + c.worlds.length, 0))
    }

    /** A tap: the hex under it, its world when the sector is loaded, and the territories there. A tap on a hex without
     *  a world takes the nearest world dot within 8 px instead (the point cloud's pick), so a near miss still picks. */
    function pick(pixel: [number, number]) {
      const projection = s.projection
      if (!projection) return
      let [wx, wy] = projection.invert!(pixel)!
      const under = hexAt([wx, wy]), here = localHex(under.gx, under.gy)
      const hereChunk = sectorAt(here.sx, here.sy) && loadedSector(sectorAt(here.sx, here.sy)!.abbr)
      if (!hereChunk?.worlds.some(w => w[0] === here.hex)) {
        const near = s.cloud.pick(pixel, 8)
        if (near) [wx, wy] = [near.item.x, near.item.y]
      }
      const h = hexAt([wx, wy]), at = localHex(h.gx, h.gy)
      const sector = sectorAt(at.sx, at.sy)
      if (!sector) { onPickRef.current(null); return }
      const chunk = loadedSector(sector.abbr)
      const world = chunk?.worlds.find(w => w[0] === at.hex)
      const point: [number, number] = [wx, wy]
      onPickRef.current({
        hex: at.hex, sector: sector.abbr, world: world ? `${sector.abbr}-${at.hex}` : undefined,
        polity: s.territory ? regionAt(s.territory.polities, point) : undefined,
        allegiance: s.territory ? regionAt(s.territory.allegiances, point) : undefined,
      })
    }
    return () => {
      alive = false
      s.controller = null
      mounted.dispose()
    }
  }, [])

  const onPickRef = useRef(onPick); onPickRef.current = onPick
  const zoom = { zoomBy: (delta: number) => state.current.controller?.zoomBy(delta, [state.current.width / 2, state.current.height / 2]) }
  return (
    <div className="map-wrap">
      <canvas ref={canvasRef} className="map-canvas" tabIndex={0} aria-label={lang === 'zh' ? '星图' : 'Star map'} />
      <ZoomControls controller={zoom} step={Math.log2(1.5)} orientation="vertical" className="map-zoom"
        labels={lang === 'zh' ? { group: '缩放', in: '放大', out: '缩小' } : undefined} />
    </div>
  )
}

const markDrawn = createDrawMarker('map-drawn', 'page')
