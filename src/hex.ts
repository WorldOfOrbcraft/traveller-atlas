import { hexLattice, type Hex } from '@dajiaohuang/orbcraft/content/hex'
export type { Hex }

/** The hex grid of charted space, in Traveller Map's convention: a sector is 32 columns by 40 rows of one-parsec
 *  hexes, sixteen 8 × 10 subsectors lettered A–P in rows, hex numbers CCRR from 0101. Sector X grows trailing and Y
 *  rimward; Core is sector (0, 0). Columns are flat-topped and the even ones sit half a hex rimward.
 *
 *  The map's plane frame is in parsecs, x trailing (east) and y coreward (north): a hex centre is 0.866 pc from its
 *  neighbours across columns and 1 pc along a column. Topology works on an integer lattice (units of R/2 across and
 *  half a parsec along, R the hex's circumradius) so that neighbouring hexes share vertices exactly. */

export const SECTOR_W = 32
export const SECTOR_H = 40
export const grid = hexLattice({ offset: 'even-q', size: 1 / Math.sqrt(3), yUp: true })
export const [UX, UY] = grid.unit
export const { latticeCentre, latticeRing, centre: hexPoint, at: hexAt, neighbours, distance: hexDistance } = grid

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
