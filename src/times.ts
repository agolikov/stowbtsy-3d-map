/** Past runs of a race: the ten best for each car on each track, and where a run now under way stands among them. Nothing here knows about the screen. */
export const PARTS = 60, KEEP = 10;
/** `trace` holds the time at equal shares of the way, `d` the day it was driven, 0 when that was not kept. */
export interface Past { ms: number; marks: number[]; trace: number[]; d: number }

const nums = (a: unknown): number[] => Array.isArray(a) && a.every(x => Number.isFinite(x) && x >= 0) ? a.map(Number) : [];
/** What the browser kept may be old, cut short or somebody's own writing. */
export function read(x: any): Past | null { if (!x || !(x.ms > 0) || !Number.isFinite(x.ms)) return null; const trace = nums(x.trace); return { ms: x.ms, marks: nums(x.marks), trace: trace.length === PARTS + 1 ? trace : [], d: x.d > 0 && Number.isFinite(x.d) ? x.d : 0 }; }
/** Puts a run in its place and says which that is, from 0; the slowest beyond the tenth is forgotten. */
export function insert(a: Past[], p: Past): number { let i = a.findIndex(q => p.ms < q.ms); if (i < 0) i = a.length; a.splice(i, 0, p); a.length = Math.min(a.length, KEEP); return i; }

/** Follows a run as it goes: call it with the share of the way done and the time. */
export class Tracer {
  t = [0]; private p0 = 0; private m0 = 0;
  at(share: number, ms: number) { const p = share * PARTS; if (p > this.p0) { while (this.t.length <= PARTS && this.t.length <= p) { const n = this.t.length, k = (n - this.p0) / (p - this.p0); this.t.push(Math.round(this.m0 + (ms - this.m0) * Math.max(0, k))); } this.p0 = p; } if (p >= this.p0) this.m0 = ms; }
  end(ms: number) { const n = this.t.length, last = this.t[n - 1]; for (let i = n; i <= PARTS; i++) this.t.push(Math.round(last + (ms - last) * (i - n + 1) / (PARTS - n + 1))); this.t[PARTS] = ms; return this.t.map(x => Math.min(x, ms)); }
}
/** A run kept before traces were: straight lines between its checkpoints, which stand at these shares of the way. */
export function fromMarks(p: Past, shares: number[]): number[] {
  const X = [0, ...shares], Y = [0, ...p.marks]; if (X.length !== Y.length) { X.length = Y.length = 0; X.push(0, 1); Y.push(0, p.ms); }
  return Array.from({ length: PARTS + 1 }, (_, i) => { const s = i / PARTS; let j = 1; while (j < X.length - 1 && X[j] < s) j++; return Math.round(Y[j - 1] + (Y[j] - Y[j - 1]) * Math.min(1, (s - X[j - 1]) / (X[j] - X[j - 1] || 1))); });
}
/** The time a past run had at this share of the way. Everybody starts from a standstill, so the first part goes by the square root. */
export function timeAt(p: Past, share: number): number { const t = p.trace, x = Math.min(PARTS, Math.max(0, share * PARTS)); if (t.length <= PARTS) return p.ms * share; if (x < 1) return t[1] * Math.sqrt(x); const i = Math.min(PARTS - 1, Math.floor(x)); return t[i] + (t[i + 1] - t[i]) * (x - i); }
/** The fastest anybody of these went between the last checkpoint and this one. */
export function bestSector(a: Past[], i: number, of: number): number { let b = Infinity; for (const p of a) if (p.marks.length === of) b = Math.min(b, p.marks[i] - (i ? p.marks[i - 1] : 0)); return b; }
/** Which rows of a long table fit: always the first, and those round row `me`. */
export function rows(n: number, me: number, fit: number): number[] { if (n <= fit) return Array.from({ length: n }, (_, i) => i); const k = fit - 1, a = Math.min(n - k, Math.max(1, me - (k >> 1))); return [0, ...Array.from({ length: k }, (_, i) => a + i)]; }
