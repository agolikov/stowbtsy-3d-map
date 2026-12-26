/** What of somebody's movements is worth sending. The others draw straight lines between the points they are given, so points on such a line are left out, and the rest leave together: the nearer the next person, the sooner. While somebody goes on as before, the others lengthen the line themselves (net.ts), and one point a second is enough. */
const SLOW = 2000, STEADY = 1000, MID = 400, QUICK = 250;
export class Packer {
  private kept: [number, number[]][] = []; private last: [number, number[]] | null = null; private from: [number, number[]] | null = null; private sent = -1e9; private still = false;
  /** Everything is told anew, as after joining. */
  reset() { this.kept = []; this.last = this.from = null; this.sent = -1e9; this.still = false; }
  /** Takes the present state; returns a message when it is time for one, or at once if `force`d. `near` is the distance to the next person in metres. */
  add(s: number[], now: number, near: number, force = false): string | null {
    const l = this.last, moved = !l || s.some((v, i) => v !== l[1][i]);
    // the last point is a corner if the straight line past it to this one would miss it
    if (l && this.from && l !== this.from && moved && this.corner(this.from, l, [now, s])) { this.kept.push(l); this.from = l; }
    if (l && moved === this.still && l !== this.from) { this.kept.push(l); this.from = l; } this.still = !moved; this.last = moved || !l ? [now, s] : [now, l[1]]; this.from ??= this.last;
    const fresh = moved || this.kept.length > 0 || this.from[1] !== this.last[1], wait = near > 450 ? SLOW : !this.kept.length ? STEADY : near < 80 ? QUICK : MID; if (!force && now - this.sent < (fresh ? wait : 40e3)) return null;
    this.sent = now; if (this.kept[this.kept.length - 1] !== this.last) this.kept.push(this.last); const a = this.kept.slice(-8).map(([t, v]) => [Math.min(5000, Math.round(now - t)), ...v]); this.kept = []; this.from = this.last; return JSON.stringify(a);
  }
  private corner(a: [number, number[]], b: [number, number[]], c: [number, number[]]) {
    const k = (b[0] - a[0]) / Math.max(1, c[0] - a[0]), at = (i: number) => a[1][i] + (c[1][i] - a[1][i]) * k, turn = (p: number, q: number) => Math.abs(Math.atan2(Math.sin(p - q), Math.cos(p - q)));
    return a[1][0] !== c[1][0] || b[1][0] !== c[1][0] || Math.hypot(at(1) - b[1][1], at(2) - b[1][2], at(3) - b[1][3]) > .06 || turn(b[1][4], a[1][4]) > .07 || turn(c[1][4], b[1][4]) > .07 || Math.abs(at(5) - b[1][5]) > .5 || Math.abs(at(6) - b[1][6]) > .08;
  }
}
