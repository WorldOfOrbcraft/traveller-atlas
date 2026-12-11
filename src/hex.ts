/** The hex grid of charted space, in Traveller Map's convention: a sector is 32 columns by 40 rows of one-parsec
 *  hexes, sixteen 8 × 10 subsectors lettered A–P in rows, hex numbers CCRR from 0101. Sector X grows trailing and Y
 *  rimward; Core is sector (0, 0). Columns are flat-topped and the even ones sit half a hex rimward.
 *
 *  The map's plane frame is in parsecs, x trailing (east) and y coreward (north): a hex centre is 0.866 pc from its
 *  neighbours across columns and 1 pc along a column. Topology works on an integer lattice (units of R/2 across and
 *  half a parsec along, R the hex's circumradius) so that neighbouring hexes share vertices exactly. */

export const SECTOR_W = 32
export const SECTOR_H = 40
/** Width of one lattice unit in parsecs: R / 2, with R = 1/√3 for hexes one parsec across their flats. */
export const UX = 1 / (2 * Math.sqrt(3))
export const UY = 0.5

export interface Hex { gx: number; gy: number }

/** Global column and row of hex CCRR in sector (sx, sy). */
export function globalHex(sx: number, sy: number, hex: string): Hex {
  const c = Number(hex.slice(0, 2)), r = Number(hex.slice(2, 4))
  return { gx: sx * SECTOR_W + c, gy: sy * SECTOR_H + r }
}
/** Sector, hex number and subsector letter of a global hex. */
export function localHex(gx: number, gy: number): { sx: number; sy: number; hex: string; subsector: string } {
  const sx = Math.floor((gx - 1) / SECTOR_W), sy = Math.floor((gy - 1) / SECTOR_H)
  const c = gx - sx * SECTOR_W, r = gy - sy * SECTOR_H
  const subsector = String.fromCharCode(65 + Math.floor((c - 1) / 8) + 4 * Math.floor((r - 1) / 10))
  return { sx, sy, hex: String(c).padStart(2, '0') + String(r).padStart(2, '0'), subsector }
}
const odd = (n: number) => ((n % 2) + 2) % 2 === 1

/** Lattice centre of a hex: x across, y coreward. */
export function latticeCentre({ gx, gy }: Hex): [number, number] {
  return [3 * gx, -(2 * gy + (odd(gx) ? 0 : 1))]
}
/** Plane position (parsecs) of a hex centre. */
export function hexPoint(h: Hex): [number, number] {
  const [x, y] = latticeCentre(h)
  return [x * UX, y * UY]
}
/** The six corners of a hex on the lattice, counter-clockwise from the trailing corner, closed. */
export function latticeRing(h: Hex): [number, number][] {
  const [x, y] = latticeCentre(h)
  return [[x + 2, y], [x + 1, y + 1], [x - 1, y + 1], [x - 2, y], [x - 1, y - 1], [x + 1, y - 1], [x + 2, y]]
}
/** Global hex under a plane point (parsecs), by the nearest centre. */
export function hexAt([px, py]: [number, number]): Hex {
  const gx0 = Math.round(px / (3 * UX))
  let best: Hex = { gx: gx0, gy: 0 }, bestD = Infinity
  for (let gx = gx0 - 1; gx <= gx0 + 1; gx++) {
    const gy = Math.round((-py / UY - (odd(gx) ? 0 : 1)) / 2)
    for (let y = gy - 1; y <= gy + 1; y++) {
      const [cx, cy] = hexPoint({ gx, gy: y })
      const d = (cx - px) ** 2 + (cy - py) ** 2
      if (d < bestD) { bestD = d; best = { gx, gy: y } }
    }
  }
  return best
}
/** The six neighbours of a hex. */
export function neighbours({ gx, gy }: Hex): Hex[] {
  const up = odd(gx) ? -1 : 0
  return [
    { gx, gy: gy - 1 }, { gx, gy: gy + 1 },
    { gx: gx - 1, gy: gy + up }, { gx: gx - 1, gy: gy + up + 1 },
    { gx: gx + 1, gy: gy + up }, { gx: gx + 1, gy: gy + up + 1 },
  ]
}
/** Jump distance in parsecs between two hexes (cube distance on the offset grid). */
export function hexDistance(a: Hex, b: Hex): number {
  // Even columns sit rimward: "even-q" offset coordinates.
  const cube = ({ gx, gy }: Hex) => { const z = gy - (gx + (odd(gx) ? 1 : 0)) / 2; return [gx, z, -gx - z] }
  const [ax, ay, az] = cube(a), [bx, by, bz] = cube(b)
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by), Math.abs(az - bz))
}
