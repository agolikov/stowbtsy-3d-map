/** What a person looks like and rides. Only numbers and short names, so that it travels well and the server can check it. */
export interface Look { sex: 'm' | 'f'; coat: number; bike: string; bikeC: number; car: string; carC: number }
export const COATS = [0xa87a3c, 0x35506a, 0x9a3f4a, 0x4f6a58, 0xd8d2c2, 0x6a5a78, 0xd9973a, 0x2f3438];
export const BIKECS = [0x2f7a5c, 0xb8322c, 0x24406a, 0xe6e2d6, 0x25272a, 0xe08a2c];
export const CARCS = [0x2a5f73, 0xd9dcdd, 0x2a2d31, 0x7a1f22, 0x24406a, 0x8a8f92, 0xb03a2c, 0xa8864e, 0x3c5a48];
export const CARKINDS = ['sedan2', 'hatch', 'wagon', 'suv', 'sedan', 'van', 'lambo', 'bimmer', 'tesla', 'tractor'], BIKEKINDS = ['town', 'basket', 'mtb', 'road', 'moto'];
export const ALLKINDS = [...CARKINDS, 'bus', 'truck'];
/** Anything at all becomes a proper look: what is wrong falls back to the usual. */
export function asLook(v: unknown): Look {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, n = (x: unknown, a: unknown[]) => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x < a.length ? x : 0, s = (x: unknown, a: string[]) => typeof x === 'string' && a.includes(x) ? x : a[0];
  return { sex: o.sex === 'f' ? 'f' : 'm', coat: n(o.coat, COATS), bike: s(o.bike, BIKEKINDS), bikeC: n(o.bikeC, BIKECS), car: s(o.car, CARKINDS), carC: n(o.carC, CARCS) };
}
