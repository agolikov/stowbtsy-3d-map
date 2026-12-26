/** The weather as plain numbers: read from Open-Meteo by the page or by the server, or chosen by hand. Nothing here needs a browser. */
export const KINDS = ['clear', 'partly', 'over', 'fog', 'drizzle', 'rain', 'sleet', 'snow', 'storm'] as const; export type WxKind = typeof KINDS[number];
export const SEASONS = ['winter', 'spring', 'summer', 'autumn'] as const; export type Season = typeof SEASONS[number];
/** Temperature °C, cloud 0..1, rain and snow 0..1 as seen, wind m/s towards (wx, wz), snow lying in metres, how far one sees in metres. */
export interface Wx { kind: WxKind; temp: number; cloud: number; rain: number; snow: number; wx: number; wz: number; depth: number; vis: number; at: number }
export const METEO = 'https://api.open-meteo.com/v1/forecast?latitude=53.486&longitude=26.735&current=temperature_2m,rain,showers,snowfall,snow_depth,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,visibility&timezone=Europe%2FMinsk';
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export function readMeteo(j: any, now: number): Wx {
  const c = j?.current, n = (v: unknown, d: number) => typeof v === 'number' && isFinite(v) ? v : d; if (!c || typeof c.weather_code !== 'number') throw new Error('no weather'); const w = c.weather_code, rain = n(c.rain, 0) + n(c.showers, 0), snow = n(c.snowfall, 0);
  const kind: WxKind = w >= 95 ? 'storm' : rain > 0 && snow > 0 ? 'sleet' : w >= 71 && w <= 77 || w === 85 || w === 86 ? 'snow' : w >= 61 && w <= 67 || w >= 80 && w <= 82 ? 'rain' : w >= 51 && w <= 57 ? 'drizzle' : w === 45 || w === 48 ? 'fog' : w === 3 ? 'over' : w >= 1 ? 'partly' : 'clear';
  const b = base(kind), a = (n(c.wind_direction_10m, 270) + 180) * Math.PI / 180, v = n(c.wind_speed_10m, 8) / 3.6; // the wind is named by where it comes from; x is east, z is south
  return { kind, temp: n(c.temperature_2m, 5), cloud: kind === 'clear' || kind === 'partly' || kind === 'over' ? clamp(n(c.cloud_cover, 50) / 100, 0, 1) : b.cloud, rain: b.rain ? clamp(.25 + rain * .5, .15, 1) * (kind === 'drizzle' ? .6 : 1) : 0, snow: b.snow ? clamp(.3 + snow * 1.6, .25, 1) : 0, wx: Math.sin(a) * v, wz: -Math.cos(a) * v, depth: clamp(n(c.snow_depth, 0), 0, 2), vis: clamp(n(c.visibility, b.vis), 200, 24000), at: now };
}
const base = (k: WxKind) => ({ clear: { cloud: .05, rain: 0, snow: 0, vis: 14000 }, partly: { cloud: .45, rain: 0, snow: 0, vis: 9500 }, over: { cloud: 1, rain: 0, snow: 0, vis: 7000 }, fog: { cloud: .9, rain: 0, snow: 0, vis: 330 }, drizzle: { cloud: 1, rain: .3, snow: 0, vis: 3800 }, rain: { cloud: 1, rain: .75, snow: 0, vis: 3200 }, sleet: { cloud: 1, rain: .45, snow: .45, vis: 2200 }, snow: { cloud: 1, rain: 0, snow: .8, vis: 1500 }, storm: { cloud: 1, rain: 1, snow: 0, vis: 2600 } })[k];
/** A usual day of the season with the chosen weather. */
export function chosen(k: WxKind, s: Season): Wx { const b = base(k); return { kind: k, temp: { winter: -5, spring: 11, summer: 23, autumn: 9 }[s] - (k === 'clear' ? -1 : 2), ...b, wx: k === 'storm' ? 9 : 2.4, wz: 1.2, depth: s === 'winter' ? .22 : k === 'snow' ? .06 : 0, at: 0 }; }
/** The month as it is in Minsk (always three hours ahead of Greenwich). */
export const minsk = (ms: number) => new Date(ms + 3 * 3600e3); export const seasonOf = (ms: number): Season => SEASONS[Math.floor(((minsk(ms).getUTCMonth() + 1) % 12) / 3)];
/** Height and direction of the sun over the town, in radians; the direction runs from north through east. */
export function sunAt(ms: number): { alt: number; az: number } {
  const R = Math.PI / 180, d = ms / 864e5 - 10957.5, g = (357.529 + .98560028 * d) * R, q = 280.459 + .98564736 * d, L = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * R, e = 23.439 * R, ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L)), st = ((18.697374558 + 24.06570982441908 * d) * 15 + 26.748) * R, H = st - ra, f = 53.486 * R;
  return { alt: Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(H)), az: Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(f) - Math.sin(f) * Math.cos(H)) };
}
