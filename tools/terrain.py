"""Bare ground and real tree heights for the town.
Copernicus GLO-30 is a surface model: forests and roofs stand on it like steps. Here the crowns (from the 1 m canopy height map) and the houses (from OSM)
are taken off, and a smooth sheet is fitted through what is left, trusting open ground most. Writes data/geo/ground.npy and data/geo/canopy.png."""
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
smooth = sparse.kron(I, D.T @ D) + sparse.kron(D.T @ D, I) + 2 * sparse.kron(D1.T @ D1, D1.T @ D1)
def fit(z, w, lam): return splu((sparse.diags(w.ravel()) + lam * smooth).tocsc()).solve((w * z).ravel()).reshape(n, n)
alpha, h = .75, None
for it in range(5):
    z = z0 - alpha * C - 5 * Bc
    w = 1 / (.35 ** 2 + (.3 * C) ** 2 + (5 * Bc) ** 2 + (9 * cut) ** 2)
    if h is not None:
        e = z - h; s = .5 + .25 * C; w = w / (1 + (np.where(e > 0, e / s, e / (1.8 * s))) ** 2)       # bumps are doubted more than dips
    h = fit(z, w, 3)
    f = (C > 11) & (C < 26) & (np.abs(z0 - h) < 35)
    if it: alpha = float(np.clip(np.median((z0 - h)[f] / C[f]), .5, 1.05))
    print('pass', it, 'crowns count for', round(alpha, 3), 'left over in the open', np.percentile((z - h)[(C < .2) & (Bc < .02)], [5, 50, 95]).round(2))
gx = (np.arange(N) * CELL - HALF + lim) / S; a, c = np.meshgrid(gx, gx, indexing='ij')
H = ndimage.map_coordinates(h, [a, c], order=3); np.save(f'{G}/ground.npy', H.astype(np.float32)); print('ground', H.min().round(1), H.max().round(1))
