import { localHex } from './hex'

/** Endpoints in global hexes, cached allegiance and type codes, and the metadata sector. */
export type RecordedRoute = [number, number, number, number, string, string, string]

export function routeEndpoints([ax, ay, bx, by]: RecordedRoute) {
  return [localHex(ax, ay), localHex(bx, by)] as const
}
