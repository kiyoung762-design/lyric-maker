#!/usr/bin/env python3
"""리릭메이커 — 표지/스플래시/아이콘 생성 (원본: .tmp/lyric-src/*-src.png)."""
import os
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
IMG = os.path.join(ROOT, 'assets', 'img')
ICONS = os.path.join(ROOT, 'icons')
os.makedirs(ICONS, exist_ok=True)


def rounded_mask(size, radius, inset=0):
    m = Image.new('L', (size, size), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle([inset, inset, size - 1 - inset, size - 1 - inset], radius=radius, fill=255)
    return m


def make_cover():
    src = Image.open(os.path.join(IMG, 'cover-src.png')).convert('RGB')
    # og-cover / 와이드 표지 1200×630 (좌측 어두운 여백 유지)
    w, h = src.size
    scale = 1200 / w
    r = src.resize((1200, int(round(h * scale))), Image.LANCZOS)
    canvas = Image.new('RGB', (1200, 630), (18, 12, 8))
    canvas.paste(r, (0, (630 - r.size[1]) // 2))
    canvas.save(os.path.join(ROOT, 'og-cover.jpg'), quality=88, optimize=True)
    canvas.save(os.path.join(IMG, 'cover.jpg'), quality=88, optimize=True)

    # 세로 스플래시 (9:16)
    sp = Image.open(os.path.join(IMG, 'splash-src.png')).convert('RGB')
    sw, sh = sp.size
    tw = 900
    th = int(round(sh * tw / sw))
    sp2 = sp.resize((tw, th), Image.LANCZOS)
    # 9:16 비율로 크롭(중앙)
    target_h = int(round(tw * 16 / 9))
    if th > target_h:
        top = (th - target_h) // 2
        sp2 = sp2.crop((0, top, tw, top + target_h))
    sp2.save(os.path.join(IMG, 'splash.jpg'), quality=84, optimize=True)
    print('cover ok', canvas.size, 'splash ok', sp2.size)


def make_icons():
    src = Image.open(os.path.join(IMG, 'icon-src.png')).convert('RGBA')
    # 흰색 배경 기준으로 아이콘 영역 검출
    gray = src.convert('L')
    bw = gray.point(lambda v: 255 if v < 242 else 0)
    bbox = bw.getbbox()
    print('icon bbox', bbox)
    icon = src.crop(bbox)
    side = min(icon.size)
    icon = icon.crop(((icon.size[0] - side) // 2, (icon.size[1] - side) // 2,
                      (icon.size[0] + side) // 2, (icon.size[1] + side) // 2))
    # 둥근 모서리의 흰 배경을 잘라내기: 살짝 안쪽으로 라운드 마스크
    S = 1024
    base = icon.resize((S, S), Image.LANCZOS)
    mask = rounded_mask(S, int(S * 0.215), inset=int(S * 0.012))
    # 모서리 흰 픽셀 제거: 마스크보다 바깥은 투명
    base.putalpha(mask)

    # 배경색(모서리 안쪽의 어두운 갈색) 샘플
    bg = base.getpixel((int(S * 0.5), int(S * 0.965)))

    def save(img, name):
        p = os.path.join(ICONS, name)
        img.save(p, optimize=True)
        print(' ', name, img.size)

    for sz in (512, 192):
        save(base.resize((sz, sz), Image.LANCZOS), f'icon-{sz}.png')
    # maskable: 배경 위에 88% 크기로
    mg = Image.new('RGBA', (512, 512), bg[:3] + (255,))
    inner = base.resize((int(512 * 0.9), int(512 * 0.9)), Image.LANCZOS)
    mg.alpha_composite(inner, ((512 - inner.size[0]) // 2, (512 - inner.size[1]) // 2))
    save(mg.convert('RGB'), 'icon-maskable-512.png')
    # 파비콘 / 애플터치
    save(base.resize((180, 180), Image.LANCZOS), 'apple-touch-icon.png')
    save(base.resize((64, 64), Image.LANCZOS), 'favicon.png')
    save(base.resize((32, 32), Image.LANCZOS), 'favicon-32.png')
    save(base.resize((16, 16), Image.LANCZOS), 'favicon-16.png')
    base.resize((64, 64), Image.LANCZOS).save(os.path.join(ICONS, 'favicon.ico'), sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])


if __name__ == '__main__':
    make_cover()
    make_icons()
