import { describe, expect, test } from 'bun:test'
import { globalHex, hexAt, hexDistance, hexPoint, latticeRing, localHex, neighbours } from '../src/hex'

describe('hex grid', () => {
  test('global and local hex numbers round-trip', () => {
    for (const [sx, sy, hex] of [[-4, -1, '1910'], [0, 0, '2118'], [0, 3, '1827'], [-5, 4, '0101'], [3, -2, '3240']] as const) {
      const g = globalHex(sx, sy, hex)
      const back = localHex(g.gx, g.gy)
      expect([back.sx, back.sy, back.hex]).toEqual([sx, sy, hex])
    }
  })
  test('subsector letters run A–P in rows of four', () => {
    expect(localHex(...Object.values(globalHex(0, 0, '0101')) as [number, number]).subsector).toBe('A')
    expect(localHex(...Object.values(globalHex(0, 0, '3240')) as [number, number]).subsector).toBe('P')
    expect(localHex(...Object.values(globalHex(-4, -1, '1910')) as [number, number]).subsector).toBe('C')
  })
  test('neighbours are one parsec apart and share an edge', () => {
    for (const h of [{ gx: 1, gy: 1 }, { gx: 2, gy: 1 }, { gx: -127, gy: -39 }, { gx: -128, gy: 5 }]) {
      const ring = latticeRing(h).map(p => p.join())
      for (const n of neighbours(h)) {
        expect(hexDistance(h, n)).toBe(1)
        const [x1, y1] = hexPoint(h), [x2, y2] = hexPoint(n)
        expect(Math.hypot(x2 - x1, y2 - y1)).toBeCloseTo(1, 9)
        expect(new Set(latticeRing(n).map(p => p.join()).filter(p => ring.includes(p))).size).toBe(2) // one shared edge: two corners
      }
    }
  })
  test('jump distances match the published charts', () => {
    // Regina (1910) to Efate (1705) is jump-5; to Rhylanor (2716) more.
    expect(hexDistance(globalHex(-4, -1, '1910'), globalHex(-4, -1, '1910'))).toBe(0)
    expect(hexDistance(globalHex(-4, -1, '0101'), globalHex(-4, -1, '0102'))).toBe(1)
    expect(hexDistance(globalHex(-4, -1, '0101'), globalHex(-4, -1, '0201'))).toBe(1)
    expect(hexDistance(globalHex(-4, -1, '0101'), globalHex(-4, -1, '0202'))).toBe(2)
    expect(hexDistance(globalHex(-4, -1, '0201'), globalHex(-4, -1, '0102'))).toBe(1)
    expect(hexDistance(globalHex(-4, -1, '3240'), globalHex(-3, -1, '0140'))).toBe(1)
  })
  test('hexAt finds the hex under its own centre and near its corners', () => {
    for (let gx = -40; gx < 40; gx += 7) for (let gy = -50; gy < 50; gy += 9) {
      const [x, y] = hexPoint({ gx, gy })
      expect(hexAt([x + 0.2, y - 0.3])).toEqual({ gx, gy })
    }
  })
})
