/** Territory colours: fixed ones for the great powers, a stable hue from the code for the rest. This site's own
 *  palette, chosen to read on a dark map in both themes. */
const FIXED: Record<string, string> = {
  Im: '#b8433f', Zh: '#3f6fb8', As: '#c79a2e', So: '#4a9a6a', Kk: '#3fa3a3', Hv: '#8a5bb5',
  Da: '#6fa8dc', Sw: '#5c7fb8', Fe: '#9c6b3f', Fl: '#a85a8a',
}
function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}
const hsl = (h: number, s: number, l: number) => {
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))) }
  return '#' + [f(0), f(8), f(4)].map(v => v.toString(16).padStart(2, '0')).join('')
}
/** Colour of a polity (base code), or of one allegiance within it: a shade of the polity's colour. */
export function territoryColor(base: string, code?: string): string {
  const own = FIXED[base] ?? (base.startsWith('V') ? hsl(20 + (hash(base) % 30), 0.55, 0.42) : hsl(hash(base) % 360, 0.45, 0.45))
  if (!code || code === base) return own
  const shift = (hash(code) % 7) - 3
  const n = parseInt(own.slice(1), 16)
  const adj = (v: number) => Math.max(0, Math.min(255, v + shift * 9))
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(adj).map(v => v.toString(16).padStart(2, '0')).join('')
}
