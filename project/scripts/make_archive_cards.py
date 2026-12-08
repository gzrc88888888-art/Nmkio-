# Bake the archival "cards" shown in the film (v2, from the v10 review): the real photo / paper figure on paper
# stock, a typed label and a one-line source.  Type is sized from the card's ON-SCREEN width so the label is
# ~30 px and the source ~19 px in the 1080x1920 frame (src/scenes/Archive.tsx uses the same widths).
# in: archive_src/*  out: public/archive/card_<id>.png      usage: python scripts/make_archive_cards.py
# (v1 cards + script are kept in archive_src/v1_cards/)
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "archive_src")
OUT = os.path.join(ROOT, "public", "archive")
os.makedirs(OUT, exist_ok=True)
TYPE = os.path.join(ROOT, "public", "fonts", "CourierPrime-Regular.ttf")
MONO = os.path.join(ROOT, "public", "fonts", "JetBrainsMono.ttf")
LABEL_PX, SOURCE_PX = 30, 19  # on-screen type sizes

# id: file, kind, crop (fractions) , on-screen card width (px), label, source, grade, annotate
CARDS = {
    "turing": ("turing_1951.jpg", "photo", None, 400,
               "ALAN TURING, 1951", "Photo: Elliott & Fry · PD", "mono", None),
    "vax": ("vax_11_780.jpg", "photo", (0.27, 0.06, 0.98, 0.97), 350,
            "DEC VAX-11/780", "Photo: Joe Mabel · CC BY-SA 3.0", "color", None),
    "mark1": ("mark1_perceptron_manual_fig2.png", "page", (0.36, 0.02, 0.99, 0.97), 400,
              "MARK I PERCEPTRON", "Operators' manual, 1960 · PD", "soft", None),
    "alexnet": ("alexnet_fig2_400dpi.png", "page", (0.205, 0.19, 0.745, 0.905), 820,
                "ALEXNET · NeurIPS 2012 · FIG. 2", "Krizhevsky, Sutskever & Hinton · © the authors", "page", "gpus"),
    "transformer": ("attention_fig1.png", "page", None, 430,
                    "TRANSFORMER, 2017", "Vaswani et al. · CC BY-SA 4.0", "page", None),
}

rng = np.random.default_rng(7)


def paper(w, h, base):
    """Off-white paper with fibre noise and a soft uneven tone."""
    a = np.ones((h, w, 3), np.float32) * np.array(base, np.float32)
    n = rng.normal(0, 1, (h // 2 + 1, w // 2 + 1)).astype(np.float32)
    n = np.array(Image.fromarray(((n * 18) + 128).clip(0, 255).astype(np.uint8)).resize((w, h), Image.BILINEAR), np.float32) - 128
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    tone = 1 - 0.06 * (((xx / w - 0.35) ** 2 + (yy / h - 0.4) ** 2) ** 0.5)
    a = a * tone[..., None] + n[..., None] * 0.08
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))


def wrap(probe, text, f, maxw):
    """Greedy wrap at ' · ', then at spaces if a part is still too long."""
    out, cur = [], ""
    for part in text.split(" · "):
        t = part if not cur else cur + " · " + part
        if probe.textlength(t, font=f) <= maxw or not cur:
            cur = t
        else:
            out.append(cur); cur = part
    out.append(cur)
    res = []
    for line in out:
        while probe.textlength(line, font=f) > maxw and " " in line:
            words = line.split(" "); k = len(words) - 1
            while k > 1 and probe.textlength(" ".join(words[:k]), font=f) > maxw: k -= 1
            res.append(" ".join(words[:k])); line = " ".join(words[k:])
        res.append(line)
    return res


manifest = {}
for cid, (fn, kind, crop, screen_w, label, source, grade, annotate) in CARDS.items():
    im = Image.open(os.path.join(SRC, fn)).convert("RGB")
    if crop:
        w, h = im.size
        im = im.crop((int(crop[0] * w), int(crop[1] * h), int(crop[2] * w), int(crop[3] * h)))
    IW = 1400
    im = im.resize((IW, int(im.height * IW / im.width)), Image.LANCZOS)
    if grade == "mono":
        im = ImageOps.grayscale(im).convert("RGB")
        im = Image.fromarray((np.array(im, np.float32) * np.array([1.0, 0.985, 0.95])).clip(0, 255).astype(np.uint8))
    elif grade == "soft":  # high-contrast manual scan: lift blacks a little so it reads as print, not as a cut-out
        a = np.array(ImageOps.grayscale(im), np.float32)
        a = 28 + a * (232 - 28) / 255
        im = Image.fromarray(np.stack([a, a * 0.985, a * 0.95], -1).clip(0, 255).astype(np.uint8))
    elif grade == "color":
        a = np.array(im, np.float32); g = a.mean(2, keepdims=True)
        im = Image.fromarray((g + (a - g) * 0.7).clip(0, 255).astype(np.uint8))
    m = int(IW * (0.07 if kind == "photo" else 0.06))
    extra_r = int(IW * 0.13) if annotate == "gpus" else 0  # right margin for our own annotation
    W = IW + 2 * m + extra_r
    s = screen_w / W  # on-screen px per card px
    s1, s2 = int(LABEL_PX / s), int(SOURCE_PX / s)
    f1, f2 = ImageFont.truetype(TYPE, s1), ImageFont.truetype(MONO, s2)
    probe = ImageDraw.Draw(Image.new("RGB", (8, 8)))
    L1, L2 = wrap(probe, label, f1, W - 2 * m), wrap(probe, source, f2, W - 2 * m)
    lab_h = int(m * 0.45 + len(L1) * s1 * 1.2 + len(L2) * s2 * 1.35 + m * 0.55)
    H = im.height + 2 * m + lab_h - m
    card = paper(W, H, (236, 231, 219) if kind == "photo" else (242, 240, 233))
    if kind == "page":
        pa = np.array(card, np.float32)
        pa[m:m + im.height, m:m + IW] *= np.array(im, np.float32) / 255.0
        card = Image.fromarray(pa.clip(0, 255).astype(np.uint8))
    else:
        card.paste(im, (m, m))
    d = ImageDraw.Draw(card)
    if annotate == "gpus":
        # our annotation (blue, set apart from the printed figure): one bracket per parallel stream
        ink = np.array(ImageOps.grayscale(im)) < 150
        prof = ink[:, int(IW * 0.1):int(IW * 0.8)].sum(1)
        ys = np.where(prof > prof.max() * 0.08)[0]
        top, bot = ys.min(), ys.max()
        # split at the quietest row near the middle of the drawing
        lo, hi = top + (bot - top) * 0.35, top + (bot - top) * 0.65
        mid = int(lo + np.argmin(prof[int(lo):int(hi)]))
        col = (40, 110, 225)
        fa = ImageFont.truetype(MONO, int(22 / s))
        x0 = m + IW + int(m * 0.35); lw = max(3, int(2.2 / s))
        for (a, b, name) in [(top, mid - 12, "GPU 1"), (mid + 12, int(top + (bot - top) * 0.86), "GPU 2")]:
            ya, yb = m + a, m + b
            d.line([(x0, ya), (x0 + int(18 / s), ya), (x0 + int(18 / s), yb), (x0, yb)], fill=col, width=lw)
            d.text((x0 + int(28 / s), (ya + yb) / 2 - fa.size * 0.6), name, font=fa, fill=col)
    y = m + im.height + int(m * 0.45)
    for t in L1:
        d.text((m, y), t, font=f1, fill=(38, 34, 30)); y += int(s1 * 1.2)
    y += int(s2 * 0.2)
    for t in L2:
        d.text((m, y), t, font=f2, fill=(92, 86, 78)); y += int(s2 * 1.35)
    alpha = Image.new("L", (W, H), 0)
    ImageDraw.Draw(alpha).rectangle((2, 2, W - 3, H - 3), fill=255)
    card.putalpha(alpha.filter(ImageFilter.GaussianBlur(1.2)))
    card.save(os.path.join(OUT, f"card_{cid}.png"))
    manifest[cid] = {"aspect": round(W / H, 4), "screen_w": screen_w, "screen_h": round(screen_w * H / W)}
    print(cid, card.size, manifest[cid])
