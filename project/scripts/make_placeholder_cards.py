"""Bake neutral placeholder archive cards (public/archive/card_<id>.png) so the film renders out of the box.
The five cards sit at fixed narration beats (src/scenes/Archive.tsx). Replace them with licensed photos / figures
by editing CARDS in make_archive_cards.py (put sources in archive_src/) and running that script instead.
"""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "archive")
FONT = os.path.join(ROOT, "public", "fonts", "CourierPrime-Regular.ttf")
os.makedirs(OUT, exist_ok=True)
# id: (aspect w/h as in Archive.tsx, label, caption)
CARDS = {
    "turing": (0.6918, "ALAN TURING, 1951", "replace with a licensed portrait"),
    "vax": (0.8956, "DEC VAX-11/780", "replace with a licensed photograph"),
    "mark1": (0.7403, "MARK I PERCEPTRON", "replace with the 1960 manual figure"),
    "alexnet": (1.7207, "ALEXNET - NEURIPS 2012 - FIG. 2", "replace with the paper figure (check licence)"),
    "transformer": (0.6392, "TRANSFORMER, 2017", "replace with the paper figure (CC BY-SA 4.0)"),
}
for cid, (aspect, label, cap) in CARDS.items():
    h = 1200
    w = int(h * aspect)
    im = Image.new("RGB", (w, h), (236, 228, 212))
    d = ImageDraw.Draw(im)
    f1 = ImageFont.truetype(FONT, int(w * 0.075)) if os.path.exists(FONT) else ImageFont.load_default()
    f2 = ImageFont.truetype(FONT, int(w * 0.045)) if os.path.exists(FONT) else ImageFont.load_default()
    m = int(w * 0.06)
    d.rectangle([m, m, w - m, h - int(h * 0.2)], outline=(120, 110, 96), width=4)
    d.line([m, m, w - m, h - int(h * 0.2)], fill=(170, 160, 146), width=3)
    d.line([m, h - int(h * 0.2), w - m, m], fill=(170, 160, 146), width=3)
    d.text((m, h - int(h * 0.17)), label, font=f1, fill=(40, 36, 30))
    d.text((m, h - int(h * 0.09)), cap, font=f2, fill=(110, 100, 88))
    im.save(os.path.join(OUT, f"card_{cid}.png"))
    print("card", cid, im.size)
