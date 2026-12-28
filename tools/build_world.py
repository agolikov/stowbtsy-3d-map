"""Turns the raw OSM and elevation data into public/world/*: the whole town as the game loads it."""
import json, math, os, glob, struct, hashlib, sys, time
from collections import defaultdict
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.spatial import cKDTree
import shapely
from shapely import affinity
from shapely.geometry import Polygon, MultiPolygon, LineString, Point, box, MultiLineString
from shapely.ops import unary_union, polygonize, linemerge
from shapely.strtree import STRtree
import mapbox_earcut as earcut

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = f'{ROOT}/public/world'; os.makedirs(OUT, exist_ok=True)
LON0, LAT0 = 26.748, 53.4860
SIZE, CELL = 7680, 4; HALF = SIZE / 2; N = SIZE // CELL + 1
CH = 480; NCH = SIZE // CH
KX = 111320 * math.cos(math.radians(LAT0)); KZ = 111200
T0 = time.time()
def log(*a): print(f'[{time.time()-T0:5.1f}s]', *a, flush=True)
def P(lon, lat): return ((lon - LON0) * KX, -(lat - LAT0) * KZ)
def seed(i, salt=''): return int(hashlib.md5(f'{i}{salt}'.encode()).hexdigest()[:8], 16)
def rnd(i, salt=''): return seed(i, salt) / 2**32
def load(n): return json.load(open(f'{ROOT}/data/osm/{n}.json'))['elements']
WORLD = box(-HALF, -HALF, HALF, HALF)

def geom_line(e): return [P(p['lon'], p['lat']) for p in e['geometry']]
def polys(g):
    if g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [p for p in getattr(g, 'geoms', []) if p.geom_type == 'Polygon']
def lines(g):
    if g.is_empty: return []
    if g.geom_type == 'LineString': return [g]
    return [p for q in getattr(g, 'geoms', []) for p in lines(q)]
def area_of(e):
    """Polygon of a closed way or a multipolygon relation, or None."""
    if e['type'] == 'way':
        g = geom_line(e)
        if len(g) < 4 or e['geometry'][0] != e['geometry'][-1]: return None
        p = Polygon(g)
    else:
        rings = {'outer': [], 'inner': []}
        for m in e.get('members', []):
            if m['type'] == 'way' and m.get('geometry') and len(m['geometry']) > 1:
                rings.setdefault(m['role'] or 'outer', []).append(LineString([P(q['lon'], q['lat']) for q in m['geometry']]))
        if not rings['outer']: return None
        p = unary_union(list(polygonize(unary_union(rings['outer']))))
        if rings['inner']: p = p.difference(unary_union(list(polygonize(unary_union(rings['inner'])))))
    return p if p.is_valid else p.buffer(0)

raw_b, raw_r, raw_l, raw_n = load('b'), load('r'), load('l'), load('n')
seen = set(); land = []
for e in raw_l:
    if (e['type'], e['id']) in seen: continue
    seen.add((e['type'], e['id'])); land.append(e)

# ───────────────────────── elevation
log('elevation')
H = np.load(f'{ROOT}/data/geo/ground.npy').astype(np.float64)      # bare ground, see terrain.py
RELIEF, FOOT = 1., 146.      # hills as tall as they are; 1.5 would draw them half as tall again over the river's level
tall = lambda y: FOOT + (y - FOOT) * RELIEF
H = tall(H)
def noise(step, k):      # soft bumps of a given size
    n = int(SIZE / step) + 4; g = np.random.default_rng(k).normal(size=(n, n)); q = np.arange(N) * CELL / step + 1; a, b = np.meshgrid(q, q, indexing='ij'); return ndimage.map_coordinates(g, [a, b], order=3)
H += noise(38, 1) * .09 + noise(17, 2) * .05       # no meadow is quite even
HMIN = float(H.min()); log('height', H.min(), H.max())
def hat(x, z, A=None):
    A = H if A is None else A
    c = [(np.asarray(z) + HALF) / CELL, (np.asarray(x) + HALF) / CELL]
    return ndimage.map_coordinates(A, [np.atleast_1d(c[0]), np.atleast_1d(c[1])], order=1, mode='nearest')
def mask_of(geom, n=N, size=SIZE, off=0.5):
    """Raster mask of a geometry on the height grid."""
    im = Image.new('L', (n, n)); d = ImageDraw.Draw(im); s = (n - 1) / size if n == N else n / size
    for p in polys(geom):
        d.polygon([((x + HALF) * s, (z + HALF) * s) for x, z in p.exterior.coords], fill=1)
        for r in p.interiors: d.polygon([((x + HALF) * s, (z + HALF) * s) for x, z in r.coords], fill=0)
    return np.asarray(im).astype(bool)

# ───────────────────────── water
log('water')
wat = [area_of(e) for e in land if e['tags'].get('natural') == 'water' or e['tags'].get('waterway') == 'riverbank']
wat = unary_union([w for w in wat if w is not None]).intersection(WORLD)
streams = []
for e in land:
    if e['type'] == 'way' and e['tags'].get('waterway') in ('river', 'stream', 'ditch', 'drain') and not e['tags'].get('tunnel'):
        g = LineString(geom_line(e)).intersection(WORLD)
        k = e['tags']['waterway']
        w = {'river': 4.5, 'stream': 2.6, 'ditch': 1.6, 'drain': 1.6}[k]
        for q in lines(g):
            q = q.difference(wat.buffer(1))
            for s in lines(q):
                if s.length > 4: streams.append((s, w, k))
water = []          # (polygon, level)
low = H.copy()
bank_need = np.full_like(H, -1e9)
for comp in polys(wat.buffer(.5).buffer(-.5)):
    m = mask_of(comp)
    if m.sum() < 2:
        c = comp.representative_point(); lvl = float(hat(c.x, c.y)[0]) - .7
    else:
        ring = ndimage.binary_dilation(m, iterations=3) & ~m
        lvl = float(np.percentile(H[ring | m], 12)) - (.9 if comp.area > 60000 else .45)
    water.append([comp, lvl])
big = max(water, key=lambda w: w[0].area)
log('water bodies', len(water), 'largest', round(big[0].area), 'level', round(big[1], 2))
for comp, lvl in water:
    x0, z0, x1, z1 = comp.bounds; pad = 90       # only the window around it
    a0, a1 = max(0, int((z0 - pad + HALF) / CELL)), min(N, int((z1 + pad + HALF) / CELL) + 1)
    b0, b1 = max(0, int((x0 - pad + HALF) / CELL)), min(N, int((x1 + pad + HALF) / CELL) + 1)
    m = mask_of(comp)[a0:a1, b0:b1]
    if not m.any(): continue
    h = H[a0:a1, b0:b1]
    ind, outd = ndimage.distance_transform_edt(m) * CELL, ndimage.distance_transform_edt(~m) * CELL
    big_w = comp.area > 60000; reach = 40 if big_w else 18; near = (outd < reach) & ~m
    depth = 2.6 if comp.area > 8000 else 1.3
    bank = lvl + np.minimum(.25 + outd * (.16 if big_w else .1), 1.15 if big_w else .6); k = np.clip(outd / reach, 0, 1); k = k * k * (3 - 2 * k)
    dry = np.where(h < bank, bank * (1 - k) + h * k, np.minimum(h, (lvl + .5 + outd * .42) * (1 - k) + h * k))      # low shores rise a little, high ones lean back
    h = np.where(m, np.minimum(lvl - .15 - np.minimum(ind * .28, depth), h), np.where(near, dry, h))
    H[a0:a1, b0:b1] = h
stream_out = []
for s, w, k in streams:
    n = max(2, int(s.length / 6) + 1)
    pts = np.array([s.interpolate(t, normalized=True).coords[0] for t in np.linspace(0, 1, n)])
    y = ndimage.gaussian_filter1d(hat(pts[:, 0], pts[:, 1]), 3)
    if k in ('river', 'stream'):
        cut = .9 if k == 'river' else .55
        for (x, z), yv in zip(pts, y):
            i, j = int(round((z + HALF) / CELL)), int(round((x + HALF) / CELL))
            for a in range(max(0, i - 2), min(N, i + 3)):
                for b in range(max(0, j - 2), min(N, j + 3)):
                    d = math.hypot(a * CELL - HALF - z, b * CELL - HALF - x)
                    if d < 6.5: H[a, b] = min(H[a, b], yv - cut * max(0, 1 - max(0, d - w / 2) / 5.5) - .02)
        stream_out.append((pts, y - cut * .62, w))

# ───────────────────────── roads and rails
log('roads')
W = dict(motorway=10, trunk=9, primary=8.4, secondary=7.4, tertiary=6.6, unclassified=5.6, residential=5.4, living_street=5, service=3.8,
         primary_link=5, secondary_link=5, track=2.7, footway=1.9, pedestrian=5, path=1.3, steps=2, cycleway=2.2, construction=6)
CLS = ['primary', 'secondary', 'tertiary', 'residential', 'service', 'track', 'footway', 'path', 'steps', 'rail']
CM = dict(motorway='primary', trunk='primary', primary='primary', secondary='secondary', tertiary='tertiary', unclassified='tertiary', residential='residential',
          living_street='residential', service='service', primary_link='secondary', secondary_link='secondary', track='track', footway='footway', cycleway='footway',
          pedestrian='footway', path='path', steps='steps', construction='track')
DIRT = {'unpaved', 'compacted', 'ground', 'grass', 'fine_gravel', 'gravel', 'dirt', 'sand', 'earth'}
ways, names, nameix = [], [], {}
def name_id(t):
    n = t.get('name')
    if not n: return -1
    if n not in nameix: nameix[n] = len(names); names.append([n, t.get('name:ru', n)])
    return nameix[n]
areas_paved, areas_asph = [], []
FOUR = {48185888}    # Tsentralnaya: tagged with four lanes at both ends only; the views from above show the same width all along
for e in raw_r:
    t = e['tags']
    if e['type'] != 'way': continue
    hw, rw = t.get('highway'), t.get('railway')
    if t.get('tunnel') in ('yes', 'building_passage') and rw: continue
    if hw in CM:
        if t.get('area') == 'yes':
            a = area_of(e)
            if a is not None: (areas_paved if hw in ('footway', 'pedestrian') else areas_asph).append(a)
            continue
        w = W[hw]
        if e['id'] in FOUR: t['lanes'] = '4'
        try: w = max(w, float(t.get('lanes', 0)) * 3.4 + (.8 if hw != 'service' else 0))
        except ValueError: pass
        if t.get('oneway') == 'yes' and hw in ('primary', 'secondary') and 'lanes' not in t: w = 7.4
        if t.get('service') == 'driveway': w = 3
        surf = t.get('surface')
        dirt = surf in DIRT or (surf is None and hw in ('track', 'path')) or (hw == 'track' and surf != 'asphalt')
        if hw == 'service' and surf is None and t.get('service') == 'driveway': dirt = rnd(e['id']) < .5
        ways.append(dict(id=e['id'], c=CLS.index(CM[hw]), w=w, dirt=dirt, n=name_id(t), one=t.get('oneway') == 'yes', br=bool(t.get('bridge')),
                         pts=geom_line(e), nodes=e['nodes'], foot=hw in ('footway', 'path', 'steps', 'pedestrian'), lit=t.get('lit'), cross=t.get('footway') == 'crossing', hw=hw))
    elif rw == 'rail':
        ways.append(dict(id=e['id'], c=9, w=3.2, dirt=False, n=name_id(t), one=False, br=bool(t.get('bridge')), pts=geom_line(e), nodes=e['nodes'], foot=False,
                         el=t.get('electrified') == 'contact_line', main=t.get('usage') == 'main', lit=None, cross=False, hw='rail'))
ways = [w for w in ways if LineString(w['pts']).intersects(WORLD)]
log(len(ways), 'ways', len(names), 'names')
raillines = [LineString(w['pts']) for w in ways if w['c'] == 9 and not w['br']]
railtree = STRtree(raillines)

# roads and rails are built things: each keeps an even grade, and the ground beside it is cut or filled to meet it
def grade():
    from scipy import sparse
    from scipy.sparse.linalg import spsolve
    ix = {}; P2 = []; E = []; A = []        # samples, links (a, b, length, how stiff), half widths
    def new(p, hw, k): P2.append(p); A.append((hw, k)); return len(P2) - 1
    for w in ways:
        if w['br']: continue
        rail = w['c'] == 9; stiff = 150. if rail else {0: 70., 1: 60., 2: 45., 3: 32., 4: 20.}.get(w['c'], 9.); hw = 2.6 if rail else w['w'] / 2 + (.9 if w['c'] <= 4 else .2); last = None
        for k, (nid, p) in enumerate(zip(w['nodes'], w['pts'])):
            if nid not in ix: ix[nid] = new(p, hw, rail)
            i = ix[nid]
            if hw > A[i][0] or rail: A[i] = (max(hw, A[i][0]), A[i][1] or rail)
            if last is not None:
                q = P2[last]; L = math.dist(p, q); m = max(1, int(L / 3)); prev = last
                for j in range(1, m): c = new((q[0] + (p[0] - q[0]) * j / m, q[1] + (p[1] - q[1]) * j / m), hw, rail); E.append((prev, c, L / m, stiff)); prev = c
                if L > 0: E.append((prev, i, max(L / m, .2), stiff))
            last = i
    X = np.array(P2); A2 = np.array(A, float); E2 = np.array(E); a, b = E2[:, 0].astype(int), E2[:, 1].astype(int); n = len(X)
    y0 = hat(X[:, 0], X[:, 1]) + np.where(A2[:, 1] > 0, .7, .06)       # rails ride on a bank
    mass = np.full(n, .01); np.add.at(mass, a, E2[:, 2] / 2); np.add.at(mass, b, E2[:, 2] / 2)
    lk = E2[:, 3] ** 2 / E2[:, 2]; M = sparse.diags(mass) + sparse.coo_matrix((np.concatenate([lk, lk, -lk, -lk]), (np.concatenate([a, b, a, b]), np.concatenate([a, b, b, a]))), (n, n)).tocsc()
    y = spsolve(M.tocsc(), mass * y0); g = np.abs(y[a] - y[b]) / E2[:, 2]; log('graded', n, 'points; steepest road', np.percentile(g, [50, 95, 99.9]).round(3), 'cut and fill', np.percentile(y - y0, [1, 50, 99]).round(2))
    ins = (np.abs(X) < HALF + 30).all(1); X, y, A2 = X[ins], y[ins], A2[ins]; kd = cKDTree(X); q = np.arange(N) * CELL - HALF; zz, xx = np.meshgrid(q, q, indexing='ij'); pt = np.column_stack([xx.ravel(), zz.ravel()])
    d, j = kd.query(pt, 10, distance_upper_bound=17); ok = np.isfinite(d[:, 0]); d, j = d[ok], j[ok]; has = np.isfinite(d); j = np.where(has, j, 0)
    e = np.where(has, np.maximum(0, d - A2[j, 0]), 99); wt = np.exp(-e * 1.1) + 1e-9 * has; yy = (wt * y[j]).sum(1) / wt.sum(1); near = e.min(1); r = np.where(A2[j[:, 0], 1] > 0, 8, 7)
    k = np.clip(1 - (near - 1.6) / r, 0, 1); k = k * k * (3 - 2 * k); f = H.ravel().copy(); idx = np.flatnonzero(ok); wet = (mask_of(unary_union([w[0] for w in water])) & ~mask_of(unary_union([LineString(w['pts']).buffer(w['w'] / 2 + 4) for w in ways if w['c'] <= 4 and not w['br']]))).ravel()[idx]; k = np.where(wet, 0, k); f[idx] = f[idx] * (1 - k) + yy * k
    return f.reshape(N, N)
H = grade()

# pitches and running tracks are level: the ground is cut or filled to one height, with a slope round them that stops at the roads
def oval(x, z, a, u, v): c, k = math.cos(a), math.sin(a); return Polygon([(x + c * p - k * q, z + k * p + c * q) for p, q in ((-u, -v), (u, -v), (u, v), (-u, v))])
STADIUM = Polygon([(-422, 416), (-359, 342), (-354, 330), (-352, 318), (-355, 306), (-362, 295), (-371, 287), (-383, 283), (-395, 283), (-407, 287), (-417, 294), (-440, 308), (-474, 348), (-478, 366), (-484, 377), (-486, 389), (-484, 402), (-478, 413), (-468, 421), (-457, 426), (-444, 427), (-432, 423)])
# the stadium, the stand and the car park before it lie on one level, that of the small pitch beside them; the lane on the car park goes along
CARPARK = Polygon([(-430.5, 299.1), (-472.3, 342.4), (-493.5, 322.5), (-452.4, 280.4)]); SPORT_Y = tall(176.29)
# the fenced pitch by the corner of Leninskaya and Mickiewicza streets lies level with the street beside it
MICK = LineString([(-1001, 902.9), (-964, 924), (-948, 931.5)])
LEVEL = [(unary_union([STADIUM.buffer(3.5), CARPARK.buffer(1.5)]).buffer(9).buffer(-9), 17, SPORT_Y), (Polygon([(-323, -544), (-324, -553), (-323, -566), (-317, -575), (-307, -580), (-297, -582), (-287, -580), (-278, -575), (-206, -509), (-202, -501), (-201, -489), (-202, -480), (-208, -470), (-218, -465), (-228, -463), (-238, -465), (-248, -470), (-317, -534)]), 10),
         (oval(-78, -712, -.0816, 60, 31), 12), (oval(-422.2, 263, -.852, 21.5, 11), 7, SPORT_Y), (oval(280, -517, .706, 22.5, 13), 8), (unary_union([oval(-1007.5, 931.3, -1.006, 17.5, 13), MICK.buffer(4.7)]).buffer(6).buffer(-6), 16, tall(157.29), MICK.interpolate(.5, normalized=True)), (oval(-201, -822, 1.49, 15, 9), 7), (oval(-199, -791, 1.49, 15, 9), 7)]
def level():
    global H
    q = np.arange(N) * CELL - HALF; keep = [LineString(w['pts']).buffer(w['w'] / 2 + 1) for w in ways if not w['br'] and not w['foot'] and w['c'] <= 4]; tree = STRtree(keep); big = [LineString(w['pts']).buffer(w['w'] / 2 + 1) for w in ways if not w['br'] and not w['foot'] and w['c'] <= 3]; G0 = H.copy()
    for poly, soft, *fixed in LEVEL:
        x0, z0, x1, z1 = poly.buffer(CELL * 1.5 + soft).bounds; i = np.flatnonzero((q >= x0) & (q <= x1)); j = np.flatnonzero((q >= z0) & (q <= z1)); xx, zz = np.meshgrid(q[i], q[j]); pt = shapely.points(xx, zz)
        d = shapely.distance(poly, pt); h = G0[np.ix_(j, i)]; y = fixed[0] if fixed else float(np.median(h[d == 0])); near = unary_union([k for k in big if k.distance(poly) < soft + 12 and not (len(fixed) > 1 and k.contains(fixed[1]))] if fixed else [keep[k] for k in tree.query(poly.buffer(soft + 12))]); r = shapely.distance(near, pt) if not near.is_empty else np.full(d.shape, 99.)
        k = np.clip(1 - (d - CELL * 1.45) / soft, 0, 1); k = k * k * (3 - 2 * k); k = np.where(d < CELL * 1.45, 1, k * np.clip(r / 5, 0, 1)); H[np.ix_(j, i)] += (y - H[np.ix_(j, i)]) * k
        log('level', round(y + 0, 2), 'cut and fill up to', round(float(np.abs(h[d == 0] - y).max()), 2))
level()

# bridges: how high the deck has to be, then the ramps up to it
nodepos = {}; adj = defaultdict(list)
for w in ways:
    for k, (nid, p) in enumerate(zip(w['nodes'], w['pts'])):
        nodepos[nid] = p
        if k and not w['br']:
            q = w['nodes'][k - 1]; d = math.dist(p, w['pts'][k - 1]); g = 'rail' if w['c'] == 9 else ('foot' if w['foot'] else 'road')
            adj[nid].append((q, d, g, w)); adj[q].append((nid, d, g, w))
wtree = STRtree([w[0] for w in water])
decks, ramps = [], []
nonbr = [w for w in ways if not w['br']]; ntree = STRtree([LineString(w['pts']) for w in nonbr])
for w in ways:
    if not w['br']: continue
    L = LineString(w['pts']); kind = 'rail' if w['c'] == 9 else ('foot' if w['foot'] else 'road')
    need = -1e9
    for i in wtree.query(L, 'intersects'): need = max(need, water[i][1] + (3.2 if kind != 'foot' and water[i][0].area > 20000 else 1.0))
    for s, sw, k in streams:
        if s.intersects(L): need = max(need, float(hat(*s.intersection(L).centroid.coords[0])[0]) + .9)
    over_rail = False
    for i in ntree.query(L, 'intersects'):
        o = nonbr[i]
        if set(o['nodes']) & set(w['nodes']): continue
        c = LineString(o['pts']).intersection(L).centroid; hy = float(hat(c.x, c.y)[0])
        if o['c'] == 9: need = max(need, hy + 7.2); over_rail = True
        elif kind != 'foot': need = max(need, hy + (4.9 if o['c'] <= 5 else 2.6))
    a, b = w['pts'][0], w['pts'][-1]; ha, hb = float(hat(*a)[0]), float(hat(*b)[0])
    cum = np.concatenate([[0], np.cumsum([math.dist(p, q) for p, q in zip(w['pts'], w['pts'][1:])])]); tot = cum[-1]
    n = max(2, int(tot / 3) + 1); tt = np.linspace(0, tot, n)
    xsn, zsn = np.interp(tt, cum, [p[0] for p in w['pts']]), np.interp(tt, cum, [p[1] for p in w['pts']])
    if kind == 'foot' and over_rail and tot > 50:
        st = 15.0
        y = np.minimum(need, np.minimum(ha + tt / st * (need - ha), hb + (tot - tt) / st * (need - hb)))
        stairs = 1
    else:
        ya, yb = max(ha, need) + .12, max(hb, need) + .12; stairs = 0
        y = ya + (yb - ya) * tt / tot
        if kind == 'foot' and need > ha + 1: y = np.minimum(y, np.minimum(ha + tt * .4, hb + (tot - tt) * .4)) + .05
        else: ramps += [(w['nodes'][0], ya - .12, kind), (w['nodes'][-1], yb - .12, kind)]
    decks.append(dict(k=kind, hw=(w['w'] / 2 + (1.0 if kind == 'road' else .15)) if kind != 'rail' else 2.6, rw=w['w'], pts=np.stack([xsn, y, zsn], 1), st=stairs, name=w['n'], c=w['c'], id=w['id'], need=need))
    log('bridge', w['id'], kind, w['hw'], 'len', round(tot), 'ends', round(ha, 1), round(hb, 1), 'need', round(need, 1))
import heapq
corr = []     # x, z, y, half width
for nid, y0, kind in ramps:
    g = {'rail': .012, 'road': .055, 'foot': .2}[kind]
    best = {nid: 0.0}; pq = [(0.0, nid)]
    while pq:
        d, u = heapq.heappop(pq)
        if d > best[u]: continue
        ux, uz = nodepos[u]
        for v, l, k, ww in adj[u]:
            if k != kind and not (kind == 'road' and k == 'foot' and ww['cross']): continue
            nd = d + l
            if y0 - g * d <= float(hat(ux, uz)[0]) + .05 and d > 0: continue
            vx, vz = nodepos[v]; m = max(1, int(l / 2))
            for t in np.linspace(0, 1, m + 1): corr.append((ux + (vx - ux) * t, uz + (vz - uz) * t, y0 - g * (d + l * t), ww['w'] / 2 + 1.2))
            if nd < best.get(v, 1e9): best[v] = nd; heapq.heappush(pq, (nd, v))
# what passes underneath stays at its level
keep = np.zeros((N, N), bool)
under = [LineString(w['pts']).buffer(w['w'] / 2 + 3) for w in ways if not w['br']]
utree = STRtree(under); du = []
for d in decks:
    L = LineString([(p[0], p[2]) for p in d['pts']])
    inner = LineString([L.interpolate(.12, normalized=True), L.interpolate(.88, normalized=True)]) if L.length > 6 else L
    du += [under[i].intersection(L.buffer(45)) for i in utree.query(inner, 'intersects')]
    c_ = min(6.5, L.length * .3); du.append(LineString([L.interpolate(c_), L.interpolate(L.length - c_)]).buffer(d['hw'] + 6, cap_style='flat'))      # the ends rest on the bank
keep = mask_of(unary_union(du + [w[0].buffer(3) for w in water]))
G = np.full((N, N), -1e9)
for x, z, y, hw in corr:
    R = hw + 2 + max(0, y - float(H[min(N-1, max(0, int((z + HALF) / CELL))), min(N-1, max(0, int((x + HALF) / CELL)))])) * 1.8 + 4
    i0, i1 = max(0, int((z - R + HALF) / CELL)), min(N, int((z + R + HALF) / CELL) + 2)
    j0, j1 = max(0, int((x - R + HALF) / CELL)), min(N, int((x + R + HALF) / CELL) + 2)
    if i0 >= i1 or j0 >= j1: continue
    zz, xx2 = np.meshgrid(np.arange(i0, i1) * CELL - HALF, np.arange(j0, j1) * CELL - HALF, indexing='ij')
    d = np.maximum(0, np.hypot(zz - z, xx2 - x) - hw - 2.2)
    G[i0:i1, j0:j1] = np.maximum(G[i0:i1, j0:j1], y - d / 1.8)
H = np.where(keep, H, np.maximum(H, G))
log('ramps', len(corr))

# ───────────────────────── painted ground: polygons of asphalt, paving, dirt, markings
log('paint')
def buf(w, extra=0): return LineString(w['pts']).buffer(w['w'] / 2 + extra, join_style='round', cap_style='round', quad_segs=5)
gw = [w for w in ways if not w['br'] and w['c'] != 9]
for e in land:
    if e['tags'].get('amenity') == 'parking' or e['tags'].get('amenity') == 'fuel':
        a = area_of(e)
        if a is not None: areas_asph.append(a)
    if e['tags'].get('amenity') == 'marketplace':
        a = area_of(e)
        if a is not None: areas_paved.append(a)
for e in raw_r:
    if e['tags'].get('railway') == 'platform':
        a = area_of(e)
        areas_paved.append(a if a is not None else LineString(geom_line(e)).buffer(1.6))
bld_geo = []
asph = unary_union([buf(w) for w in gw if not w['dirt'] and not w['foot']] + areas_asph)
asph = asph.buffer(2.6, quad_segs=4).buffer(-2.6, quad_segs=4).simplify(.04)
# Pavements that the map leaves out. Photographs show them along every asphalted street of the town: beside both kerbs of the larger streets, beside one kerb of the small ones.
# Their width and which side they run on are our estimate; where the map has a footway near that side of the street, it stays the only one.
TOWN = unary_union([a for a in (area_of(e) for e in land if e['tags'].get('landuse') in ('residential', 'commercial', 'retail', 'industrial', 'education', 'cemetery', 'recreation_ground')) if a is not None] + [Point(-560, 100).buffer(900)]).buffer(30).intersection(Point(-450, 100).buffer(2350))
foot_near = STRtree([LineString(w['pts']) for w in gw if w['foot'] and not w['dirt']]); feet = [LineString(w['pts']) for w in gw if w['foot'] and not w['dirt']]
def pavements():
    raw = [a for a in (area_of(e) for e in raw_b) if a is not None]; bt = STRtree(raw); out = []
    for w in gw:
        if w['foot'] or w['dirt'] or w['c'] > 3 or w['hw'] in ('service', 'track') or (w['c'] == 3 and w['n'] < 0): continue
        L = LineString(w['pts']); wide = 1.55 if w['c'] == 3 else 2.1; e = w['w'] / 2
        for sd in ((1,) if w['c'] == 3 else (1, -1)):
            for s in lines(L.offset_curve(sd * (e + wide / 2)).intersection(TOWN)):
                near = unary_union([feet[k] for k in foot_near.query(s.buffer(8.5))]); s2 = s.difference(near.buffer(8.5)) if not near.is_empty else s
                for q in lines(s2):
                    if q.length < 9: continue
                    g = q.buffer(wide / 2 + .1, cap_style='flat'); hit = [raw[k].buffer(.25) for k in bt.query(g)]; out.append(g.difference(unary_union(hit)) if hit else g)
    log('pavements added', round(sum(g.area for g in out)), 'square metres'); return out
def wider(w): return .3 if w['hw'] == 'footway' and TOWN.contains(Point(w['pts'][0])) else 0      # a mapped footway of the town is some 2.5 m wide
pave = unary_union([buf(w, wider(w)) for w in gw if w['foot'] and not w['dirt']] + areas_paved + pavements()).difference(asph).simplify(.04)
dirt = unary_union([buf(w) for w in gw if w['dirt']]).difference(asph).difference(pave).simplify(.06)
major = [w for w in gw if w['c'] <= 2 and not w['dirt']]
deg = defaultdict(int); arms = defaultdict(list)
for w in gw:
    if w['foot'] or w['hw'] == 'service': continue
    for k, n in enumerate(w['nodes']): deg[n] += 1 if k in (0, len(w['nodes']) - 1) else 2; arms[n].append(w['w'])
junc = unary_union([Point(nodepos[n]).buffer(max(arms[n]) * .5 + 3.5) for n, d in deg.items() if d >= 3])
marks = []
crossings = []
way_at = defaultdict(list)
for w in gw:
    if w['c'] <= 4 and not w['foot']:
        for k, n in enumerate(w['nodes']): way_at[n].append((w, k))
for e in raw_n:
    if e['tags'].get('highway') == 'crossing' and e['tags'].get('crossing') not in ('unmarked', 'no') and e['id'] in way_at:
        w, k = min(way_at[e['id']], key=lambda q: q[0]['c'])
        if w['dirt']: continue
        a = w['pts'][max(0, k - 1)]; b = w['pts'][min(len(w['pts']) - 1, k + 1)]; L = math.dist(a, b) or 1
        crossings.append((*nodepos[e['id']], (b[0] - a[0]) / L, (b[1] - a[1]) / L, w['w'], w['c']))
def quad(cx, cz, ux, uz, hl, hw):
    return Polygon([(cx + ux * hl * a - uz * hw * b, cz + uz * hl * a + ux * hw * b) for a, b in ((1, 1), (1, -1), (-1, -1), (-1, 1))])
cross_zone = []
for cx, cz, ux, uz, w, c in crossings:
    n = max(3, int(w / .95)); cross_zone.append(quad(cx, cz, ux, uz, 3.4, w / 2 + 1))
    for i in range(n): marks.append(quad(cx + -uz * ((i + .5) * w / n - w / 2), cz + ux * ((i + .5) * w / n - w / 2), ux, uz, 1.75, .24))
nomark = unary_union(cross_zone + [junc])
# a line runs on through a way's end, so join ways of one road first
for c in (0, 1, 2):
    m = linemerge(unary_union([LineString(w['pts']) for w in major if w['c'] == c and not w['one']]))
    for L in lines(m):
        for s in lines(L.difference(nomark)):
            t = 1.0
            while t + 3 < s.length:
                p, q = s.interpolate(t), s.interpolate(t + 3); marks.append(LineString([p, q]).buffer(.065, cap_style='flat')); t += 9 if c else 7
edge = [L for w in major if w['c'] == 0 for L in [LineString(w['pts'])]]
em = linemerge(unary_union(edge))
for L in lines(em):
    for sd in (3.75, -3.75):
        for s in lines(L.offset_curve(sd).difference(nomark)):
            if s.length > 5: marks.append(s.buffer(.06, cap_style='flat'))
marks = [q for q in marks if q.within(WORLD)]
log('marks', len(marks), 'crossings', len(crossings))

class Bin:
    def __init__(s): s.parts = []; s.meta = {}; s.off = 0
    def add(s, name, arr):
        b = arr.tobytes(); s.meta[name] = [str(arr.dtype), s.off, arr.size]
        b += b'\0' * (-len(b) % 4); s.parts.append(b); s.off += len(b)
B = Bin()
def chunk_tris(geoms, tag):
    """Triangles of the polygons, cut by chunk; uint16 in 1/100 m from the chunk's corner."""
    V, starts = [], [0]
    tree = STRtree(geoms)
    for cz in range(NCH):
        for cx in range(NCH):
            bx = box(cx * CH - HALF, cz * CH - HALF, (cx + 1) * CH - HALF, (cz + 1) * CH - HALF)
            for i in tree.query(bx, 'intersects'):
                g = geoms[i]
                for p in polys(g if bx.contains(g) else g.intersection(bx)):
                    if p.area < .02: continue
                    rings = [np.asarray(p.exterior.coords)[:-1]] + [np.asarray(r.coords)[:-1] for r in p.interiors]
                    v = np.concatenate(rings); ends = np.cumsum([len(r) for r in rings]).astype(np.uint32)
                    idx = earcut.triangulate_float64(v, ends)
                    V.append(np.clip(np.round((v[idx] - [bx.bounds[0], bx.bounds[1]]) * 100), 0, 65535).astype(np.uint16))
            starts.append(starts[-1] + sum(len(q) for q in V[starts_n[0]:]))
            starts_n[0] = len(V)
    B.add(tag, np.concatenate(V).ravel()); B.add(tag + '_s', np.array(starts, np.uint32)); log(tag, starts[-1] // 3, 'triangles')
starts_n = [0]
def split(g):   # big unions first cut into chunks so that each query stays small
    out = []
    for p in polys(g):
        if p.length < 2000: out.append(p); continue
        x0, z0, x1, z1 = p.bounds; shapely.prepare(p)
        for cx in range(int((x0 + HALF) // CH), int((x1 + HALF) // CH) + 1):
            for cz in range(int((z0 + HALF) // CH), int((z1 + HALF) // CH) + 1):
                out += polys(p.intersection(box(cx * CH - HALF, cz * CH - HALF, (cx + 1) * CH - HALF, (cz + 1) * CH - HALF)))
    return out
for g, tag in ((asph, 'asph'), (pave, 'pave'), (dirt, 'dirt')):
    starts_n[0] = 0; chunk_tris(split(g.intersection(WORLD)), tag)
starts_n[0] = 0; chunk_tris(marks, 'mark')

# kerbs where there are pavements
kz = pave.buffer(9)
kerb = asph.boundary.intersection(kz).difference(unary_union([buf(w, .6) for w in gw if w['foot'] or w['dirt']])).difference(unary_union(cross_zone)).intersection(WORLD)
kerb = [k.simplify(.05) for k in lines(linemerge(kerb) if kerb.geom_type != 'LineString' else kerb) if k.length > 1.5]
log('kerb', round(sum(k.length for k in kerb)), 'm')

# ───────────────────────── buildings
log('buildings')
roadlines = [LineString(w['pts']) for w in gw if w['c'] <= 4 and not w['foot']]; rtree = STRtree(roadlines)
resid = unary_union([a for a in (area_of(e) for e in land if e['tags'].get('landuse') in ('residential', 'allotments')) if a is not None])
indus = unary_union([a for a in (area_of(e) for e in land if e['tags'].get('landuse') in ('industrial', 'commercial', 'garages', 'farmyard', 'railway')) if a is not None])
shapely.prepare(resid); shapely.prepare(indus)
T = dict(house=0, flats=1, garage=2, industrial=3, shed=4, public=5, church=6, retail=7, canopy=8, site=9, station=10)
def rects_of(poly):
    """Splits a footprint into rectangles along its main axis: [cx, cz, half length, half width, angle] with the length along the angle."""
    mr = poly.minimum_rotated_rectangle
    if mr.geom_type != 'Polygon': return None, 0
    c = np.asarray(mr.exterior.coords); e0, e1 = c[1] - c[0], c[2] - c[1]
    ang = math.atan2(*(e0 if np.hypot(*e0) >= np.hypot(*e1) else e1)[::-1])
    o = poly.centroid; q = affinity.rotate(poly, -ang, origin=o, use_radians=True); fill = poly.area / mr.area
    x0, y0, x1, y1 = q.bounds
    def out(x0, y0, x1, y1):
        cx, cy, lx, ly = (x0 + x1) / 2 - o.x, (y0 + y1) / 2 - o.y, (x1 - x0) / 2, (y1 - y0) / 2; s, k = math.sin(ang), math.cos(ang)
        r = [o.x + cx * k - cy * s, o.y + cx * s + cy * k, lx, ly, ang]
        return r if lx >= ly else [r[0], r[1], ly, lx, ang + math.pi / 2]
    if fill > .9: return [out(x0, y0, x1, y1)], fill
    pts = np.asarray(q.exterior.coords)
    def snap(v, tol=.7):
        v = np.sort(v); g = [[v[0]]]
        for a in v[1:]: (g[-1].append(a) if a - g[-1][-1] < tol else g.append([a]))
        return [float(np.mean(k)) for k in g]
    X, Y = snap(pts[:, 0]), snap(pts[:, 1])
    if len(X) > 12 or len(Y) > 12 or len(X) < 2 or len(Y) < 2: return None, fill
    occ = np.array([[q.intersection(box(X[i], Y[j], X[i+1], Y[j+1])).area > .55 * (X[i+1]-X[i]) * (Y[j+1]-Y[j]) for j in range(len(Y)-1)] for i in range(len(X)-1)])
    got = sum((X[i+1]-X[i]) * (Y[j+1]-Y[j]) for i in range(len(X)-1) for j in range(len(Y)-1) if occ[i, j])
    if abs(got - poly.area) > .22 * poly.area: return None, fill
    left = occ.copy(); res = []
    while left.any() and len(res) < 5:
        best = None
        for i in range(left.shape[0]):
            for j in range(left.shape[1]):
                if not left[i, j]: continue
                for a in range(i, left.shape[0]):
                    if not occ[a, j]: break
                    for b in range(j, left.shape[1]):
                        if not occ[i:a+1, j:b+1].all(): break
                        ar = (X[a+1]-X[i]) * (Y[b+1]-Y[j]); nw = left[i:a+1, j:b+1].mean()
                        if best is None or ar * nw > best[0]: best = (ar * nw, i, j, a, b)
        _, i, j, a, b = best; left[i:a+1, j:b+1] = False; res.append(out(X[i], Y[j], X[a+1], Y[b+1]))
    return res, fill
blds, bpoly, seenb = [], [], set()
streets_ix = {}
street_buf = [LineString(w['pts']).buffer(w['w'] / 2 + .5) for w in gw if w['c'] <= 4 and not w['foot'] and w['hw'] != 'track']; street_tree = STRtree(street_buf); trimmed = 0
for e in raw_b:
    if (e['type'], e['id']) in seenb: continue
    seenb.add((e['type'], e['id'])); t = e['tags']; g = area_of(e)
    if g is None or g.is_empty: continue
    g = max(polys(g), key=lambda p: p.area, default=None)
    if g is None or g.area < 6 or not WORLD.contains(g.centroid): continue
    over = [street_buf[i] for i in street_tree.query(g, 'intersects')]
    if over:      # drawn a little over the street: the wall steps back
        c_ = max(polys(g.difference(unary_union(over)).buffer(-.4).buffer(.4, join_style='mitre')), key=lambda p: p.area, default=None)
        if c_ is not None and c_.area > .7 * g.area: g = c_; trimmed += 1
    g = shapely.geometry.polygon.orient(Polygon(g.exterior).simplify(.18), 1.0)
    if len(g.exterior.coords) < 4: continue
    k, A, c = t.get('building'), g.area, g.centroid
    if k in ('bridge', 'no'): continue
    lv = t.get('building:levels'); lv = int(float(lv)) if lv and lv.replace('.', '').isdigit() else 0
    inR, inI = resid.contains(c), indus.contains(c)
    am = t.get('amenity')
    if k == 'church' or am == 'place_of_worship': ty = 'church'
    elif k == 'train_station': ty = 'station'
    elif k == 'construction': ty = 'site' if A > 400 else 'house'
    elif k == 'roof': ty = 'canopy'
    elif k in ('garage', 'garages') : ty = 'garage'
    elif k in ('shed', 'gazebo', 'guardhouse', 'service', 'transformer_tower'): ty = 'shed'
    elif k in ('industrial', 'warehouse', 'manufacture'): ty = 'industrial'
    elif k == 'apartments' or (lv >= 3 and k in ('yes', 'residential', 'dormitory')): ty = 'flats' if k != 'dormitory' else 'flats'
    elif k in ('retail', 'commercial') or t.get('shop'): ty = 'retail'
    elif k in ('hospital', 'school', 'kindergarten', 'civic', 'public', 'dormitory') or am or t.get('office'): ty = 'public'
    elif k in ('house', 'detached'): ty = 'house' if A > 28 else 'shed'
    elif A < 34: ty = 'shed'
    elif inI: ty = 'industrial' if A > 160 else 'garage'
    elif A > 420: ty = 'public' if inR or lv >= 2 else 'industrial'
    elif A > 260 and lv <= 1 and not t.get('addr:housenumber'): ty = 'public' if inR else 'industrial'
    elif t.get('addr:housenumber') or A >= 52: ty = 'house'
    else: ty = 'shed'
    if not lv: lv = {'flats': 5, 'public': 2 if A > 500 else 1}.get(ty, 1)
    r = rnd(e['id'])
    h = {'house': 2.85 * lv + .55 + .3 * r, 'flats': 2.85 * lv + 1.5, 'garage': 2.7, 'industrial': 5.2 + 2.2 * r if A > 300 else 3.8, 'shed': 2.2 + .4 * r, 'public': 3.4 * lv + .9,
         'church': 7, 'retail': 3.9 * max(1, lv), 'canopy': 4.4 if A > 60 else 2.7, 'site': 3.1 * max(lv, 2), 'station': 6.4}[ty]
    try: h = float(t['height'])
    except (KeyError, ValueError): pass
    rc, fill = rects_of(g)
    pitched = ty in ('house', 'shed', 'church') or (ty in ('public', 'garage', 'retail', 'flats') and lv <= 2 and A < 700 and r < .72 and ty != 'garage') or ty == 'station'
    if lv >= 3 or rc is None: pitched = pitched and rc is not None and lv < 3
    cc = np.asarray(g.exterior.coords)
    ys_ = hat(cc[:, 0], cc[:, 1])
    # the side towards the street
    ri = rtree.nearest(c); near = shapely.ops.nearest_points(roadlines[ri], c)[0]; dx, dz = near.x - c.x, near.y - c.y; dl = math.hypot(dx, dz) or 1
    bi, bs = 0, -9
    for i in range(len(cc) - 1):
        ex, ez = cc[i + 1] - cc[i]; L = math.hypot(ex, ez)
        if L < 2: continue
        s = (ez * dx - ex * dz) / L / dl + min(L, 14) * .03
        if s > bs: bs, bi = s, i
    st = t.get('addr:street'); 
    sid = name_id({'name': st}) if st else -1
    blds.append(dict(id=e['id'], t=T[ty], l=max(1, lv), h=round(h, 2), y=round(float(ys_.min()), 2), y1=round(float(ys_.max()), 2), p=[int(round(v * 100)) for v in cc[:-1].ravel()],
                     r=[[round(v, 2) for v in q[:4]] + [round(q[4], 4)] for q in rc] if pitched and rc else 0, f=bi, s=sid, n=t.get('addr:housenumber', ''),
                     nm=t.get('name', ''), rd=round(dl, 1), hw=0))
    bpoly.append(g)
btree = STRtree(bpoly)
from collections import Counter
log(trimmed, 'walls moved off the street;', len(blds), 'buildings', Counter(b['t'] for b in blds))

# ───────────────────────── points of interest: signs, monuments, stops
KIND = {'shop', 'amenity', 'office', 'tourism', 'historic', 'leisure', 'craft'}
pois = []
SK = {'post_box', 'bench', 'waste_basket', 'recycling', 'parking', 'parking_entrance', 'vending_machine', 'waste_disposal', 'shelter', 'hunting_stand', 'toilets', 'telephone', 'drinking_water', 'playground', 'pitch', 'picnic_table', 'fountain', 'clock'}
for e in raw_n:
    t = e['tags']; x, z = P(e['lon'], e['lat'])
    if abs(x) > HALF - 5 or abs(z) > HALF - 5: continue
    k = next((f'{q}={t[q]}' for q in ('historic', 'tourism', 'shop', 'amenity', 'office', 'craft', 'leisure') if q in t), None)
    if not k: 
        if t.get('highway') == 'bus_stop': k = 'highway=bus_stop'
        elif t.get('natural') == 'tree': k = 'natural=tree'
        elif t.get('man_made') in ('water_tower', 'tower', 'mast', 'chimney', 'flagpole'): k = 'man_made=' + t['man_made']
        elif t.get('railway') in ('level_crossing', 'signal'): k = 'railway=' + t['railway']
        else: continue
    pois.append(dict(k=k, x=round(x, 2), z=round(z, 2), n=t.get('name', ''), ru=t.get('name:ru', ''), d=t.get('inscription', '')))
signs = []
for b in blds:
    if b['nm'] and b['t'] in (T['retail'], T['public'], T['station'], T['flats'], T['house'], T['industrial']): signs.append([blds.index(b), b['f'], b['nm']])
for q in pois:
    k, v = q['k'].split('=')
    if not q['n'] or k not in ('shop', 'amenity', 'office', 'craft') or v in SK: continue
    pt = Point(q['x'], q['z']); i = int(btree.nearest(pt))
    if bpoly[i].distance(pt) > 14: continue
    cc = np.asarray(bpoly[i].exterior.coords); best = None
    for j in range(len(cc) - 1):
        L = LineString(cc[j:j + 2])
        if L.length < 2.5: continue
        m = L.centroid; d = L.distance(pt) + .15 * roadlines[int(rtree.nearest(m))].distance(m)
        if best is None or d < best[0]: best = (d, j, L.project(pt) / L.length)
    if best: signs.append([i, best[1], q['n'], round(min(.85, max(.15, best[2])), 2)])
log(len(pois), 'pois', len(signs), 'signs')

# ───────────────────────── fences along the private plots
houses = [i for i, b in enumerate(blds) if b['t'] == 0]; hc = np.array([[bpoly[i].centroid.x, bpoly[i].centroid.y] for i in houses]); hkd = cKDTree(hc)
allroad = unary_union([asph, dirt, pave]); hard = unary_union([allroad.buffer(.4), unary_union(bpoly).buffer(.7), wat.buffer(1), unary_union(raillines).buffer(4)])
fence = []      # style, seed, points
fzone = resid.buffer(3)
fl = []
for w in gw:
    if w['foot'] or w['c'] > 4 or w['hw'] in ('service', 'primary'): continue
    L = LineString(w['pts']).intersection(WORLD)
    for sd in (1, -1):
        for q in lines(L): 
            o = q.offset_curve(sd * (w['w'] / 2 + 3.1))
            for s in lines(o): fl.append(s)
fl = unary_union(fl).intersection(fzone).difference(hard).difference(junc)
fl = linemerge(fl) if fl.geom_type != 'LineString' else fl
gates = 0
for s in lines(fl):
    if s.length < 5: continue
    n = max(1, int(s.length / 1.5)); ts = (np.arange(n) + .5) / n * s.length
    pm = np.array([s.interpolate(t).coords[0] for t in ts]); d, ix = hkd.query(pm)
    a = 0
    while a < n:
        b = a
        while b + 1 < n and ix[b + 1] == ix[a]: b += 1
        if d[a:b + 1].min() < 26:
            h = houses[ix[a]]; t0, t1 = a / n * s.length, (b + 1) / n * s.length; sid = blds[h]['id']
            style = [0, 0, 1, 1, 2, 3, 4][seed(sid, 'f') % 7]
            seg = shapely.ops.substring(s, t0, t1)
            if t1 - t0 > 9:     # a gate wide enough for a car
                g0 = t0 + (t1 - t0) * (.15 + .5 * rnd(sid, 'g'))
                for u, v, gt in ((t0, g0, 0), (g0, g0 + 3.4, 1), (g0 + 3.4, t1, 0)):
                    if v - u > .5: fence.append((style + (8 if gt else 0), sid, shapely.ops.substring(s, u, v).simplify(.05)))
                gates += 1
            else: fence.append((style, sid, seg.simplify(.05)))
        a = b + 1
for e in raw_r:
    if e['tags'].get('barrier') in ('fence', 'wall', 'hedge') and e['type'] == 'way':
        for q in lines(LineString(geom_line(e)).intersection(WORLD).difference(allroad)):
            if q.length > 1: fence.append(({'fence': 5, 'wall': 6, 'hedge': 7}[e['tags']['barrier']], e['id'], q.simplify(.05)))
log('fences', len(fence), round(sum(f[2].length for f in fence)), 'm')

# ───────────────────────── parked cars: in rows on the car parks, and behind some gates
parked = []
for e in land:
    if e['tags'].get('amenity') != 'parking': continue
    a = area_of(e)
    if a is None or a.area < 40 or not WORLD.contains(a): continue
    mr, _ = rects_of(a.minimum_rotated_rectangle); cx, cz, hl, hw, an = mr[0]; ux, uz = math.cos(an), math.sin(an)
    rows = [0] if hw < 5 else [-hw + 2.7, hw - 2.7] if hw < 13 else list(np.arange(-hw + 2.7, hw - 2, 8.2))
    for r in rows:
        for t in np.arange(-hl + 1.6, hl - 1, 2.8):
            x, z = cx + ux * t - uz * r, cz + uz * t + ux * r; sd = seed(f'{x:.1f}{z:.1f}')
            if sd % 100 < 46 and a.contains(Point(x, z).buffer(1.7)): parked.append([round(x, 2), round(z, 2), round(math.atan2(ux, -uz) + (math.pi if sd % 3 == 0 else 0), 3), sd % 9973])
for st, sid, l in fence:
    if st < 8 or rnd(sid, 'car') > .2 or l.length < 3: continue
    c = l.interpolate(.5, normalized=True); (ax, az), (bx, bz) = l.coords[0], l.coords[-1]; L = math.dist((ax, az), (bx, bz)); nx, nz = -(bz - az) / L, (bx - ax) / L
    h = min((hc[k] for k in hkd.query((c.x, c.y), 2)[1]), key=lambda q: math.dist(q, (c.x, c.y)))
    if (h[0] - c.x) * nx + (h[1] - c.y) * nz < 0: nx, nz = -nx, -nz
    x, z = c.x + nx * 4, c.y + nz * 4
    if bpoly[int(btree.nearest(Point(x, z)))].distance(Point(x, z)) > 2.6: parked.append([round(x, 2), round(z, 2), round(math.atan2(nz, nx), 3), sid % 9973])
carway = [(LineString(w['pts']).buffer(w['w'] / 2 - (.5 if w['c'] == 4 else 0))) for w in ways if w['c'] <= 5 and not w['foot']]; ct = STRtree(carway); n0 = len(parked)
def clear_car(c):
    b = LineString([(c[0] - math.cos(c[2]) * 1.3, c[1] - math.sin(c[2]) * 1.3), (c[0] + math.cos(c[2]) * 1.3, c[1] + math.sin(c[2]) * 1.3)]).buffer(.95); return not len(ct.query(b, 'intersects'))
parked = [c for c in parked if clear_car(c)]; log('parked cars', len(parked), 'and', n0 - len(parked), 'that stood in the way')

# ───────────────────────── trees
log('trees')
rng = np.random.default_rng(7)
def tagged(**kw): return [(e, a) for e in land for a in [area_of(e)] if a is not None and any(e['tags'].get(k) in v for k, v in kw.items())]
woods = tagged(natural=('wood',), landuse=('forest',)); scrub = tagged(natural=('scrub',), landuse=('orchard',)); parks = tagged(leisure=('park', 'garden'), landuse=('cemetery', 'recreation_ground', 'religious'))
RES = 1; M = SIZE // RES       # occupancy: what no tree may stand on
def rast(geoms, val=1, n=M):
    im = Image.new('L', (n, n)); d = ImageDraw.Draw(im); s = n / SIZE
    for g in geoms:
        for p in polys(g):
            d.polygon([((x + HALF) * s, (z + HALF) * s) for x, z in p.exterior.coords], fill=val)
            for r in p.interiors:
                if Polygon(r).area > 30: d.polygon([((x + HALF) * s, (z + HALF) * s) for x, z in r.coords], fill=0)
    return np.asarray(im)
powerl = [LineString(geom_line(e)) for e in raw_r if e['tags'].get('power') == 'line']
block = (rast([asph.buffer(1.3), dirt.buffer(.8)]) | rast([pave.buffer(.7)]) | rast([wat.buffer(1.2)]) | rast([g.buffer(2.0) for g in bpoly]) | rast([r.buffer(4.5) for r in raillines])
         | rast([l.buffer(11) for l in powerl]) | rast([s[0].buffer(2) for s in streams]) | rast([LineString([(p[0], p[2]) for p in d['pts']]).buffer(d['hw'] + 3) for d in decks]) | rast([Point(c[0], c[1]).buffer(3.2) for c in parked]) | rast([f[2].buffer(.6) for f in fence]))
def free(x, z):
    i, j = np.clip(((z + HALF) / RES).astype(int), 0, M - 1), np.clip(((x + HALF) / RES).astype(int), 0, M - 1); return block[i, j] == 0
trees = []      # x, z, species, scale
SP = dict(pine=0, birch=1, linden=2, maple=3, spruce=4, apple=5, willow=6, bush=7, poplar=8); TALL = np.array([19, 15, 14, 13, 18, 5.2, 10, 2.4, 20])       # as in trees.ts
# Every crown top on the canopy map is a tree of that height, in its real place.
CM1 = np.asarray(Image.open(f'{ROOT}/data/geo/canopy.png')).astype(np.float32)
def shift():      # the picture and the map may lie a few metres apart: roads and roofs must come out bare
    on = [(x, z) for w in gw if w['c'] <= 3 for q in lines(LineString(w['pts']).intersection(WORLD.buffer(-20))) for x, z in (q.interpolate(t).coords[0] for t in np.arange(0, q.length, 6))] + [(g.centroid.x, g.centroid.y) for g in bpoly if WORLD.buffer(-20).contains(g.centroid)]
    on = np.array(on); f = lambda a, b: np.minimum(CM1[(on[:, 1] + HALF + b).astype(int), (on[:, 0] + HALF + a).astype(int)], 12).mean()
    r = min((f(a, b), a, b) for a in range(-8, 9) for b in range(-8, 9)); log('canopy lies', r[1:], 'm off the map; crowns over roads', round(f(0, 0), 2), 'then', round(r[0], 2)); return r[1:]
sx, sz = shift(); CM1 = np.roll(CM1, (-sz, -sx), (0, 1)); sm = ndimage.gaussian_filter(CM1, .8) + np.random.default_rng(3).random(CM1.shape, np.float32) * .02
top = np.zeros(CM1.shape, bool)
for lo, hi, win in ((2.5, 7, 3), (7, 13, 5), (13, 60, 7)): top |= (sm == ndimage.maximum_filter(sm, win)) & (CM1 >= lo) & (CM1 < hi)
zi, xi = np.nonzero(top); X, Zz, HT = xi + .5 - HALF, zi + .5 - HALF, CM1[zi, xi]; X = X + rng.uniform(-.4, .4, X.size); Zz = Zz + rng.uniform(-.4, .4, X.size)
q_ = np.arange(-HALF + 4, HALF - 4, 6.2); fx, fz = (v.ravel() for v in np.meshgrid(q_, q_)); fx, fz = fx + rng.uniform(-2.6, 2.6, fx.size), fz + rng.uniform(-2.6, 2.6, fz.size)      # in closed woods crowns merge: fill between the tops
fh = ndimage.minimum_filter(CM1, 5)[(fz + HALF).astype(int), (fx + HALF).astype(int)]; k_ = fh > 5; k_[k_] = cKDTree(np.column_stack([X, Zz])).query(np.column_stack([fx[k_], fz[k_]]))[0] > 4.2; X, Zz, HT = np.concatenate([X, fx[k_]]), np.concatenate([Zz, fz[k_]]), np.concatenate([HT, fh[k_] + 1])
ok = (np.abs(X) < HALF - 3) & (np.abs(Zz) < HALF - 3); X, Zz, HT = X[ok], Zz[ok], HT[ok]
bad = ~free(X, Zz)
for r_ in (1.5, 3):      # a crown over the road has its trunk beside it
    for a_ in np.arange(0, 6.2, .785):
        nx_, nz_ = np.clip(X + math.cos(a_) * r_, -HALF + 3, HALF - 3), np.clip(Zz + math.sin(a_) * r_, -HALF + 3, HALF - 3); moved = bad & free(nx_, nz_); X, Zz, bad = np.where(moved, nx_, X), np.where(moved, nz_, Zz), bad & ~moved
ok = free(X, Zz); X, Zz, HT = X[ok], Zz[ok], HT[ok]; at1 = lambda m: m[(Zz + HALF).astype(int), (X + HALF).astype(int)]
wood_id = np.zeros((M, M), np.uint16)
im = Image.fromarray(wood_id.astype(np.int32), 'I'); d_ = ImageDraw.Draw(im)
for i, (e, a) in enumerate(woods):
    for p in polys(a): d_.polygon([(x + HALF, z + HALF) for x, z in p.exterior.coords], fill=i + 1)
wid = at1(np.asarray(im)); town_ = at1(rast([resid.buffer(15)] + [a for _, a in parks])) == 1; wet_ = at1(rast([wat.buffer(35)] + [s_[0].buffer(18) for s_ in streams])) == 1; rl = at1(rast([r.buffer(45) for r in raillines])) == 1; orch = at1(rast([a for e, a in scrub if e['tags'].get('landuse') == 'orchard'])) == 1
sp = np.zeros(X.size, int); u = rng.random(X.size); clump = np.array([rnd(int(q), 'c') for q in range(20011)])[((np.floor(X / 70).astype(int) * 7919 + np.floor(Zz / 70).astype(int) * 104729) % 20011)]
def pick(mask, mix):
    k, p = zip(*mix.items()); c = np.cumsum(p) / sum(p); sp[mask] = np.array([SP[q] for q in k])[np.minimum(np.searchsorted(c, u[mask]), len(k) - 1)]
rest = wid == 0
pick(rest & (clump < .5), dict(birch=6, maple=2, willow=1, linden=1)); pick(rest & (clump >= .5), dict(linden=3, maple=4, birch=2, poplar=.6)); pick(rest & rl & (clump < .35), dict(spruce=5, birch=1)); pick(rest & rl & (clump > .7), dict(poplar=4, maple=2)); pick(rest & wet_, dict(willow=5, birch=2.5, maple=1))
pick(rest & town_, dict(linden=3, maple=3, birch=3, spruce=1.4, poplar=.3)); pick(rest & town_ & (HT < 6.5), dict(apple=8, birch=.6, spruce=.6)); pick(orch, dict(apple=1))
for i, (e, a) in enumerate(woods):
    m = wid == i + 1
    if not m.any(): continue
    lt = e['tags'].get('leaf_type'); r = rnd(e['id']); wet = wet_[m].mean() > .4
    pick(m, dict(birch=4, maple=2, linden=2, willow=1) if lt == 'broadleaved' or (lt is None and wet) else dict(pine=8, birch=1.6, spruce=1.2) if lt == 'needleleaved' or r < .7 else dict(pine=4, birch=4, spruce=2, maple=1))
young = (wid > 0) & (HT < 7); pick(young & (clump < .6), dict(pine=3, spruce=2, birch=2)); sp[(HT < 3.4) & ~orch] = SP['bush']
trees.append(np.column_stack([X, Zz, sp, np.clip(HT * 1.06 / TALL[sp], .3, 2.0)]))
log('tops on the canopy map', len(X), 'inside woods', int((wid > 0).sum()))
# what is too low for the map to show: young apples and bushes in the gardens, bushes on the shores
g = []
for (x, z), i in zip(hc, houses):
    for k in range(1 + seed(i) % 3):
        a, r = rng.uniform(0, 2 * math.pi), rng.uniform(8, 20); g.append((x + math.cos(a) * r, z + math.sin(a) * r, rng.choice([5, 7, 7]), rng.uniform(.5, .8)))
for comp, lvl in water:
    if comp.area < 900: continue
    r = comp.buffer(4).exterior
    for t in np.arange(0, r.length, 13):
        if rng.random() < .33: p = r.interpolate(t); g.append((p.x + rng.uniform(-2, 5), p.y + rng.uniform(-2, 5), 7, rng.uniform(.6, 1.1)))
g = np.array(g); g = g[(np.abs(g[:, 0]) < HALF - 3) & (np.abs(g[:, 1]) < HALF - 3)]; trees.append(g)
tr = np.concatenate(trees); tr = tr[free(tr[:, 0], tr[:, 1])]
kd = cKDTree(tr[:, :2]); drop = np.zeros(len(tr), bool)
for a, b in sorted(kd.query_pairs(2.6)):
    if not drop[a]: drop[b] = True
tr = tr[~drop]; ci = ((tr[:, 1] + HALF) // CH).astype(int) * NCH + ((tr[:, 0] + HALF) // CH).astype(int); o = np.argsort(ci, kind='stable'); tr, ci = tr[o], ci[o]
# last word: no trunk on any road, path or rail, nor against a wall, measured exactly
pt_ = STRtree(shapely.points(tr[:, :2])); off = np.zeros(len(tr), bool)
for w in ways: off[pt_.query(LineString(w['pts']).buffer(w['w'] / 2 + (2.6 if w['c'] == 9 else 1.1 if w['c'] <= 4 else .55)), 'contains')] = True
for g_ in polys(unary_union([asph, dirt, pave])): off[pt_.query(g_.buffer(.7), 'contains')] = True
for g_ in bpoly: off[pt_.query(g_.buffer(1.3), 'contains')] = True
log('taken off roads and walls', int(off.sum())); tr, ci = tr[~off], ci[~off]
log(len(tr), 'trees', np.bincount(tr[:, 2].astype(int)))
ty = np.round(hat(tr[:, 0], tr[:, 1]) * 50 - HMIN * 50 + 1000).astype(np.uint16)
B.add('tree_p', np.stack([np.round((tr[:, 0] + HALF) * 8), np.round((tr[:, 1] + HALF) * 8), ty], 1).astype(np.uint16).ravel())
B.add('tree_k', np.stack([tr[:, 2], tr[:, 3] * 100], 1).astype(np.uint8).ravel())
B.add('tree_s', np.searchsorted(ci, np.arange(NCH * NCH + 1)).astype(np.uint32))

# ───────────────────────── ground kinds: forest floor, field, bare ground, reeds
log('ground')
Q = 4096
def R4(gs): return Image.fromarray(rast(gs, 255, Q * 2)).resize((Q, Q), Image.BOX)
PEACE = Polygon([(-1084, -236), (-1050, -275), (-1030, -312), (-975, -330), (-900, -262), (-840, -262), (-712, -186), (-812, 10), (-868, 98), (-895, 112), (-1074, 112)])      # the Park of Peace and Creation: laid out as lawns after the map was drawn
farm = [a.difference(PEACE) for _, a in tagged(landuse=('farmland', 'allotments'))]; bare = [a for _, a in tagged(landuse=('industrial', 'garages', 'construction', 'quarry', 'railway'), natural=('sand', 'beach'))] + [r.buffer(5) for r in raillines]
forest = [a for _, a in woods]; pitch = [a for _, a in tagged(leisure=('pitch', 'playground'))]
f_, a_, b_ = (np.asarray(R4(g)).astype(np.float32) for g in (forest, farm, bare))
b_ = np.maximum(b_, np.asarray(R4([g.buffer(1.2) for g in bpoly])).astype(np.float32) * .8)
f_ = ndimage.gaussian_filter(f_, 1.6); a_ = ndimage.gaussian_filter(a_, .8); b_ = ndimage.gaussian_filter(b_, 1.5)
Image.fromarray(np.stack([f_, a_, b_], -1).clip(0, 255).astype(np.uint8)).save(f'{OUT}/ground.webp', quality=82, method=6)

# ───────────────────────── the rest of the binary
hq = np.round((H - HMIN) * 50 + 1000).astype(np.int32); hd = hq.copy(); hd[:, 1:] = hq[:, 1:] - hq[:, :-1]
B.add('height', hd.astype(np.int16).ravel())
V, S = [], []
for comp, lvl in water:
    for p in polys(comp.buffer(5 if comp.area > 3000 else 2.5).simplify(.4)):
        rings = [np.asarray(p.exterior.coords)[:-1]] + [np.asarray(r.coords)[:-1] for r in p.interiors]; v = np.concatenate(rings)
        idx = earcut.triangulate_float64(v, np.cumsum([len(r) for r in rings]).astype(np.uint32)); q = v[idx]
        V.append(np.column_stack([q[:, 0], np.full(len(q), lvl - HMIN), q[:, 1]]))
B.add('water', np.concatenate(V).astype(np.float32).ravel())
def r2(a): return [round(float(v), 2) for v in np.asarray(a).ravel()]
nid = {}; nodes = []
def nix(n):
    if n not in nid: nid[n] = len(nodes) // 2; nodes.extend([int(round(nodepos[n][0] * 100)), int(round(nodepos[n][1] * 100))])
    return nid[n]
way_out = [[w['c'], w['n'], round(w['w'], 1), int(w['one']) | int(w['dirt']) << 1 | int(w['br']) << 2 | int(bool(w.get('el'))) << 3 | int(bool(w.get('main'))) << 4 | int(w['cross']) << 5, [nix(n) for n in w['nodes']]] for w in ways]
power = [dict(k=e['tags']['power'], p=r2(geom_line(e))) for e in raw_r if e['tags'].get('power') in ('line', 'minor_line')]
plat = [r2(np.asarray((a if a is not None else LineString(geom_line(e)).buffer(1.6)).exterior.coords)[:-1]) for e in raw_r if e['tags'].get('railway') == 'platform' for a in [area_of(e)]]
places = []
for e in raw_n:
    if e['tags'].get('place') in ('town', 'village', 'hamlet', 'suburb', 'neighbourhood'): places.append([e['tags']['name'], e['tags'].get('name:ru', ''), *map(round, P(e['lon'], e['lat'])), e['tags']['place']])
town = max(polys(next(area_of(e) for e in land if e['type'] == 'relation' and e['id'] == 6722620)), key=lambda p: p.area)
zones = [[e['tags']['name'], *[round(v) for v in P(e['bounds']['minlon'], e['bounds']['maxlat'])], *[round(v) for v in P(e['bounds']['maxlon'], e['bounds']['minlat'])]] for e, a in tagged(leisure=('park',)) if e['tags'].get('name')]
def ring(g, tol): return [[int(v) for v in np.round(np.asarray(p.simplify(tol).exterior.coords)).ravel()] for p in polys(g.intersection(WORLD)) if p.area > 400]
mp = dict(water=ring(wat, 1.5), wood=ring(unary_union(forest), 5), park=ring(unary_union([a for _, a in parks]), 4))
for d in decks: d['pts'] = r2(d['pts'] - [0, HMIN, 0]); d['need'] = round(d['need'] - HMIN, 2); d['hw'] = round(d['hw'], 2)
for b in blds: b['y'] = round(b['y'] - HMIN, 2); b['y1'] = round(b['y1'] - HMIN, 2); del b['hw']
J = dict(half=HALF, cell=CELL, n=N, chunk=CH, nch=NCH, lon0=LON0, lat0=LAT0, kx=KX, kz=KZ, hmin=round(HMIN, 2), river=round(big[1] - HMIN, 2), names=names, nodes=nodes, ways=way_out, blds=blds, pois=pois, signs=signs,
         decks=decks, kerb=[[int(round(v * 100)) for v in np.asarray(k.coords).ravel()] for k in kerb], fence=[[s, i % 9973, [int(round(v * 100)) for v in np.asarray(l.coords).ravel()]] for s, i, l in fence],
         power=power, plat=plat, streams=[dict(w=w, p=r2(np.column_stack([p[:, 0], y - HMIN, p[:, 1]]))) for p, y, w in stream_out], places=places, parked=parked, zones=zones, cross=[r2(c) for c in crossings], town=ring(town, 3)[0], map=mp, bin=B.meta)
open(f'{OUT}/world.json', 'w').write(json.dumps(J, ensure_ascii=False, separators=(',', ':')))
open(f'{OUT}/world.bin', 'wb').write(b''.join(B.parts))
im = Image.fromarray(((H - H.min()) / (H.max() - H.min()) * 255).astype(np.uint8)); im.save(f'{ROOT}/data/height_preview.png')
log('done', [f'{f} {os.path.getsize(f"{OUT}/{f}")//1024}K' for f in os.listdir(OUT)])
