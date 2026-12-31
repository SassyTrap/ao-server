"""Build the in-game HUD images from the artist's pack.   python3 tools/hud.py path/to/hud_pack assets/hud"""
import csv, sys
from pathlib import Path
import numpy as np
from PIL import Image

pack, out = Path(sys.argv[1]), Path(sys.argv[2])
at = {r['file'].split('/')[1]: (int(r['x']), int(r['y'])) for r in csv.DictReader(open(pack / 'placement.csv'))}
load = lambda p: Image.open(pack / p).convert('RGBA')


def wipe(img, x0, x1, y0, y1):
    """Cover printed text with a smooth blend of the clean columns on either side."""
    a = np.array(img).astype(float)
    left, right = a[y0:y1, x0 - 3:x0].mean(1), a[y0:y1, x1:x1 + 3].mean(1)
    t = np.linspace(0, 1, x1 - x0)[None, :, None]
    a[y0:y1, x0:x1] = left[:, None] * (1 - t) + right[:, None] * t
    return Image.fromarray(a.round().astype('uint8'))


top = Image.new('RGBA', (1672, 220))
for s in ('left', 'right'):
    top.alpha_composite(load(f'01_layout/{s}_player_hud.png'), at[f'{s}_player_hud.png'])
    for g in ('health', 'stamina'):
        top.alpha_composite(load(f'04_empty_states/{s}_{g}_gauge_empty.png'), at[f'{s}_{g}_gauge.png'])
top.alpha_composite(wipe(load('04_empty_states/timer_medallion_blank.png'), 30, 124, 70, 132), at['timer_medallion.png'])
top.save(out / 'top.png', optimize=True)

wipe(load('01_layout/control_strip.png'), 46, 603, 50, 98).save(out / 'strip.png', optimize=True)
for s in ('left', 'right'):
    load(f'04_empty_states/{s}_power_hud_empty.png').save(out / f'{s}_power.png', optimize=True)
    load(f'03_meter_layers/{s}_health_fill.png').save(out / f'{s}_health_fill.png', optimize=True)
    for i in (1, 2, 3):
        load(f'03_meter_layers/{s}_stamina_{i}.png').save(out / f'{s}_stamina_{i}.png', optimize=True)
        src = f'04_empty_states/{s}_power_3_charged.png' if i == 3 else f'03_meter_layers/{s}_power_{i}.png'
        load(src).save(out / f'{s}_power_{i}.png', optimize=True)
