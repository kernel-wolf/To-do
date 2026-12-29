#!/usr/bin/env python3
"""
Generates the Android app icons and splash assets in a Google Tasks style:
a white container with a blue gradient pill, a soft light-blue base layer,
and a white checkmark.

Requires Pillow (pip install Pillow). Run from the repository root:
    python3 scripts/generate-icons.py
"""
import math
import os
from PIL import Image, ImageDraw

RES_DIR = 'android/app/src/main/res'

# Geometry in a 120x120 coordinate system (matches the Google Tasks mark proportions)
TOP_PILL = dict(cx_left=53.75, cx_right=66.25, cy=56.25, r=43.75)
BASE_PILL = dict(cx_left=53.75, cx_right=66.25, cy=68.75, r=41.25)
CHECK_POINTS = [(40.0, 57.5), (51.0488, 69.5533), (56.5184, 69.6163), (83.75, 41.25)]
CHECK_WIDTH = 7.5

BLUE_TOP = (49, 134, 255)     # #3186FF
BLUE_BOTTOM = (148, 157, 255) # #949DFF
BASE_BLUE = (187, 226, 254)   # #BBE2FE
GRAD_START = 0.446176
WHITE = (255, 255, 255)


def lerp_color(c1, c2, t):
    return tuple(int(round(a + (b - a) * t)) for a, b in zip(c1, c2))


def pill_points(p, scale, offset):
    """Rounded pill polygon as dense points."""
    ox, oy = offset
    pts = []
    # Right cap: angles -90..90
    for i in range(61):
        ang = math.radians(-90 + 180 * i / 60)
        x = p['cx_right'] + p['r'] * math.cos(ang)
        y = p['cy'] + p['r'] * math.sin(ang)
        pts.append((ox + x * scale, oy + y * scale))
    # Left cap: angles 90..270
    for i in range(61):
        ang = math.radians(90 + 180 * i / 60)
        x = p['cx_left'] + p['r'] * math.cos(ang)
        y = p['cy'] + p['r'] * math.sin(ang)
        pts.append((ox + x * scale, oy + y * scale))
    return pts


def draw_mark(size, mark_width_frac):
    """
    Draws the Tasks mark centered on a transparent RGBA canvas of size x size.
    mark_width_frac is the width of the main pill relative to canvas size.
    """
    ss = 4
    S = size * ss
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    draw = ImageDraw.Draw(im)

    # Scale so the top pill's width (cx_right - cx_left + 2*r = 100 units) maps to mark_width_frac * S
    scale = (mark_width_frac * S) / 100.0

    # Center the combined visual bounds (top of top pill y=12.5 to bottom of base pill y=110)
    min_y = TOP_PILL['cy'] - TOP_PILL['r']       # 12.5
    max_y = BASE_PILL['cy'] + BASE_PILL['r']     # 110
    mid_y_units = (min_y + max_y) / 2.0          # 61.25
    mid_x_units = 60.0
    offset = (S / 2.0 - mid_x_units * scale, S / 2.0 - mid_y_units * scale)

    # Light-blue base pill (shadow layer)
    draw.polygon(pill_points(BASE_PILL, scale, offset), fill=BASE_BLUE + (255,))

    # Gradient top pill: draw to its own layer, then apply gradient via mask
    mask = Image.new('L', (S, S), 0)
    mdraw = ImageDraw.Draw(mask)
    mdraw.polygon(pill_points(TOP_PILL, scale, offset), fill=255)

    top_y = offset[1] + (TOP_PILL['cy'] - TOP_PILL['r']) * scale
    bot_y = offset[1] + (TOP_PILL['cy'] + TOP_PILL['r']) * scale
    grad = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    gdraw = ImageDraw.Draw(grad)
    y0 = int(max(0, top_y))
    y1 = int(min(S, bot_y)) + 1
    for y in range(y0, y1):
        t = (y - top_y) / max(1.0, (bot_y - top_y))
        if t <= GRAD_START:
            col = BLUE_TOP
        else:
            col = lerp_color(BLUE_TOP, BLUE_BOTTOM, (t - GRAD_START) / (1.0 - GRAD_START))
        gdraw.line([(0, y), (S, y)], fill=col + (255,))
    im = Image.composite(grad, im, mask)
    draw = ImageDraw.Draw(im)

    # White checkmark with rounded caps and joins
    pts = [(offset[0] + x * scale, offset[1] + y * scale) for (x, y) in CHECK_POINTS]
    w = CHECK_WIDTH * scale
    r = w / 2.0
    draw.line(pts, fill=WHITE + (255,), width=max(1, int(round(w))), joint='curve')
    for (px, py) in pts:
        draw.ellipse([px - r, py - r, px + r, py + r], fill=WHITE + (255,))

    return im.resize((size, size), Image.Resampling.LANCZOS)


def compose_square_icon(size, round_icon=False, mark_frac=0.66):
    ss = 4
    S = size * ss
    bg = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    mask = Image.new('L', (S, S), 0)
    mdraw = ImageDraw.Draw(mask)
    if round_icon:
        mdraw.ellipse([0, 0, S - 1, S - 1], fill=255)
    else:
        mdraw.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=255)
    bg.paste((255, 255, 255, 255), (0, 0, S, S), mask)

    mark = draw_mark(size, mark_frac)
    # composite mark at 4x via upscaling base bg, downsampling together
    bg_big = bg
    mark_big = mark.resize((S, S), Image.Resampling.LANCZOS)
    bg_big = Image.alpha_composite(bg_big, mark_big)
    return bg_big.resize((size, size), Image.Resampling.LANCZOS)


def main():
    mipmap_sizes = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
    fg_sizes = {'mdpi': 108, 'hdpi': 162, 'xhdpi': 216, 'xxhdpi': 324, 'xxxhdpi': 432}

    for dpi, size in mipmap_sizes.items():
        d = os.path.join(RES_DIR, f'mipmap-{dpi}')
        os.makedirs(d, exist_ok=True)
        compose_square_icon(size, round_icon=False, mark_frac=0.70).save(f'{d}/ic_launcher.png')
        compose_square_icon(size, round_icon=True, mark_frac=0.70).save(f'{d}/ic_launcher_round.png')

    for dpi, size in fg_sizes.items():
        d = os.path.join(RES_DIR, f'mipmap-{dpi}')
        os.makedirs(d, exist_ok=True)
        # 58% width keeps the mark comfortably inside adaptive-icon circular safe zone
        draw_mark(size, 0.58).save(f'{d}/ic_launcher_foreground.png')

    # White adaptive-icon background so the blue pill pops like Google Tasks
    values = os.path.join(RES_DIR, 'values', 'ic_launcher_background.xml')
    with open(values, 'w') as f:
        f.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#FFFFFF</color>\n</resources>\n')

    # Standalone preview for quick verification
    compose_square_icon(512, round_icon=False, mark_frac=0.70).save('/tmp/opencode/todo-icon-preview.png')
    print('Generated Google Tasks–style icons and updated ic_launcher_background.xml')


if __name__ == '__main__':
    main()
