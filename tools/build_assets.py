"""Packs the CC0 textures and sky into public/tex/*. Building layers are stored grey so that each building brings its own colour."""
import os, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); D = f'{R}/data/tex'; O = f'{R}/public/tex'; os.makedirs(O, exist_ok=True)
def im(n, k, s): return np.asarray(Image.open(f'{D}/{n}_{k}.jpg').convert('RGB').resize((s, s), Image.LANCZOS)).astype(np.float32)
def pack(names, s, out, grey):
    col, nor = [], []
    for n, target, sat in names:
        c = im(n, 'col', s); a = im(n, 'nor', s); r = im(n, 'rough', s)[..., 0]
        if grey:
            l = c.mean(-1, keepdims=True); c = l + (c - l) * sat; c = c / c.mean() * target * 255
        elif target: 
            l = c.mean(-1, keepdims=True); c = l + (c - l) * sat; c = c / c.mean() * target * 255
        col.append(c.clip(0, 255)); nor.append(np.stack([a[..., 0], a[..., 1], r], -1))
    Image.fromarray(np.concatenate(col).astype(np.uint8)).save(f'{O}/{out}_col.webp', quality=80, method=5)
    Image.fromarray(np.concatenate(nor).astype(np.uint8)).save(f'{O}/{out}_nor.webp', quality=84, method=5)
# mean brightness (sRGB), saturation
pack([('asphalt_04', .42, .5), ('concrete_pavers', .5, .6), ('gravel_road', .47, .62), ('leafy_grass', .40, 1.0), ('forest_leaves_02', .36, .85), ('farm_soil', .33, .8), ('gravel_floor_02', .5, .8), ('grass_path_2', .43, .9)], 1024, 'ground', False)
pack([('white_plaster_02', .8, .1), ('red_brick', .75, .55), ('brick_wall_006', .78, .06), ('weathered_plank_siding', .74, .12), ('concrete_wall_008', .8, .15), ('painted_brick', .78, .0), ('box_profile_metal_sheet', .78, 0), ('wood_planks_grey', .72, .1),
      ('corrugated_iron_02', .74, .0), ('roof_09', .72, .0), ('bitumen', .72, .1), ('clay_roof_tiles_02', .7, .25), ('worn_plaster_wall', .76, .2), ('grey_roof_01', .7, 0), ('pine_bark', .6, .5), ('bark_willow', .6, .3)], 512, 'build', True)
s = Image.open(f'{R}/data/sky/sky_full.jpg'); w, h = s.size
s.crop((0, 0, w, int(h * .53))).resize((4096, int(2048 * .53)), Image.LANCZOS).save(f'{O}/sky.webp', quality=86, method=5)
e = open(f'{R}/data/sky/sky_1k.hdr', 'rb').read(); open(f'{O}/sky.hdr', 'wb').write(e)
print({f: os.path.getsize(f'{O}/{f}') // 1024 for f in os.listdir(O)})
a = np.asarray(s.resize((1024, 512))).astype(float).sum(-1); y, x = np.unravel_index(a[:256].argmax(), (256, 1024)); print('brightest', x / 1024, 90 - y / 512 * 180)
