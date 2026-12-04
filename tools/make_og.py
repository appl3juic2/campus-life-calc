#!/usr/bin/env python3
"""캠퍼스 계산기 — OG 공유 카드(1200x630) 생성."""
from PIL import Image, ImageDraw, ImageFont
import math

W, H = 1200, 630
BG = (9, 10, 12)
SURF = (20, 22, 25)
ACCENT = (200, 255, 77)
CYAN = (98, 232, 255)
TEXT = (244, 245, 247)
MUTED = (154, 162, 174)
MUTED2 = (108, 116, 128)

FONT = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf"
import os
FONT_B = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Bold.otf"
if not os.path.exists(FONT_B):
    FONT_B = FONT
MONO = "/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf"

def f(path, size):
    return ImageFont.truetype(path, size)

img = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(img)

# glow top-left
glow = Image.new("RGB", (W, H), (0, 0, 0))
gd = ImageDraw.Draw(glow)
for r in range(520, 0, -12):
    a = (1 - r / 520) ** 2
    gd.ellipse([420 - r, -240 - r, 420 + r, -240 + r],
               fill=(int(200 * a * 0.22), int(255 * a * 0.22), int(77 * a * 0.22)))
img = Image.blend(img, Image.blend(img, glow, 0.9), 0.9)
d = ImageDraw.Draw(img)

# grid
for x in range(0, W, 56):
    d.line([(x, 0), (x, H)], fill=(13, 14, 17))
for y in range(0, H, 56):
    d.line([(0, y), (W, y)], fill=(13, 14, 17))

# logo mark
d.rounded_rectangle([80, 72, 128, 120], radius=14, fill=ACCENT)
d.text((95, 80), "C", font=f(FONT_B, 34), fill=(16, 19, 10))

d.text((142, 82), "캠퍼스 계산기", font=f(FONT_B, 27), fill=TEXT)
d.text((142, 124), "대학생 · 자취생 3-in-1", font=f(FONT, 15), fill=MUTED2)

# headline
d.text((80, 180), "장학금 · 월세 · 알바비,", font=f(FONT_B, 62), fill=TEXT)
d.text((80, 256), "숫자로 먼저", font=f(FONT_B, 62), fill=TEXT)
d.text((80 + d.textlength("숫자로 먼저", font=f(FONT_B, 62)) + 18, 256), "확인", font=f(FONT_B, 62), fill=ACCENT)
d.text((82, 342), "2027 국가장학금 5구간 · 원룸 실월세 · 주휴수당 실수령액", font=f(FONT, 24), fill=MUTED)

# cards
cards = [("01", "국가장학금", "가~마 5구간"), ("02", "원룸 실월세", "공과금 포함"), ("03", "알바 주휴수당", "4대보험 · 3.3%")]
cw, ch, gap = 336, 118, 24
x0 = 80
y0 = 420
for i, (num, title, sub) in enumerate(cards):
    x = x0 + i * (cw + gap)
    d.rounded_rectangle([x, y0, x + cw, y0 + ch], radius=18, fill=SURF, outline=(38, 41, 46), width=2)
    d.text((x + 22, y0 + 20), num, font=f(MONO, 15), fill=ACCENT)
    d.text((x + 22, y0 + 44), title, font=f(FONT_B, 25), fill=TEXT)
    d.text((x + 22, y0 + 82), sub, font=f(FONT, 17), fill=MUTED2)

# url
d.text((82, 566), "appl3juic2.github.io/campus-life-calc", font=f(MONO, 17), fill=MUTED)

img.save("og.png", "PNG", optimize=True)
print("saved og.png", img.size)
