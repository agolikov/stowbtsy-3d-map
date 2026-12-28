"""Bare ground and real tree heights for the town.
Copernicus GLO-30 is a surface model: forests and roofs stand on it like steps. Here the crowns (from the 1 m canopy height map) and the houses (from OSM)
are taken off, and a smooth sheet is fitted through what is left, trusting open ground most. Then the ground is read out of the laser returns of ICESat-2,
and the sheet is fitted again with them and, more lightly, with the bare-earth model GEDTM30; it may bend at banks. Writes data/geo/ground.npy and data/geo/canopy.png."""
import json, math, os, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage, sparse
from scipy.sparse.linalg import splu
Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); G = f'{ROOT}/data/geo'
LON0, LAT0 = 26.748, 53.4860; KX, KZ = 111320 * math.cos(math.radians(LAT0)), 111200; HALF, CELL, N = 3840, 4, 1921
cop, chm = np.load(f'{G}/cop.npz'), np.load(f'{G}/chm.npz')
def mercx(lon): return np.radians(lon) * 6378137
def mercy(lat): return np.arcsinh(np.tan(np.radians(lat))) * 6378137

# canopy on the town's own grid, one metre a cell
g1 = np.arange(2 * HALF) - HALF + .5; b, r = chm['b'], float(chm['r'])
j = np.clip(((mercx(LON0 + g1 / KX) - b[0]) / r).astype(int), 0, chm['a'].shape[1] - 1); i = np.clip(((b[3] - mercy(LAT0 - g1 / KZ)) / r).astype(int), 0, chm['a'].shape[0] - 1)
C1 = chm['a'][np.ix_(i, j)].astype(np.uint8); Image.fromarray(C1).save(f'{G}/canopy.png')

# the fit, on 20 m
S = 20; lim = 3900; q = np.arange(-lim, lim + 1, S); n = len(q); t = cop['t']
zz, xx = np.meshgrid(q, q, indexing='ij'); lon, lat = LON0 + xx / KX, LAT0 - zz / KZ
z0 = ndimage.map_coordinates(cop['a'], [(lat - t[5]) / t[4] - .5, (lon - t[2]) / t[0] - .5], order=1, mode='nearest')
def cover(A):      # share of a radar cell, about 34 m across
    A = ndimage.gaussian_filter(A.astype(np.float32), 13); return ndimage.map_coordinates(A, [zz + HALF - .5, xx + HALF - .5], order=1, mode='nearest')
bl = Image.new('L', (2 * HALF, 2 * HALF)); d = ImageDraw.Draw(bl)
for e in json.load(open(f'{ROOT}/data/osm/b.json'))['elements']:
    if e['type'] == 'way' and 'geometry' in e: d.polygon([((p['lon'] - LON0) * KX + HALF, -(p['lat'] - LAT0) * KZ + HALF) for p in e['geometry']], fill=1)
wd = Image.new('L', (2 * HALF, 2 * HALF)); d = ImageDraw.Draw(wd)
for e in json.load(open(f'{ROOT}/data/osm/l.json'))['elements']:
    if e['tags'].get('natural') == 'wood' or e['tags'].get('landuse') == 'forest':
        for g in ([e['geometry']] if 'geometry' in e else [m['geometry'] for m in e.get('members', []) if m.get('role') != 'inner' and 'geometry' in m]):
            if len(g) > 2: d.polygon([((p['lon'] - LON0) * KX + HALF, -(p['lat'] - LAT0) * KZ + HALF) for p in g], fill=1)
C, Bc, Wd = cover(C1), cover(np.asarray(bl)), cover(np.asarray(wd))
cut = Wd * np.clip(1 - C / 8, 0, 1)      # mapped as wood but bare now: felled or young, so the radar may have seen the old crowns
D = sparse.diags([1, -2, 1], [0, 1, 2], shape=(n - 2, n), dtype=float); I = sparse.identity(n); D1 = sparse.diags([-1, 1], [0, 1], shape=(n - 1, n), dtype=float)
Dx, Dz, Dm = sparse.kron(I, D).tocsr(), sparse.kron(D, I).tocsr(), sparse.kron(D1, D1).tocsr()
def fit(w, z, lam, h=None):
    """The sheet through z. A bend that the last sheet `h` has already is a bank and not noise, and is held less."""
    M = sparse.diags(w.ravel()); g = None if h is None else ndimage.gaussian_filter(h, .7).ravel()
    for d, k in ((Dx, 1), (Dz, 1), (Dm, 2)): M = M + lam * k * (d.T @ d if g is None else d.T @ sparse.diags(1 / (1 + ((d @ g) / .3) ** 2)) @ d)
    return M, (w * z).ravel()
def solve(M, b): return splu(M.tocsc(), permc_spec='MMD_AT_PLUS_A', diag_pivot_thresh=0, options=dict(SymmetricMode=True)).solve(b).reshape(n, n)
def at(A, x, z): return ndimage.map_coordinates(A, [(z + lim) / S, (x + lim) / S], order=1, mode='nearest')

g = np.load(f'{G}/gedtm.npz'); t = g['t']; zg = ndimage.map_coordinates(g['a'], [(lat - t[5]) / t[4] - .5, (lon - t[2]) / t[0] - .5], order=1, mode='nearest')
def sheet(P=None):
    """P: places where the laser has seen the ground (x, z, height over the ellipsoid)."""
    alpha, h, bias = .75, None, 0.
    if P is not None:
        x, z_ = (P[:, 0] + lim) / S, (P[:, 1] + lim) / S; j, i = np.floor(x).astype(int), np.floor(z_).astype(int); u, v = x - j, z_ - i; r = np.arange(len(P))
        A = sparse.csr_matrix((np.r_[(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v], (np.r_[r, r, r, r], np.r_[i * n + j, i * n + j + 1, (i + 1) * n + j, (i + 1) * n + j + 1])), (len(P), n * n))
        plane = np.c_[np.ones(len(P)), P[:, 0] / 1e4, P[:, 1] / 1e4]; crown = at(C, P[:, 0], P[:, 1])
    for it in range(6):
        z = z0 - alpha * C - 5 * Bc
        w = 1 / (.35 ** 2 + (.3 * C) ** 2 + (5 * Bc) ** 2 + (9 * cut) ** 2); w2 = 0 * w
        if h is not None:
            e = z - h; s = .5 + .25 * C; w = w / (1 + (np.where(e > 0, e / s, e / (1.8 * s))) ** 2)       # bumps are doubted more than dips
            bias += np.median((zg - bias - h)[(C < .2) & (Bc < .02)]); w2 = .15 / ((.8 ** 2 + (.12 * C) ** 2 + (1.5 * Bc) ** 2) * (1 + ((zg - bias - h) / 1.5) ** 2))
        M, b = fit(w + w2, (w * z + w2 * (zg - bias)) / (w + w2), 3, h)
        if h is not None and P is not None:
            e = P[:, 2] - A @ h.ravel(); k = np.abs(e - np.median(e)) < 3; c = np.linalg.lstsq(plane[k], e[k], rcond=None)[0]; e = e - plane @ c      # the geoid is a tilted plane here
            wl = 4.8 / (1 + (e / .8) ** 2) * (e < np.where(crown > 1, .9, 1.5)) * (e > -3) / (1 + (crown / 4) ** 2); M = M + A.T @ sparse.diags(wl) @ A; b = b + A.T @ (wl * (P[:, 2] - plane @ c))      # roofs and dense crowns pass for ground at times
        h = solve(M, b); f = (C > 11) & (C < 26) & (np.abs(z0 - h) < 35)
        if it: alpha = float(np.clip(np.median((z0 - h)[f] / C[f]), .5, 1.05))
        print('pass', it, 'crowns count for', round(alpha, 3), 'left over in the open', np.percentile((z - h)[(C < .2) & (Bc < .02)], [5, 50, 95]).round(2))
    return h
def seen(h):
    """The ground under each beam, every 10 m: the lowest height at which photons crowd."""
    out = []; ph = np.load(f'{G}/photons.npz')
    for name in ph.files:
        p = ph[name]; x, z, y = (p[:, 1] - LON0) * KX, -(p[:, 0] - LAT0) * KZ, p[:, 2]; k = (np.abs(x) < 3820) & (np.abs(z) < 3820); x, z, y = x[k], z[k], y[k]
        if len(x) < 500: continue
        r = y - 24.6 - at(h, x, z); k = np.abs(r) < 30; x, z, r = x[k], z[k], r[k]; o = np.argsort(z); x, z, r = x[o], z[o], r[o]; line = np.polyfit(z, x, 1); f = math.hypot(1, line[0]); s = z * f; got = []
        for c in np.arange(s[0] + 10, s[-1] - 10, 10):
            q = r[np.searchsorted(s, c - 11):np.searchsorted(s, c + 11)]
            if len(q) < 8: continue
            stray = ((q > 22) | (q < -20)).sum() / 18; m = np.convolve(np.histogram(q, np.arange(-20, 20.01, .2))[0], np.ones(5), 'same')      # photons in a metre of height
            ok = np.flatnonzero((m >= max(7, .3 * m.max(), stray + 4 * math.sqrt(stray + 1))) & (m >= np.maximum(np.roll(m, 1), np.roll(m, -1))))
            if not len(ok): continue
            v = -20 + (ok[0] + .5) * .2
            for _ in range(3): near = q[np.abs(q - v) < .7]; v = np.median(near) if len(near) else v
            if (np.abs(q - v) < .7).sum() > 5: zz_ = c / f; xx_ = np.polyval(line, zz_); got.append((xx_, zz_, v + float(at(h, np.array([xx_]), np.array([zz_]))[0]), c))
        a = np.array(got).reshape(-1, 4)
        for q in a:
            m = a[np.abs(a[:, 3] - q[3]) < 45, 2]
            if len(m) > 4 and abs(q[2] - np.median(m)) < 2.2: out.append(q[:3])
    return np.array(out)
P = seen(sheet()); h = sheet(P); e = P[:, 2] - at(h, P[:, 0], P[:, 1]); print('laser', len(P), 'places; half of them within', np.median(np.abs(e - np.median(e))).round(2), 'm')
gx = (np.arange(N) * CELL - HALF + lim) / S; a, c = np.meshgrid(gx, gx, indexing='ij')
H = ndimage.map_coordinates(h, [a, c], order=3); np.save(f'{G}/ground.npy', H.astype(np.float32)); print('ground', H.min().round(1), H.max().round(1))
