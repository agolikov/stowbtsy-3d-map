type P2 = [number, number];
/** Outline of the field of school No. 3, and the oval of school No. 4. */
export const OVAL3: P2[] = [[-323, -544], [-324, -553], [-323, -566], [-317, -575], [-307, -580], [-297, -582], [-287, -580], [-278, -575], [-206, -509], [-202, -501], [-201, -489], [-202, -480], [-208, -470], [-218, -465], [-228, -463], [-238, -465], [-248, -470], [-317, -534]];
export const S4 = { x: -78, z: -712, a: -.0816 };
export const OVAL4: P2[] = Array.from({ length: 28 }, (_, i) => { const right = i < 14, t = (right ? -90 + i * 180 / 13 : 90 + (i - 14) * 180 / 13) * Math.PI / 180, u = (right ? 30 : -30) + Math.cos(t) * 32, v = Math.sin(t) * 32, c = Math.cos(S4.a), s = Math.sin(S4.a); return [S4.x + c * u - s * v, S4.z + s * u + c * v]; });
/** Plans of the fields, where trees and parked cars must keep off. */
const box = (x: number, z: number, a: number, u: number, v: number): P2[] => ([[-u, -v], [u, -v], [u, v], [-u, v]] as P2[]).map(([p, q]) => [x + Math.cos(a) * p - Math.sin(a) * q, z + Math.sin(a) * p + Math.cos(a) * q]);
export const FIELDS: number[][][] = [OVAL3, OVAL4, box(-422.2, 263, -.852, 22, 11.5), box(280, -517, .706, 23, 13), box(-1007.5, 931.3, -1.006, 18, 13.5), box(-201, -822, 1.49, 15, 9), box(-199, -791, 1.49, 15, 9), box(-694, -473, .76, 9, 7)];
