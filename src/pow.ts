/** A small puzzle a visitor's computer solves before it may join: cheap for one person, dear for a crowd of robots. Own SHA-256, as the browser's is missing on plain http. */
const K = new Uint32Array(64), H0 = new Uint32Array(8); { let n = 0; for (let c = 2; n < 64; c++) { let p = true; for (let d = 2; d * d <= c; d++) if (c % d === 0) { p = false; break; } if (!p) continue; const f = (e: number) => { const r = Math.pow(c, e); return (r - Math.floor(r)) * 4294967296 >>> 0; }; if (n < 8) H0[n] = f(1 / 2); K[n++] = f(1 / 3); } }
const W = new Uint32Array(64), S = new Uint32Array(8);
/** SHA-256 of a short plain text (at most 55 characters), as eight numbers; the array is used again next time. */
export function sha(s: string) {
  W.fill(0, 0, 16); const l = s.length; for (let i = 0; i < l; i++) W[i >> 2] |= (s.charCodeAt(i) & 255) << (24 - i % 4 * 8); W[l >> 2] |= 128 << (24 - l % 4 * 8); W[15] = l * 8;
  for (let i = 16; i < 64; i++) { const a = W[i - 15], b = W[i - 2]; W[i] = W[i - 16] + ((a >>> 7 | a << 25) ^ (a >>> 18 | a << 14) ^ a >>> 3) + W[i - 7] + ((b >>> 17 | b << 15) ^ (b >>> 19 | b << 13) ^ b >>> 10); }
  let [a, b, c, d, e, f, g, h] = H0; for (let i = 0; i < 64; i++) { const t = h + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + (e & f ^ ~e & g) + K[i] + W[i] | 0, u = ((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + (a & b ^ a & c ^ b & c) | 0; h = g; g = f; f = e; e = d + t | 0; d = c; c = b; b = a; a = t + u | 0; }
  S[0] = H0[0] + a; S[1] = H0[1] + b; S[2] = H0[2] + c; S[3] = H0[3] + d; S[4] = H0[4] + e; S[5] = H0[5] + f; S[6] = H0[6] + g; S[7] = H0[7] + h; return S;
}
/** How many zero bits the hash begins with. */
export const leading = (s: string) => { const h = sha(s); return h[0] ? Math.clz32(h[0]) : 32 + Math.clz32(h[1]); };
/** Looks for the answer in short bursts, so that the picture does not stop. */
export async function solve(c: string, bits: number) { for (let n = 0; ;) { const t = performance.now(); while (performance.now() - t < 9) for (let i = 0; i < 200; i++, n++) if (leading(c + ':' + n) >= bits) return n; await new Promise(r => setTimeout(r)); } }
