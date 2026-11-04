#!/usr/bin/env python3
"""Shrinks the rendered product PNGs (src/assets/*.png) to 256-color PNGs.
Needs: pip install pillow imagequant"""
import os, sys
from PIL import Image
import imagequant

d = os.path.join(os.path.dirname(__file__), '..', 'src', 'assets')
for f in sorted(os.listdir(d)):
    if not f.endswith('.png'):
        continue
    p = os.path.join(d, f)
    before = os.path.getsize(p)
    im = Image.open(p).convert('RGBA')
    q = imagequant.quantize_pil_image(im, dithering_level=1.0, max_colors=256, min_quality=70, max_quality=95)
    q.save(p, optimize=True)
    print(f'{f}: {before // 1024} KB -> {os.path.getsize(p) // 1024} KB')
