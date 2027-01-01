"""Generate the four original Xile pack designs at the physical wrap aspect ratio."""

from functools import lru_cache
from math import cos, pi, sin
from pathlib import Path
from random import Random

from PIL import Image, ImageColor, ImageDraw, ImageFont

ROOT = Path(__file__).parent
BOOK = "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc"
SANS = "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"
W = 1536
PACKS = [
    ("tea", "绿意补给茶", "GREEN TEA", "#154535", "#277854", "#ffefbd", "#dfb864", 37.2, 129),
    ("soda", "柑橘气泡饮", "CITRUS SODA", "#ab3514", "#f77922", "#fff1cb", "#ffd266", 37.2, 129),
    (
        "unsweetened-oolong",
        "无糖乌龙茶",
        "OOLONG TEA",
        "#362219",
        "#72432b",
        "#ffedbb",
        "#ebb962",
        33.65,
        108,
    ),
    ("noodles", "夜读热汤面", "MIDNIGHT NOODLES", "#6e1918", "#b12817", "#ffedbe", "#f3ba65", 69.2, 76),
]


@lru_cache(None)
def font(size, style=BOOK):
    return ImageFont.truetype(style, size, index=2)


def blend(a, b, alpha):
    return tuple(round(x * (1 - alpha) + y * alpha) for x, y in zip(a, b))


def print_label(key, title, subtitle, dark, light, paper, foil, radius, length):
    H = round(W * length / (2 * pi * radius))
    dark, light, paper, foil = map(ImageColor.getrgb, (dark, light, paper, foil))
    rng = Random(53)
    im = Image.new("RGB", (W, H))
    d = ImageDraw.Draw(im)
    bowl = key == "noodles"
    center = W // 2 if bowl else W // 2 - 17
    for y in range(H):
        amount = 0.09 + 0.72 * sin(pi * y / H) ** 1.1
        d.line((0, y, W, y), fill=blend(dark, light, amount))
    # Ink ridges follow the whole circumference. Keep the wording clear at the front.
    for layer in range(4):
        points = []
        for x in range(-8, W + 9, 4):
            t = x * 2 * pi / W
            y = (
                0.737
                + 0.046 * layer
                + 0.066 * sin(3 * t + layer * 0.75)
                + 0.019 * sin(13 * t + layer * 0.5)
                + 0.009 * cos(30 * t)
            )
            points.append((x, round(y * H)))
        shade = blend(dark, light, 0.6 - 0.13 * layer)
        d.polygon(points + [(W + 8, H), (-8, H)], fill=shade)
        d.line(points, fill=blend(shade, foil, 0.27), width=2)
    # A narrow lap seam on the back, two fine foil rules and a matching neck band.
    d.rectangle((0, 0, 9, H), fill=blend(dark, light, 0.25))
    for frac, thickness in [(0.017, 4), (0.033, 1), (0.961, 1), (0.974, 4)]:
        y = round(H * frac)
        d.line((0, y, W, y), fill=foil, width=thickness)
    # The reverse face carries a small brand lockup and a print registration pattern.
    for x in (265, W - 265):
        h = round(0.3 * H)
        ink = blend(foil, light, 0.32)
        d.rounded_rectangle((x - 114, h, x + 114, H - h), 8, outline=ink, width=2)
        d.text((x, round(0.385 * H)), "喜乐商店", font=font(min(32, H // 12)), fill=paper, anchor="mm")
        for row in range(6):
            y = round((0.47 + 0.032 * row) * H)
            d.line((x - 77, y, x + 77 - (38 if row == 5 else 0), y), width=2, fill=ink)

    # Draw the actual product illustrations from arcs rather than text glyphs.
    def leaf(origin, angle, span, width, color, vein):
        x, y = origin
        u, v = cos(angle), sin(angle)

        def at(t, s):
            return (x + span * t * u - s * v * width, y + span * t * v + s * u * width)

        edge = [
            at(i / 24, sign * sin(pi * i / 24) ** 0.87)
            for sign in (1, -1)
            for i in (range(25) if sign == 1 else range(24, -1, -1))
        ]
        d.polygon(edge, fill=color)
        d.line([at(0.01, 0), at(0.90, 0)], fill=vein, width=3)
        for f in (0.19, 0.34, 0.49, 0.64):
            for sign in (-1, 1):
                d.line([at(f, 0), at(f + 0.155, sign * 0.64 * sin(pi * f))], fill=vein, width=2)

    def orange(x, y, r, outer, flesh, segments):
        d.ellipse((x - r, y - r, x + r, y + r), fill=outer)
        d.ellipse((x - r + 5, y - r + 5, x + r - 5, y + r - 5), fill=flesh)
        r -= 10
        for i in range(9):
            d.pieslice((x - r, y - r, x + r, y + r), start=40 * i + 2, end=40 * i + 38, fill=segments)
        d.ellipse((x - 5, y - 5, x + 5, y + 5), fill=flesh)

    if not bowl:
        for side in (-1, 1):
            for i in range(4):
                x = center + side * (205 + i * 40)
                y = round((0.32 + 0.105 * i) * H)
                ink = blend(light, foil, 0.24)
                if key == "soda":
                    orange(x, y, 50, ink, light, blend(light, foil, 0.38))
                else:
                    leaf((x, y), -pi / 2 + side * (0.4 + i * 0.16), 116, 20, ink, light)
        for _ in range(105):
            x, y = rng.randint(350, 1170), rng.randint(round(H * 0.08), round(H * 0.89))
            if abs(x - center) > 147:
                r = rng.randint(2, 8)
                d.ellipse((x - r, y - r, x + r, y + r), outline=blend(light, foil, 0.43), width=2)
        x, y = center, round(H * 0.347)
        r = 93 if key != "unsweetened-oolong" else 84
        d.ellipse((x - r - 8, y - r - 8, x + r + 8, y + r + 8), outline=foil, width=2)
        d.ellipse((x - r, y - r, x + r, y + r), fill=foil)
        if key == "soda":
            orange(x - 4, y + 6, r - 18, dark, paper, light)
            leaf((x + 17, y - 48), -0.61, 61, 13, dark, foil)
        else:
            leaf((x, y + 42), -2.23, 111, 23, dark, foil)
            leaf((x, y + 38), -0.96, 126, 24, dark, foil)
            d.line((x - 2, y + 40, x - 6, y + 63), fill=dark, width=5)
        d.text((center, H * 0.124), "喜 乐   /   X I L E", fill=paper, font=font(32), anchor="mm")
        d.text((center + 18, H * 0.621), title, fill=paper, font=font(67), anchor="mm")
        d.text((center + 18, H * 0.719), subtitle, fill=foil, font=font(28, SANS), anchor="mm")
        d.line((center - 39, H * 0.786, center + 75, H * 0.786), fill=foil, width=2)
        d.text((center + 18, H * 0.865), "喜 乐 商 店", fill=paper, font=font(24, SANS), anchor="mm")
    else:
        for x in range(0, W + 1, 48):
            d.arc((x - 24, 12, x + 24, 39), 180, 360, fill=foil, width=2)
        d.text((center, H * 0.23), "喜 乐   /   X I L E", fill=foil, font=font(24), anchor="mm")
        d.text((center, H * 0.50), title, fill=paper, font=font(66), anchor="mm")
        d.text((center, H * 0.745), subtitle, fill=foil, font=font(22, SANS), anchor="mm")
        for x in (center - 219, center + 219):
            y = round(H * 0.495)
            d.ellipse((x - 41, y - 41, x + 41, y + 41), outline=foil, width=3)
            d.chord((x - 28, y - 11, x + 28, y + 22), 0, 180, fill=paper)
            for offset in (-12, 0, 12):
                d.arc((x + offset - 4, y - 21, x + offset + 4, y), 90, 270, fill=paper, width=2)
    im.save(ROOT / (key + ".png"), optimize=True)


for pack in PACKS:
    print_label(*pack)
