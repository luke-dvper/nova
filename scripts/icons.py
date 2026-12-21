"""Genera le icone dell'app: una stella a quattro punte accesa in una costellazione, su cielo notturno. Uso: python scripts/icons.py
Tutto il disegno sta nel cerchio sicuro delle icone maskable (raggio 40% al centro)."""
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

S = 1024
out = Path(__file__).resolve().parent.parent / "public"
out.mkdir(exist_ok=True)

TOP, MID, BOTTOM = (4, 5, 15), (5, 14, 38), (12, 46, 98)


def lerp(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def sky():
    img = Image.new("RGB", (S, S))
    d = ImageDraw.Draw(img)
    for y in range(S):
        t = y / (S - 1)
        d.line([(0, y), (S, y)], fill=lerp(TOP, MID, t / 0.58) if t < 0.58 else lerp(MID, BOTTOM, (t - 0.58) / 0.42))
    return img


def glow(img, center, radius, color, alpha, blur):
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    x, y = center
    ImageDraw.Draw(layer).ellipse((x - radius, y - radius, x + radius, y + radius), fill=color + (alpha,))
    layer = layer.filter(ImageFilter.GaussianBlur(blur))
    img.paste(layer, (0, 0), layer)


def star_points(cx, cy, r, k=2.5, turn=0.0, n=160):
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n
        c, s = math.cos(t), math.sin(t)
        x, y = r * math.copysign(abs(c) ** k, c), r * math.copysign(abs(s) ** k, s)
        pts.append((cx + x * math.cos(turn) - y * math.sin(turn), cy + x * math.sin(turn) + y * math.cos(turn)))
    return pts


img = sky()
rng = random.Random(7)
d = ImageDraw.Draw(img)
for _ in range(46):
    x, y, r = rng.randrange(40, S - 40), rng.randrange(40, S - 40), rng.choice((2, 2, 3, 4))
    d.ellipse((x - r, y - r, x + r, y + r), fill=lerp((120, 140, 200), (235, 240, 255), rng.random()))

MAIN = (600, 425)
small = [(250, 705), (395, 640), (470, 790)]

glow(img, MAIN, 300, (255, 176, 66), 120, 90)
glow(img, MAIN, 150, (255, 214, 130), 150, 50)
glow(img, (250, 705), 70, (143, 180, 255), 70, 30)

d = ImageDraw.Draw(img)
d.line([small[0], small[1], MAIN], fill=(143, 180, 255), width=12, joint="curve")
d.line([small[1], small[2]], fill=(143, 180, 255), width=12)
for x, y in small:
    d.polygon(star_points(x, y, 44, k=2.2), fill=(243, 244, 255))

d.polygon(star_points(*MAIN, 260, k=3.4), fill=(255, 190, 84))
d.polygon(star_points(*MAIN, 175, k=3.2), fill=(255, 218, 142))
d.polygon(star_points(*MAIN, 105, k=3.0), fill=(255, 246, 222))
d.ellipse((MAIN[0] - 34, MAIN[1] - 34, MAIN[0] + 34, MAIN[1] + 34), fill=(255, 252, 240))

for name, size in (("icon-512.png", 512), ("icon-192.png", 192), ("apple-touch-icon.png", 180)):
    img.resize((size, size), Image.LANCZOS).save(out / name, optimize=True)
