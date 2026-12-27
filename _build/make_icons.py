# -*- coding: utf-8 -*-
"""生成羊皮纸质感的启动图标（legacy / round / adaptive foreground）。
   设计：做旧羊皮纸底 + 铜色书版框 + 墨绿烫印 W + 酒红横线。
"""
import os, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter

random.seed(20261213)

PAPER_HI = (247, 237, 216)
PAPER    = (238, 224, 196)
PAPER_LO = (222, 203, 165)
GREEN    = (30, 51, 42, 255)
WINE     = (109, 34, 48, 255)
BRASS    = (176, 141, 79)

FONT = r"C:\Windows\Fonts\georgiab.ttf"
BASE = os.path.join(os.path.dirname(__file__), "apk", "res")
DENSITIES = [("mdpi", 1.0), ("hdpi", 1.5), ("xhdpi", 2.0), ("xxhdpi", 3.0), ("xxxhdpi", 4.0)]
SS = 4


def paper_texture(size):
    """羊皮纸底：径向渐变 + 颗粒 + 纤维 + 暗角"""
    img = Image.new("RGBA", (size, size), PAPER + (255,))
    px = img.load()
    cx, cy = size * 0.42, size * 0.34
    maxd = (size ** 2 + size ** 2) ** 0.5
    for y in range(size):
        for x in range(size):
            d = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5 / maxd
            t = min(1.0, d * 1.55)
            if t < 0.5:
                k = t / 0.5
                c = tuple(int(PAPER_HI[i] + (PAPER[i] - PAPER_HI[i]) * k) for i in range(3))
            else:
                k = (t - 0.5) / 0.5
                c = tuple(int(PAPER[i] + (PAPER_LO[i] - PAPER[i]) * k) for i in range(3))
            px[x, y] = (c[0], c[1], c[2], 255)
    # 颗粒
    grain = Image.new("L", (size, size))
    gpx = grain.load()
    for y in range(size):
        for x in range(size):
            gpx[x, y] = random.randint(0, 255)
    grain = grain.filter(ImageFilter.GaussianBlur(0.7))
    dark = Image.new("RGBA", (size, size), (196, 172, 132, 255))
    img = Image.blend(img, Image.composite(dark, img, grain), 0.10)
    # 纤维
    fib = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    fd = ImageDraw.Draw(fib)
    for _ in range(max(6, int(size / 6))):
        y0 = random.randint(0, size)
        fd.line([(0, y0), (size, y0 + random.randint(-6, 6))],
                fill=(150, 124, 80, random.randint(5, 14)), width=1)
    img = Image.alpha_composite(img, fib)
    # 暗角
    vig = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    vd = ImageDraw.Draw(vig)
    ring = int(size * 0.06)
    vd.rounded_rectangle([-ring, -ring, size + ring, size + ring],
                         radius=int(size * 0.24), outline=(90, 66, 32, 85), width=int(size * 0.10))
    vig = vig.filter(ImageFilter.GaussianBlur(size * 0.045))
    return Image.alpha_composite(img, vig)


def mark(size):
    """完整图案（透明底，尺寸 size*SS）"""
    big = int(size * SS)
    img = paper_texture(big)
    d = ImageDraw.Draw(img)
    # 铜色书版框
    inset = big * 0.085
    d.rounded_rectangle([inset, inset, big - inset, big - inset],
                        radius=int(big * 0.15), outline=BRASS + (135,),
                        width=max(2, int(big * 0.009)))
    # 烫印 W：暗影 → 本体 → 高光
    fs = int(big * 0.54)
    f = ImageFont.truetype(FONT, fs)
    cx, cy = big / 2, big * 0.435
    d.text((cx, cy + fs * 0.035), "W", font=f, fill=(40, 30, 12, 60), anchor="mm")
    d.text((cx, cy), "W", font=f, fill=GREEN, anchor="mm")
    hi = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    ImageDraw.Draw(hi).text((cx, cy - fs * 0.028), "W", font=f, fill=(255, 251, 238, 255), anchor="mm")
    a = hi.getchannel("A").point(lambda v: int(v * 0.42))
    hi.putalpha(a)
    img = Image.alpha_composite(img, hi)
    d = ImageDraw.Draw(img)
    # 酒红横线
    bar_w, bar_h = big * 0.30, max(2, int(big * 0.028))
    by = big * 0.725
    d.rounded_rectangle([(big - bar_w) / 2, by, (big + bar_w) / 2, by + bar_h],
                        radius=bar_h / 2, fill=WINE)
    dot = bar_h * 0.8
    d.ellipse([big * 0.5 - dot, by + bar_h * 2.3 - dot, big * 0.5 + dot, by + bar_h * 2.3 + dot],
              fill=BRASS + (170,))
    return img


def _rounded_mask(big, circle):
    mask = Image.new("L", (big, big), 0)
    md = ImageDraw.Draw(mask)
    if circle:
        md.ellipse([0, 0, big - 1, big - 1], fill=255)
    else:
        md.rounded_rectangle([0, 0, big - 1, big - 1], radius=int(big * 0.235), fill=255)
    return mask


def legacy(size, circle=False):
    big = size * SS
    art = mark(size)
    edge = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    ed = ImageDraw.Draw(edge)
    w = max(2, int(big * 0.013))
    if circle:
        ed.ellipse([0, 0, big - 1, big - 1], outline=(116, 92, 54, 120), width=w)
    else:
        ed.rounded_rectangle([0, 0, big - 1, big - 1], radius=int(big * 0.235),
                             outline=(116, 92, 54, 120), width=w)
    art = Image.alpha_composite(art, edge)
    canvas = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    canvas.paste(art, (0, 0), _rounded_mask(big, circle))
    return canvas.resize((size, size), Image.LANCZOS)


def foreground(size):
    """自适应图标前景：纸片缩进安全区，四周透明"""
    big = size * SS
    inner = int(big * 0.70)
    art = mark(inner / SS)
    plate = Image.new("RGBA", (inner, inner), (0, 0, 0, 0))
    plate.paste(art, (0, 0), _rounded_mask(inner, False))
    canvas = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    off = (big - inner) // 2
    canvas.paste(plate, (off, off), plate)
    return canvas.resize((size, size), Image.LANCZOS)


if __name__ == "__main__":
    for name, scale in DENSITIES:
        folder = os.path.join(BASE, "mipmap-" + name)
        os.makedirs(folder, exist_ok=True)
        px = int(48 * scale + 0.5)
        legacy(px).save(os.path.join(folder, "ic_launcher.png"), optimize=True)
        legacy(px, circle=True).save(os.path.join(folder, "ic_launcher_round.png"), optimize=True)
        fpx = int(108 * scale + 0.5)
        foreground(fpx).save(os.path.join(folder, "ic_launcher_foreground.png"), optimize=True)
        print("  ", name, px, fpx)
    print("icons written to", BASE)
