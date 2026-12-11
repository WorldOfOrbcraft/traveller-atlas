import { expect, test } from 'bun:test'
import { ehex, parseUwp, population, readPbg, readRemarks } from '../src/uwp'

test('eHex skips I and O', () => {
  expect(ehex('9')).toBe(9); expect(ehex('A')).toBe(10); expect(ehex('H')).toBe(17); expect(ehex('J')).toBe(18); expect(ehex('N')).toBe(22); expect(ehex('P')).toBe(23)
})
test('reads a UWP digit by digit', () => {
  const p = parseUwp('A788899-C')!
  expect([p.starport.code, p.size.value, p.atmosphere.value, p.hydrographics.value, p.population.value, p.government.value, p.law.value, p.tech.value]).toEqual(['A', 7, 8, 8, 8, 9, 9, 12])
  expect(p.atmosphere.label.en).toBe('Dense')
  expect(p.starport.label.zh).toContain('优良')
  expect(parseUwp('X000000-0')!.starport.label.en).toBe('No starport')
  expect(parseUwp('nonsense')).toBeNull()
})
test('splits remarks and estimates population', () => {
  expect(readRemarks('Ri Pa Ph An Cp (Amindii)2 Varg0')).toEqual({ trade: ['Ri', 'Pa', 'Ph', 'An', 'Cp'], other: ['(Amindii)2', 'Varg0'] })
  expect(readPbg('703')).toEqual({ multiplier: 7, belts: 0, giants: 3 })
  expect(population(parseUwp('A788899-C'), '703')).toBe(7e8)
})
