#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""스프라이트 시트 눈으로 확인하기 — tmp/preview-*.png

    python tools/sprite-preview.py

시트는 상의가 흰색이라 그냥 열면 안 보인다. 팀 색으로 틴트하고 어두운
줄을 겹쳐 잔디 위에 올린다. 게임과 같은 합성 순서다.
"""
import io
import os
import re
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TMP_DIR = os.path.join(ROOT, 'tmp')
os.makedirs(TMP_DIR, exist_ok=True)
sheet = Image.open(os.path.join(ROOT, 'games', 'soccer', 'assets', 'players.png')).convert('RGBA')
GRASS = (0x2E, 0x5B, 0x3F, 255)
# 09-sprites.js 에서 읽는다. 베껴 두면 시트를 바꿀 때 어긋난다.
_js = io.open(os.path.join(ROOT, 'games', 'soccer', 'js', '09-sprites.js'), encoding='utf-8').read()
CELL = int(re.search(r"const SPRITE_CELL = (\d+);", _js).group(1))
COLS = int(re.search(r"const SPRITE_COLS = (\d+);", _js).group(1))
ROWS = int(re.search(r"const SPRITE_ROWS = (\d+);", _js).group(1))
BODY = float(re.search(r"const SPRITE_BODY = ([0-9.]+);", _js).group(1))
GAIN = float(re.search(r"const SPRITE_GAIN = ([0-9.]+);", _js).group(1))
# 칸 배치도 마찬가지다. 예전에 손으로 베껴 뒀다가 run 이 4→2 로 준 것을
# 놓쳐, 프리뷰만 빈 칸과 옆 포즈를 그리고 있었다. sprite-gen.py 가 POSES
# 를 09-sprites.js 에 직접 박으므로 그걸 그대로 읽는다.
_poses = re.search(r"const POSES = \{(.*?)\};", _js, re.S).group(1)
LABELS = [(m.group(1), int(m.group(2)), int(m.group(3)))
          for m in re.finditer(r"'?([\w-]+)'?\s*:\s*\[(\d+),\s*(\d+)\]", _poses)]
HOME = (0xEB, 0x46, 0x38)
AWAY = (0xF7, 0xC9, 0x3B)
GKH = (0x26, 0xD0, 0xB8)


def tint(img, rgb):
    out = img.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            px[x, y] = (r * rgb[0] // 255, g * rgb[1] // 255, b * rgb[2] // 255, a)
    return out


def cell(c, colour):
    gx = (c % COLS) * CELL
    gy = (c // COLS) * CELL
    layer_h = ROWS * CELL
    s = sheet.crop((gx, gy, gx + CELL, gy + CELL))
    d = sheet.crop((gx, layer_h + gy, gx + CELL, layer_h + gy + CELL))
    b = Image.new('RGBA', (CELL, CELL), (0, 0, 0, 0))
    b.alpha_composite(tint(s, colour))
    b.alpha_composite(d)
    return b

def grid(path, colour, Z):
    pad = 4; maxn = max(n for _,_,n in LABELS)
    W = maxn*(CELL*Z+pad)+pad+140; H = len(LABELS)*(CELL*Z+pad)+pad
    img = Image.new('RGBA',(W,H),GRASS); dr = ImageDraw.Draw(img)
    for r,(name,c0,n) in enumerate(LABELS):
        y = pad + r*(CELL*Z+pad)
        dr.text((8, y+CELL*Z//2-6), name, fill=(255,255,255,255))
        for f in range(n):
            img.alpha_composite(cell(c0+f,colour).resize((CELL*Z,CELL*Z),Image.LANCZOS),
                                (140+f*(CELL*Z+pad), y))
    img.save(path)

def actual(path):
    """게임에서 그려지는 크기.

    18/40px 은 DRAW_PLAYER_MIN_PX 기준의 **물리 몸 지름**이다. 실제로는
    SPRITE_GAIN 만큼 크게 그리고, 셀은 다시 몸 비율(SPRITE_BODY)의
    역수만큼 크다. 두 값은 09-sprites.js 에서 읽어 온다 — 여기 숫자를
    베껴 두면 시트를 바꿀 때 미리보기만 조용히 거짓말을 한다.
    """
    rows = [('최소 줌', 18), ('보통 줌', 40)]
    cells = [(lab, int(round(bp * GAIN / BODY))) for lab, bp in rows]
    cols = sum(n for _, _, n in LABELS)
    big = max(c for _, c in cells)
    pad = 6
    W = cols * (big + pad) + pad + 90
    H = sum(c for _, c in cells) + pad * 3 + 10
    img = Image.new('RGBA', (W, H), GRASS)
    dr = ImageDraw.Draw(img)
    y = pad
    for label, S in cells:
        dr.text((8, y + S // 2 - 6), label, fill=(255, 255, 255, 255))
        for c in range(cols):
            col = [HOME, AWAY, GKH][c % 3]
            img.alpha_composite(cell(c, col).resize((S, S), Image.LANCZOS),
                                (90 + c * (big + pad) + (big - S) // 2, y))
        y += S + pad
    img.save(path)


grid(os.path.join(TMP_DIR, 'preview-poses.png'), HOME, 2)
actual(os.path.join(TMP_DIR, 'preview-actual.png'))
print('tmp/preview-poses.png  포즈별 확대')
print('tmp/preview-actual.png 게임에서 그려지는 크기')
