/** The map of charted space: territories (Orbcraft region layers drawn with drawPlaneRegions), the sector and
 *  subsector grid, routes and worlds, on a plane frame in parsecs. Sector chunks load as the view reaches them. */
import { useEffect, useRef } from 'react'
import { geoIdentity, type GeoProjection } from 'd3-geo'
import { drawPlaneRegions, placeMapLabels } from '@dajiaohuang/orbcraft/overlays'
import { regionArea, regionAt, regionLabelPoint, type Region, type RegionLayer } from '@dajiaohuang/orbcraft/content'
import { hexAt, hexPoint, latticeRing, localHex, SECTOR_H, SECTOR_W, UX, UY } from './hex'
import { loadCapitals, loadedSector, loadSector, loadTerritory, sectorAt, SECTORS, type SectorChunk } from './data'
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

const ZONE = { A: '#e0a526', R: '#d9483b' } as Record<string, string>

function projectionFor(view: View, width: number, height: number): GeoProjection {
  return geoIdentity().reflectY(true).scale(view.k).translate([width / 2 - view.x * view.k, height / 2 + view.y * view.k]) as unknown as GeoProjection
}

export default function MapCanvas({ lang, view: initial, selected, onPick, onView, polityNames }: {
  lang: Lang
  view: View | null
  selected: string | null
  onPick: (pick: MapPick | null) => void
  onView?: (view: View) => void
  polityNames: Record<string, string>
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const state = useRef({
    view: null as View | null, width: 0, height: 0, frame: 0,
    territory: null as { polities: RegionLayer; allegiances: RegionLayer } | null,
    capitals: null as [number, number, string, string, string, number][] | null,
    labels: new Map<string, [number, number] | null>(),
    bySize: null as (readonly [Region, number])[] | null,
    selected, lang, polityNames,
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
    draw.current()
  }, [initial?.x, initial?.y, initial?.k])
  useEffect(() => { draw.current() }, [selected, lang, polityNames])

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    const s = state.current
    let alive = true
    const schedule = () => { if (!s.frame) s.frame = requestAnimationFrame(paint) }
    draw.current = schedule
    let viewTimer = 0

    function resize() {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(devicePixelRatio || 1, 2)
      s.width = rect.width; s.height = rect.height
      canvas.width = Math.round(rect.width * dpr); canvas.height = Math.round(rect.height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      s.view ??= fitView(rect.width, rect.height)
      schedule()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)

    loadTerritory().then(t => { if (alive) { s.territory = t; s.labels.clear(); s.bySize = null; schedule() } }).catch(console.error)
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

    function paint() {
      s.frame = 0
      const view = s.view
      if (!view || !s.width) return
      const { width, height } = s
      const k = view.k
      const projection = projectionFor(view, width, height)
      const P = (x: number, y: number) => [x * k + width / 2 - view.x * k, -y * k + height / 2 + view.y * k] as const
      ctx.fillStyle = '#080b10'
      ctx.fillRect(0, 0, width, height)
      const { out: sectors, gx0, gx1, gy0, gy1 } = visibleSectors(view)

      // Territories.
      if (s.territory) {
        const layer = k < 7 ? s.territory.polities : s.territory.allegiances
        drawPlaneRegions(ctx, projection, layer, {
          fill: r => String(r.attributes?.color ?? '#556'), fillOpacity: k < 7 ? 0.42 : 0.3, stroke: '#0b0f14', strokeWidth: k < 7 ? 0.6 : 1,
        })
        // Polity outlines over the allegiance fills.
        if (k >= 7) drawPlaneRegions(ctx, projection, s.territory.polities, { fill: () => null, stroke: '#d8c9a4aa', strokeWidth: 1.4 })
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
      ctx.strokeStyle = '#7f93a866'; ctx.lineWidth = 1; ctx.stroke()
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

      // Polity names when zoomed out.
      const labels: { id: string; x: number; y: number; width: number; text: string; color: string; font: string; dot?: number }[] = []
      if (s.territory && k < 7) {
        ctx.font = '600 12px system-ui, sans-serif'
        // Largest first, so that placeMapLabels keeps the great powers when names collide; the smallest wait for zoom.
        s.bySize ??= [...s.territory.polities.regions].map(r => [r, regionArea(r)] as const).sort((a, b) => b[1] - a[1])
        const min = 600 / (k * k)
        for (const [region, area] of s.bySize) {
          if (area < min) break
          const base = String(region.attributes?.base)
          let at = s.labels.get(region.id)
          if (at === undefined) { at = regionLabelPoint(region)?.point as [number, number] ?? null; s.labels.set(region.id, at) }
          if (!at) continue
          const text = s.polityNames[base] ?? region.name.en
          const [x, y] = P(at[0], at[1])
          labels.push({ id: region.id, x, y, width: ctx.measureText(text).width, text, color: '#f3e6c8', font: ctx.font })
        }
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
        ctx.lineWidth = Math.max(1, k / 18); ctx.strokeStyle = '#4fb3a2aa'
        ctx.beginPath()
        for (const chunk of chunks) for (const [ax, ay, bx, by] of chunk.routes) {
          const [x1, y1] = hexPoint({ gx: ax, gy: ay }), [x2, y2] = hexPoint({ gx: bx, gy: by })
          const [p1, q1] = P(x1, y1), [p2, q2] = P(x2, y2)
          ctx.moveTo(p1, q1); ctx.lineTo(p2, q2)
        }
        ctx.stroke()
      }
      if (showWorlds) {
        const r = Math.max(1.6, Math.min(6, k / 9))
        for (const chunk of chunks) for (const w of chunk.worlds) {
          const [x, y] = hexPoint({ gx: chunk.x * SECTOR_W + Number(w[0].slice(0, 2)), gy: chunk.y * SECTOR_H + Number(w[0].slice(2)) })
          const [px, py] = P(x, y)
          if (px < -20 || py < -20 || px > width + 20 || py > height + 20) continue
          const water = /^.{3}[1-9A]/.test(w[2])
          ctx.fillStyle = water ? '#6fb7ff' : '#e9e2d0'
          ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill()
          if (ZONE[w[5]] && k >= 20) { ctx.strokeStyle = ZONE[w[5]]; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(px, py, r + 5, 0, Math.PI * 2); ctx.stroke() }
          if (k >= 28) {
            const capital = /\bC[xsp]\b/.test(w[4])
            ctx.font = `${capital ? '600 ' : ''}${Math.min(13, 9 + k / 20)}px system-ui, sans-serif`
            const text = k >= 70 ? `${w[1]} ${w[2]}` : w[1]
            if (text) labels.push({ id: `${chunk.abbr}-${w[0]}`, x: px, y: py + r + 1, width: ctx.measureText(text).width, text, color: capital ? '#ffe3a3' : '#d6dde6', font: ctx.font })
          }
        }
      }
      // Capitals and populous worlds between the two scales.
      if (s.capitals && k >= 3 && k < 28) {
        const min = k < 6 ? 2 : k < 12 ? 1 : 0
        for (const [gx, gy, name, abbr, hex, rank] of s.capitals) {
          if (rank < min) continue
          const [x, y] = hexPoint({ gx, gy })
          const [px, py] = P(x, y)
          if (px < 0 || py < 0 || px > width || py > height) continue
          ctx.font = `${rank >= 2 ? '600 ' : ''}11px system-ui, sans-serif`
          if (!showWorlds) { ctx.fillStyle = rank === 3 ? '#ffd36b' : '#f0e6d2'; ctx.beginPath(); ctx.arc(px, py, rank >= 2 ? 2.6 : 1.8, 0, Math.PI * 2); ctx.fill() }
          labels.push({ id: `${abbr}-${hex}`, x: px, y: py + 3, width: ctx.measureText(name).width, text: name, color: rank >= 2 ? '#ffe3a3' : '#d6dde6', font: ctx.font, dot: rank })
        }
      }

      // Selection.
      if (s.selected) {
        const v = worldView(s.selected)
        if (v) {
          const [px, py] = P(v.x, v.y)
          ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 2
          ctx.beginPath(); ctx.arc(px, py, Math.max(7, k / 3), 0, Math.PI * 2); ctx.stroke()
        }
      }

      const placed = placeMapLabels(labels.filter(l => l.x > -100 && l.x < width + 100).slice(0, 400), width, height, { keepOut: [[width - 52, 0, width, 110]] })
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'
      for (const label of placed) {
        ctx.font = label.font
        ctx.lineWidth = 3; ctx.strokeStyle = '#05070acc'; ctx.strokeText(label.text, label.x, label.y + 4)
        ctx.fillStyle = label.color; ctx.fillText(label.text, label.x, label.y + 4)
      }
      canvas.dataset.k = k.toFixed(2)
      if (s.territory && !performance.getEntriesByName('map-drawn').length) performance.mark('map-drawn')
      canvas.dataset.worlds = String(chunks.reduce((n, c) => n + c.worlds.length, 0))
      clearTimeout(viewTimer)
      viewTimer = window.setTimeout(() => onViewRef.current?.({ ...view }), 250)
    }

    // Gestures: drag to pan, wheel and pinch to zoom, click to pick.
    const pointers = new Map<number, { x: number; y: number }>()
    let moved = 0, pinch = 0
    const zoomAt = (factor: number, px: number, py: number) => {
      const v = s.view!
      const k = Math.max(1.2, Math.min(240, v.k * factor))
      const wx = v.x + (px - s.width / 2) / v.k, wy = v.y - (py - s.height / 2) / v.k
      s.view = { k, x: wx - (px - s.width / 2) / k, y: wy + (py - s.height / 2) / k }
      schedule()
    }
    const local = (e: { clientX: number; clientY: number }) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
    const down = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId, local(e))
      if (pointers.size === 1) moved = 0
      if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y) }
    }
    const move = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId)
      if (!prev || !s.view) return
      const now = local(e)
      if (pointers.size === 1) {
        moved += Math.abs(now.x - prev.x) + Math.abs(now.y - prev.y)
        s.view = { ...s.view, x: s.view.x - (now.x - prev.x) / s.view.k, y: s.view.y + (now.y - prev.y) / s.view.k }
        schedule()
      } else if (pointers.size === 2) {
        pointers.set(e.pointerId, now)
        const [a, b] = [...pointers.values()]
        const d = Math.hypot(a.x - b.x, a.y - b.y)
        if (pinch) zoomAt(d / pinch, (a.x + b.x) / 2, (a.y + b.y) / 2)
        pinch = d; moved = 99
        return
      }
      pointers.set(e.pointerId, now)
    }
    const up = (e: PointerEvent) => {
      const had = pointers.has(e.pointerId)
      pointers.delete(e.pointerId)
      if (pointers.size < 2) pinch = 0
      if (!had || moved > 6 || pointers.size || !s.view) return
      const p = local(e)
      const wx = s.view.x + (p.x - s.width / 2) / s.view.k, wy = s.view.y - (p.y - s.height / 2) / s.view.k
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
    const wheel = (e: WheelEvent) => { e.preventDefault(); const p = local(e); zoomAt(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0016)), p.x, p.y) }
    const key = (e: KeyboardEvent) => {
      if (!s.view) return
      const step = 60 / s.view.k
      const moves: Record<string, () => void> = {
        '+': () => zoomAt(1.4, s.width / 2, s.height / 2), '=': () => zoomAt(1.4, s.width / 2, s.height / 2), '-': () => zoomAt(1 / 1.4, s.width / 2, s.height / 2),
        ArrowLeft: () => { s.view = { ...s.view!, x: s.view!.x - step } }, ArrowRight: () => { s.view = { ...s.view!, x: s.view!.x + step } },
        ArrowUp: () => { s.view = { ...s.view!, y: s.view!.y + step } }, ArrowDown: () => { s.view = { ...s.view!, y: s.view!.y - step } },
      }
      if (moves[e.key]) { e.preventDefault(); moves[e.key](); schedule() }
    }
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', up)
    canvas.addEventListener('wheel', wheel, { passive: false })
    canvas.addEventListener('keydown', key)
    ;(canvas as HTMLCanvasElement & { zoomBy?: (f: number) => void }).zoomBy = f => zoomAt(f, s.width / 2, s.height / 2)
    return () => {
      alive = false
      observer.disconnect()
      cancelAnimationFrame(s.frame); s.frame = 0
      clearTimeout(viewTimer)
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
      canvas.removeEventListener('wheel', wheel)
      canvas.removeEventListener('keydown', key)
    }
  }, [])

  const onPickRef = useRef(onPick); onPickRef.current = onPick
  const onViewRef = useRef(onView); onViewRef.current = onView
  const zoom = (f: number) => (canvasRef.current as HTMLCanvasElement & { zoomBy?: (f: number) => void })?.zoomBy?.(f)
  return (
    <div className="map-wrap">
      <canvas ref={canvasRef} className="map-canvas" tabIndex={0} aria-label={lang === 'zh' ? '星图' : 'Star map'} />
      <div className="map-zoom">
        <button type="button" onClick={() => zoom(1.5)} aria-label="Zoom in">+</button>
        <button type="button" onClick={() => zoom(1 / 1.5)} aria-label="Zoom out">−</button>
      </div>
    </div>
  )
}
