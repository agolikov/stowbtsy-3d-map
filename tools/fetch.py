"""Fetch the open source data: the height survey, the map of tree heights, CC0 textures and the sky. OSM comes from Overpass (see README)."""
import json, os, urllib.request
import numpy as np, rasterio
from rasterio.env import Env
from rasterio.warp import transform_bounds
from rasterio.windows import from_bounds
from concurrent.futures import ThreadPoolExecutor
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
UA = {'User-Agent': 'city3d-build/1.0'}
def get(url, path):
    if os.path.exists(path): return
    d = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
    open(path, 'wb').write(d)
def survey():
    """Copernicus GLO-30: heights of the surface, trees and roofs included. Only our corner is read."""
    out = f'{ROOT}/geo/cop.npz'
    if os.path.exists(out): return
    u = 'https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N53_00_E026_00_DEM/Copernicus_DSM_COG_10_N53_00_E026_00_DEM.tif'
    with rasterio.open('/vsicurl/' + u) as d:
        w = from_bounds(26.685, 53.448, 26.811, 53.524, d.transform).round_offsets().round_lengths()
        np.savez(out, a=d.read(1, window=w), t=np.array(d.window_transform(w))[:6])
def bare():
    """GEDTM30: the bare ground as a model learned from laser heights sees it, a cell of 30 m. In decimetres."""
    out = f'{ROOT}/geo/gedtm.npz'
    if os.path.exists(out): return
    with rasterio.open('/vsicurl/https://s3.opengeohub.org/global/dtm/v1.2/gedtm_rf_m_30m_s_20060101_20151231_go_epsg.4326.3855_v1.2.tif') as d:
        w = from_bounds(26.685, 53.448, 26.811, 53.524, d.transform).round_offsets().round_lengths()
        np.savez(out, a=d.read(1, window=w).astype(np.float32), t=np.array(d.window_transform(w))[:6])
def laser():
    """ICESat-2: every photon that came back from the town, by the beam. The passes come from NASA's catalogue, the photons from OpenAltimetry."""
    out = f'{ROOT}/geo/photons.npz'
    if os.path.exists(out): return
    ask = lambda u: json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60)); x0, z0, x1, z1 = 26.69, 53.452, 26.806, 53.52
    found = ask(f'https://cmr.earthdata.nasa.gov/search/granules.json?short_name=ATL08&version=007&bounding_box={x0},{z0},{x1},{z1}&page_size=300')['feed']['entry']
    def one(e):
        d, track = e['producer_granule_id'].split('_')[1:3]; r = []
        try: got = ask(f'https://openaltimetry.earthdatacloud.nasa.gov/data/api/icesat2/atl03?date={d[:4]}-{d[4:6]}-{d[6:8]}&minx={x0}&miny={z0}&maxx={x1}&maxy={z1}&trackId={int(track[:4])}&beamName=gt1l&client=portal&outputFormat=json')      # answers with all six beams
        except Exception as e: print('no photons', d[:8], e); return r      # it keeps silent about the passes it lacks
        for q in got:
            p = [v for s in q.get('series', []) for v in s['data']]
            if len(p) > 500: r.append((f"{d[:8]}_{track[:4]}_{q['beam_name']}", np.array(p)))
        return r
    with ThreadPoolExecutor(4) as ex: beams = dict(b for r in ex.map(one, found) for b in r)
    print('laser', len(found), 'passes', len(beams), 'beams'); np.savez_compressed(out, **beams)
def crowns():
    """Meta and WRI: height of the trees, a cell of about 1.2 m. The town lies on two sheets."""
    out = f'{ROOT}/geo/chm.npz'
    if os.path.exists(out): return
    full = None
    for t in ('1203003122', '1203003033'):
        with rasterio.open(f'/vsicurl/https://dataforgood-fb-data.s3.amazonaws.com/forests/v2/global/dinov3_global_chm_v2_ml3/chm/{t}.tif') as d:
            b = transform_bounds('EPSG:4326', d.crs, 26.6885, 53.4505, 26.8075, 53.5215); res = d.res[0]
            if full is None: full = np.zeros((int((b[3] - b[1]) / res), int((b[2] - b[0]) / res)), np.float32)
            x0, x1 = max(b[0], d.bounds.left), min(b[2], d.bounds.right)
            a = d.read(1, window=from_bounds(x0, b[1], x1, b[3], d.transform), masked=True).filled(0).astype(np.float32)
            j = round((x0 - b[0]) / res); h, w = min(full.shape[0], a.shape[0]), min(full.shape[1] - j, a.shape[1]); full[:h, j:j + w] = a[:h, :w]
    np.savez_compressed(out, a=full, b=np.array(b), r=res)
for d in ('geo', 'tex'): os.makedirs(f'{ROOT}/{d}', exist_ok=True)
TEX = '''asphalt_02 asphalt_04 aerial_asphalt_01 leafy_grass sparse_grass grass_path_2 forrest_ground_01 forest_leaves_02 gravel_floor_02 gravel_road
concrete_pavement concrete_pavers red_brick_pavers brown_mud_leaves_01 farm_soil coast_sand_01
white_plaster_02 painted_plaster_wall worn_plaster_wall beige_wall_001 white_bricks red_brick yellow_bricks brick_wall_006
wood_planks_grey weathered_plank_siding painted_brick preconcrete_wall_001 concrete_wall_008 blue_painted_planks
grey_roof_01 clay_roof_tiles_02 grey_roof_tiles_02 roof_slates_02 box_profile_metal_sheet corrugated_iron_02 asbestos_sheet bitumen roof_09
pine_bark bark_brown_02 bark_willow japanese_zelkova_bark'''.split()
def tex(name):
    f = json.load(urllib.request.urlopen(urllib.request.Request(f'https://api.polyhaven.com/files/{name}', headers=UA), timeout=60))
    for key, out in (('Diffuse', 'col'), ('nor_gl', 'nor'), ('Rough', 'rough')):
        if key in f: get(f[key]['1k']['jpg']['url'], f'{ROOT}/tex/{name}_{out}.jpg')
        else: print('no', key, name)
with Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_TIMEOUT='60'): survey(); bare(); crowns()
laser()
with ThreadPoolExecutor(8) as ex:
    for r in [ex.submit(tex, t) for t in TEX]:
        try: r.result()
        except Exception as e: print('ERR', e)
