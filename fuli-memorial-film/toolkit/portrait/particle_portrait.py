"""Premium particle redraw of a cut-out portrait (RGBA PNG/WebP you own or are licensed to use).
Set PORTRAIT=path/to/cutout.png (and optionally OUT_DIR). No portrait ships with this repo.

ONE particle set is built in subject space (source pixels, 1532x1026) and split into layers:
  0 body     tonal fill: density follows local-contrast luminance, colour mapped to the gold palette
             (silver hair, warm gold skin, white collar, wine-red tie, steel-blue suit)
  1 feature  structure lines: glasses frame, eyes, nose, mouth, ear (luminance edges inside the face)
  2 contour  silhouette rim, brighter on the side facing the light (upper right)
  3 escape   motes leaving the hair (up-left) and the jacket dissolving at the bottom; carry a drift vector
Canvas-space extras: gold dust arc + glints, ambient dust, bokeh, background, soft under-glow, bloom.

Run:
  python particle_portrait.py stills        -> composites, layer PNGs, layer sheet, particle data
  python particle_portrait.py anim [t,...]  -> 6 s 9:16 assemble test (or only the frames at t)
"""
import os, sys, json, math, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

ROOT = os.getcwd()
OUT = os.environ.get("OUT_DIR", os.path.join(ROOT, "out", "portrait_particles"))
os.makedirs(OUT, exist_ok=True)
SRC = np.asarray(Image.open(os.environ["PORTRAIT"]).convert("RGBA")).astype(np.float32) / 255
SH, SW = SRC.shape[:2]
RGB, ALPHA = SRC[..., :3], SRC[..., 3]

SIGMAS = (0.55, 1.15, 2.8)   # size classes: fine / small / soft
GAINS = (1.0, 3.4, 15.0)     # keeps bigger particles about as bright as fine ones
LAYER_GAIN = {0: 1.0, 1: 0.42, 2: 0.30, 3: 0.9}
EXPOSURE = 1.12

GOLD = np.array([1.0, 0.78, 0.46]); GOLD_PALE = np.array([1.0, 0.89, 0.68])
NAVY_TOP = np.array([3, 6, 16]) / 255; NAVY_BOT = np.array([11, 17, 40]) / 255

LAYOUTS = {
    # same framing as the upgraded portrait: 16:9-ish landscape with the face on the right, 9:16 with a title zone
    "横版": dict(W=1915, H=1282, s=1.25, left=0, top=0, halo=(1437, 412), seed_pt=(420, 330),
               path=((1890, 660), (1330, -90), (180, 470)), width=30),
    "竖版": dict(W=1080, H=1920, s=1.10, left=700 - int(1180 * 1.10), top=1920 - int(1026 * 1.10), halo=(667, 1155),
               seed_pt=(300, 430), path=((1030, 1189), (760, 409), (60, 669)), width=34),
}

# ------------------------------------------------------------------ helpers
def g(a, s):
    if a.ndim == 3:
        return ndimage.gaussian_filter(a, (s, s, 0))
    return ndimage.gaussian_filter(a, s)

def s2l(c):
    c = np.clip(c, 0, None)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

def l2s(c):
    c = np.clip(c, 0, None)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)

def aces(x):
    x = np.clip(x, 0, None)
    return np.clip(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0, 1)

def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)

def sizes(rng, n, p1, p2):
    r = rng.random(n)
    return np.where(r < p2, 2, np.where(r < p1 + p2, 1, 0)).astype(np.float32)

def sample(w, n, rng):
    p = np.clip(w, 0, None).ravel().astype(np.float64)
    p /= p.sum()
    idx = rng.choice(p.size, n, p=p)
    y, x = np.divmod(idx, SW)
    return x + rng.random(n), y + rng.random(n), idx

def bezier(p0, p1, p2, t):
    p0, p1, p2 = (np.asarray(p, np.float32) for p in (p0, p1, p2))
    t = t[:, None]
    return (1 - t) ** 2 * p0 + 2 * (1 - t) * t * p1 + t ** 2 * p2

def blur_down(P, k, s):
    """gaussian blur at 1/k resolution, upsampled back (cheap wide bloom)"""
    H, W = P.shape[:2]
    h, w = H // k, W // k
    d = P[:h * k, :w * k].reshape(h, k, w, k, 3).mean((1, 3))
    d = g(d, s)
    up = ndimage.zoom(d, (H / h, W / w, 1), order=1)
    out = np.zeros_like(P); out[:up.shape[0], :up.shape[1]] = up[:H, :W]
    return out

# ------------------------------------------------------------------ subject analysis
def analyse():
    yy, xx = np.mgrid[0:SH, 0:SW].astype(np.float32)
    L = RGB @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    Lc = np.clip(L + 0.85 * (L - g(L, 18)), 0, 1)
    mx, mn = RGB.max(-1), RGB.min(-1)
    sat = (mx - mn) / (mx + 1e-4)
    fade = np.clip((SH - 8 - yy) / (SH * 0.22), 0, 1) ** 1.3
    A = ALPHA * fade
    hair = smooth(0.24, 0.12, sat) * smooth(0.45, 0.65, L) * (yy < 600)
    shirt = smooth(0.22, 0.10, sat) * smooth(0.55, 0.75, L) * (yy > 640)
    tie = np.clip((RGB[..., 0] - 1.6 * RGB[..., 1]) * 4, 0, 1) * (yy > 880) * (xx > 880) * (xx < 1180)
    suit = smooth(0.28, 0.12, L) * (yy > 600) * (ALPHA > 0.5)
    face = ((ALPHA > 0.5) & (yy < 690) & ~((xx > 1370) & (yy > 600))).astype(np.float32)
    t = Lc[..., None]
    amber, gold, cream = np.array([0.60, 0.40, 0.25]), np.array([1.0, 0.74, 0.40]), np.array([1.0, 0.93, 0.82])
    ramp = amber * (1 - t) ** 2 + gold * 2 * t * (1 - t) + cream * t ** 2
    nat = RGB / (RGB.mean(-1, keepdims=True) + 1e-3)
    col = ramp * (1 + 0.18 * (nat - 1))
    def mix(c, tgt, w):
        return c * (1 - w[..., None]) + np.array(tgt) * w[..., None]
    col = mix(col, (0.86, 0.90, 1.0), 0.6 * hair)    # silver hair
    col = mix(col, (0.95, 0.95, 1.0), 0.5 * shirt)   # white collar
    col = mix(col, (1.0, 0.28, 0.22), 0.75 * tie)    # the red tie stays red
    col = mix(col, (0.42, 0.52, 0.85), 0.7 * suit)   # dark suit -> steel blue
    col = np.clip(col, 0, 1).astype(np.float32)
    return dict(yy=yy, xx=xx, L=L, Lc=Lc, A=A, fade=fade, shirt=shirt, face=face, col=col)

FIELDS = ["x", "y", "z", "size", "r", "g", "b", "bright", "phase", "layer", "dx", "dy"]
LAYER_NAMES = {0: "body 主体填充", 1: "feature 结构线", 2: "contour 轮廓光", 3: "escape 逸散"}

def build(seed=11):
    rng = np.random.default_rng(seed)
    M = analyse()
    Lc, A, col = M["Lc"], M["A"], M["col"]
    colf, Lcf = col.reshape(-1, 3), Lc.ravel()

    def pack(x, y, layer, size, bright, colr, z, dx=None, dy=None):
        n = len(x)
        P = np.zeros((n, 12), np.float32)
        P[:, 0], P[:, 1], P[:, 2], P[:, 3] = x, y, z, size
        P[:, 4:7] = colr; P[:, 7] = bright
        P[:, 8] = rng.uniform(0, 2 * np.pi, n); P[:, 9] = layer
        if dx is not None:
            P[:, 10], P[:, 11] = dx, dy
        return P

    # 0 body
    dens = A * (0.012 + 0.022 * M["face"] + Lc ** 1.9) * (1 - 0.45 * M["shirt"])
    n = 320000
    x, y, idx = sample(dens, n, rng)
    br = rng.uniform(0.25, 1.0, n) ** 1.6
    sp = rng.random(n) < 0.015; br[sp] *= 3.0
    body = pack(x, y, 0, sizes(rng, n, 0.10, 0.012), br, colf[idx], 0.04 * Lcf[idx] + rng.normal(0, 0.01, n))

    # 1 features
    gy, gx = np.gradient(g(Lc, 1.4)); mag = np.hypot(gx, gy)
    fs = g(M["face"], 4)
    Mg = mag * fs; Mg /= np.percentile(Mg[M["face"] > 0], 99)
    dark = ((M["L"] < 0.33) & (ALPHA > 0.5)).astype(np.float32) * M["face"]
    gy2, gx2 = np.gradient(g(dark, 1.2)); de = np.hypot(gx2, gy2)
    de /= np.percentile(de[de > 0], 99) + 1e-6
    E = Mg + 0.8 * de * fs
    n = 90000
    x, y, idx = sample(np.clip(E - 0.35, 0, None) ** 1.3, n, rng)
    feat = pack(x, y, 1, sizes(rng, n, 0.05, 0), rng.uniform(0.4, 1.0, n) ** 1.2 * 1.15,
                colf[idx] * 0.35 + GOLD_PALE * 0.65, 0.05 + rng.normal(0, 0.005, n))

    # 2 contour
    band = np.clip(g(A, 1.2) - g(A, 4.5), 0, 1)
    gAy, gAx = np.gradient(g(A, 2.0))
    vx, vy = SW + 300 - M["xx"], -300 - M["yy"]
    facing = np.clip(-(gAx * vx + gAy * vy) / (np.hypot(vx, vy) + 1e-3) / (np.hypot(gAx, gAy) + 1e-6), 0, 1)
    n = 45000
    low = 0.12 + 0.88 * np.clip((700 - M["yy"]) / 150, 0, 1)   # quieter outline on the jacket
    x, y, idx = sample(band * (0.25 + 1.2 * facing ** 1.5) * low, n, rng)
    cont = pack(x, y, 2, sizes(rng, n, 0.15, 0.01), rng.uniform(0.4, 1.0, n),
                np.tile(GOLD_PALE, (n, 1)), 0.06 + rng.normal(0, 0.01, n))

    # 3a escape: motes lifting off the hair, toward the empty side
    up = np.clip((620 - M["yy"]) / 620, 0, 1) ** 1.2
    n = 22000
    x, y, idx = sample(band * up + 1e-9, n, rng)
    Ld = rng.exponential(60, n) + 4
    ang = np.deg2rad(rng.normal(-115, 25, n))
    dx, dy = np.cos(ang) * Ld, np.sin(ang) * Ld
    wob = np.sin(Ld / 35 + rng.uniform(0, 6.28, n)) * Ld * 0.22
    dx, dy = dx - np.sin(ang) * wob, dy + np.cos(ang) * wob
    escA = pack(x, y, 3, sizes(rng, n, 0.15, 0.02), rng.uniform(0.3, 1.0, n) * np.exp(-Ld / 140),
                colf[idx] * 0.4 + GOLD_PALE * 0.6, 0.08 + rng.normal(0, 0.03, n), dx, dy)
    # 3b the jacket dissolving into dust at the bottom
    bw = ALPHA * (1 - M["fade"]) * (0.02 + Lc ** 1.5)
    n = 10000
    x, y, idx = sample(bw + 1e-9, n, rng)
    Ld = rng.exponential(28, n) + 3
    ang = np.deg2rad(rng.normal(-90, 60, n))
    escB = pack(x, y, 3, sizes(rng, n, 0.12, 0.01), rng.uniform(0.2, 0.8, n) * 0.7,
                colf[idx] * 0.6 + GOLD * 0.4, 0.02 + rng.normal(0, 0.03, n), np.cos(ang) * Ld, np.sin(ang) * Ld)

    P = np.concatenate([body, feat, cont, escA, escB])
    soft = (g(Lc * A, 2.5)[..., None] * col).astype(np.float32)   # subject-space under-glow texture
    return P, soft

# ------------------------------------------------------------------ canvas-space extras
def make_stream(rng, n=60000, n_glint=14):
    S = dict(t=rng.uniform(0, 1, n) ** 0.8, off=rng.normal(0, 1, (n, 2)).astype(np.float32),
             br=rng.uniform(0.15, 1.0, n) ** 3 * 1.1, sz=sizes(rng, n, 0.08, 0.004),
             phase=rng.uniform(0, 6.28, n))
    S["glint"] = rng.choice(np.nonzero(S["t"] < 0.85)[0], n_glint, replace=False)
    S["glint_len"] = rng.uniform(10, 26, n_glint); S["glint_amp"] = rng.uniform(0.5, 1.0, n_glint)
    return S

def stream_pos(S, lay, shift=0.0):
    t = (S["t"] + shift) % 1.0
    P = bezier(*lay["path"], t)
    spread = lay["width"] * (0.25 + 1.4 * t)
    return P + S["off"] * spread[:, None], t

def make_ambient(rng, n=1800, n_bokeh=16):
    return dict(u=rng.random((n, 2)).astype(np.float32), br=rng.uniform(0.05, 0.6, n) ** 2,
                sz=sizes(rng, n, 0.25, 0.05), phase=rng.uniform(0, 6.28, n),
                bok=rng.random((n_bokeh, 2)), bok_r=rng.uniform(0.003, 0.010, n_bokeh) * rng.choice([1, 1, 1, 1.8], n_bokeh),
                bok_a=rng.uniform(0.008, 0.035, n_bokeh))

def background(lay, halo_k=1.0):
    W, H = lay["W"], lay["H"]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    bg = s2l(NAVY_TOP + (NAVY_BOT - NAVY_TOP) * (yy / H)[..., None] ** 1.3)
    hx, hy = lay["halo"]
    rh = np.hypot((xx - hx) / W, (yy - hy) / H)
    bg += (np.exp(-(rh / 0.22) ** 2) * 0.07 * halo_k)[..., None] * s2l(np.array([0.95, 0.72, 0.42]))
    bg += (np.exp(-(rh / 0.50) ** 2) * 0.03 * halo_k)[..., None] * s2l(np.array([0.55, 0.45, 0.62]))
    # faint guilloche rosette (banknote engraving), centred on the halo
    dx, dy = xx - hx, yy - hy
    r = np.hypot(dx, dy); th = np.arctan2(dy, dx)
    pat = np.zeros((H, W), np.float32)
    for amp, freq, ph in [(14, 18, 0.0), (10, 24, 1.3), (8, 30, 2.1)]:
        rr = r + amp * np.sin(freq * th + ph)
        pat += np.clip(1 - np.abs(((rr / 22.0) % 1.0) - 0.5) * 2 / 0.08, 0, 1) * 0.33
    rmax = max(W, H) * 0.55
    pat *= np.clip(1 - r / rmax, 0, 1) ** 1.5 * np.clip(r / (rmax * 0.18), 0, 1)
    bg += (pat * 0.022)[..., None] * GOLD
    return bg.astype(np.float32)

def soft_canvas(soft, lay):
    W, H, s, left, top = lay["W"], lay["H"], lay["s"], lay["left"], lay["top"]
    nh, nw = int(SH * s), int(SW * s)
    big = ndimage.zoom(soft, (nh / SH, nw / SW, 1), order=1)
    out = np.zeros((H, W, 3), np.float32)
    ys, xs, ye, xe = max(0, top), max(0, left), min(H, top + nh), min(W, left + nw)
    out[ys:ye, xs:xe] = big[ys - top:ye - top, xs - left:xe - left]
    return s2l(out)

def alpha_canvas(lay):
    W, H, s, left, top = lay["W"], lay["H"], lay["s"], lay["left"], lay["top"]
    nh, nw = int(SH * s), int(SW * s)
    big = ndimage.zoom(ALPHA, (nh / SH, nw / SW), order=1)
    out = np.zeros((H, W), np.float32)
    ys, xs, ye, xe = max(0, top), max(0, left), min(H, top + nh), min(W, left + nw)
    out[ys:ye, xs:xe] = big[ys - top:ye - top, xs - left:xe - left]
    return g(out, 3)

# ------------------------------------------------------------------ rendering
def splat(W, H, X, Y, C, cls):
    """bilinear splat of coloured particles, one gaussian per size class"""
    out = np.zeros((H, W, 3), np.float32)
    for k, sig in enumerate(SIGMAS):
        m = (cls == k) & (X >= 0) & (X < W - 1) & (Y >= 0) & (Y < H - 1)
        if not m.any():
            continue
        x, y, c = X[m], Y[m], C[m]
        x0, y0 = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64)
        fx, fy = x - x0, y - y0
        buf = np.zeros((3, H * W), np.float64)
        for ddx, ddy, wt in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)):
            idx = (y0 + ddy) * W + x0 + ddx
            for ch in range(3):
                buf[ch] += np.bincount(idx, weights=wt * c[:, ch], minlength=H * W)
        out += g(buf.reshape(3, H, W).transpose(1, 2, 0).astype(np.float32), sig) * GAINS[k]
    return out

def glints(W, H, pts, lens, amps):
    gl = np.zeros((H, W), np.float32)
    for (x, y), L, a in zip(pts, lens, amps):
        x, y, L = int(x), int(y), int(L * W / 1900 + 4)
        if a <= 0 or not (0 <= x < W and 0 <= y < H):
            continue
        xs = np.arange(-L, L + 1); fall = np.exp(-np.abs(xs) / (L * 0.28)) * a
        for d, v in zip(xs, fall):
            if 0 <= x + d < W: gl[y, x + d] += v
            if 0 <= y + d < H: gl[y + d, x] += v
    gl = g(gl, 0.7) * 1.6 + g(gl, 3) * 0.6
    return gl[..., None] * s2l(GOLD_PALE)

def bokeh(W, H, A, dy=0.0):
    out = np.zeros((H, W), np.float32)
    for (u, v), r, a in zip(A["bok"], A["bok_r"], A["bok_a"]):
        bx, by, r = u * W, (0.05 + 0.9 * v) * H + dy, r * W
        x0, x1, y0, y1 = int(max(0, bx - r - 3)), int(min(W, bx + r + 3)), int(max(0, by - r - 3)), int(min(H, by + r + 3))
        if x1 <= x0 or y1 <= y0:
            continue
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
        dd = np.hypot(xx - bx, yy - by)
        out[y0:y1, x0:x1] += np.clip((r - dd) / 1.5, 0, 1) * (0.55 + 0.45 * np.clip(dd / r, 0, 1) ** 4) * a
    return g(out, 1.6)[..., None] * s2l(GOLD)

def bloom(P):
    return g(P, 2.5) * 0.12 + blur_down(P, 4, 4) * 0.20 + blur_down(P, 8, 9) * 0.20

def finish(img, W, H, rng, vignette=0.38):
    out = l2s(aces(img * EXPOSURE))
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    v = np.hypot((xx - W / 2) / (W * 0.62), (yy - H / 2) / (H * 0.62))
    out = out * (1 - vignette * np.clip(v - 0.35, 0, 1) ** 1.6)[..., None]
    out = out + rng.normal(0, 0.008, (H, W, 1))
    return (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)

def subject_layers(P, lay, drift=1.0, bright=None):
    W, H, s = lay["W"], lay["H"], lay["s"]
    X = lay["left"] + (P[:, 0] + P[:, 10] * drift) * s
    Y = lay["top"] + (P[:, 1] + P[:, 11] * drift) * s
    C = s2l(P[:, 4:7]) * (P[:, 7] if bright is None else bright)[:, None]
    out = {}
    for k in range(4):
        m = P[:, 9] == k
        out[k] = splat(W, H, X[m], Y[m], C[m] * LAYER_GAIN[k], P[m, 3])
    return out

def to_rgba(lin, W, H):
    """additive pass -> RGBA (unpremultiplied); over a dark plate normal blending ~ add/screen"""
    c = l2s(aces(lin * EXPOSURE))
    a = np.clip(c.max(-1), 0, 1)
    rgb = np.where(a[..., None] > 1e-4, c / np.maximum(a[..., None], 1e-4), 0)
    return np.dstack([(np.clip(rgb, 0, 1) * 255 + .5).astype(np.uint8), (a * 255 + .5).astype(np.uint8)])

FONT = os.environ.get("CJK_FONT", "C:/Windows/Fonts/msyh.ttc")

def stills(P, soft):
    rng = np.random.default_rng(7)
    S = make_stream(np.random.default_rng(21)); A = make_ambient(np.random.default_rng(31))
    for name, lay in LAYOUTS.items():
        W, H = lay["W"], lay["H"]
        L = subject_layers(P, lay)
        pos, t = stream_pos(S, lay)
        st = splat(W, H, pos[:, 0], pos[:, 1], s2l(GOLD)[None] * ((1 - t) ** 0.7 * S["br"])[:, None], S["sz"])
        st += g(st, 10) * 0.8
        st *= (1 - 0.85 * alpha_canvas(lay))[..., None]
        gp = pos[S["glint"]]
        st += glints(W, H, gp, S["glint_len"], S["glint_amp"] * (1 - t[S["glint"]] * 0.6))
        amb = splat(W, H, A["u"][:, 0] * W, A["u"][:, 1] * H, s2l(GOLD_PALE)[None] * A["br"][:, None], A["sz"])
        amb += bokeh(W, H, A)
        sf = soft_canvas(soft, lay) * 0.07
        bg = background(lay)
        parts = L[0] + L[1] + L[2] + L[3] + st
        bl = bloom(parts + sf)
        img = bg + sf + parts + amb + bl
        Image.fromarray(finish(img, W, H, rng)).save(os.path.join(OUT, f"粒子转绘_{name}.png"))
        # compositing layers
        d = os.path.join(OUT, f"分层_{name}"); os.makedirs(d, exist_ok=True)
        Image.fromarray((np.clip(l2s(aces(bg * EXPOSURE)), 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(d, "00_背景.png"))
        layers = [("01_柔光底", sf), ("02_主体填充粒子", L[0]), ("03_结构线粒子", L[1]), ("04_轮廓光粒子", L[2]),
                  ("05_逸散粒子", L[3]), ("06_金尘弧线与星芒", st), ("07_环境浮尘与光斑", amb), ("08_辉光bloom", bl)]
        for fn, lin in layers:
            Image.fromarray(to_rgba(lin, W, H)).save(os.path.join(d, fn + ".png"))
        if name == "竖版":
            sheet(layers, bg, W, H, os.path.join(OUT, "分层结构_竖版.jpg"))
        print("saved", name, flush=True)

def sheet(layers, bg, W, H, path):
    tw, th = 270, 480
    cols = [("合成", None)] + [(n, l) for n, l in layers[1:7]]
    im = Image.new("RGB", (tw * len(cols) + 10 * (len(cols) + 1), th + 70), (6, 8, 16))
    dr = ImageDraw.Draw(im); f = ImageFont.truetype(FONT, 20)
    comp = Image.open(os.path.join(OUT, "粒子转绘_竖版.png")).resize((tw, th), Image.LANCZOS)
    for i, (n, l) in enumerate(cols):
        x = 10 + i * (tw + 10)
        tile = comp if l is None else Image.fromarray((np.clip(l2s(aces(l * EXPOSURE)), 0, 1) * 255).astype(np.uint8)).resize((tw, th), Image.LANCZOS)
        im.paste(tile, (x, 10))
        dr.text((x + tw // 2, th + 40), n.split("_", 1)[-1], font=f, fill=(225, 205, 160), anchor="mm")
    im.save(path, quality=92)

def export_data(P, soft):
    d = os.path.join(OUT, "粒子数据"); os.makedirs(d, exist_ok=True)
    P.astype("<f4").tofile(os.path.join(d, "particles.bin"))
    rng = np.random.default_rng(5)
    lite = P[rng.random(len(P)) < 0.25]
    lite.astype("<f4").tofile(os.path.join(d, "particles_lite.bin"))
    Image.fromarray((np.clip(soft, 0, 1) * 255).astype(np.uint8)).save(os.path.join(d, "soft_glow_subject.png"))
    counts = {LAYER_NAMES[k]: int((P[:, 9] == k).sum()) for k in range(4)}
    meta = dict(
        format="little-endian float32, row-major, 12 floats per particle",
        fields=FIELDS, count=int(len(P)), count_lite=int(len(lite)), per_layer=counts,
        subject_space=dict(width=SW, height=SH, note="x,y in source-image pixels of the PORTRAIT file; canvas = left + x*s, top + y*s"),
        layouts={k: dict(W=v["W"], H=v["H"], s=v["s"], left=v["left"], top=v["top"]) for k, v in LAYOUTS.items()},
        field_notes=dict(z="relative depth for parallax (0..~0.15)", size="0 fine, 1 small, 2 soft (gaussian sigma 0.55/1.15/2.8 px at 1x)",
                         rgb="sRGB 0..1", bright="linear intensity, blend additively", phase="0..2pi, for twinkle",
                         layer="0 body / 1 feature / 2 contour / 3 escape", dx_dy="escape drift in subject pixels at full dispersal; 0 for other layers"),
        render="additive blending on the navy plate, then bloom + ACES tonemap, as in scripts/portrait_particles.py")
    with open(os.path.join(d, "meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
    print("data", counts, "lite", len(lite))

# ------------------------------------------------------------------ assemble animation (9:16 test)
def anim(P, soft, only=None, fps=30, dur=6.0):
    lay = LAYOUTS["竖版"]; W, H = lay["W"], lay["H"]
    rng = np.random.default_rng(9)
    S = make_stream(np.random.default_rng(21)); A = make_ambient(np.random.default_rng(31))
    bg_h = background(lay); bg_n = background(lay, 0.0); sf_full = soft_canvas(soft, lay) * 0.07; a_cv = alpha_canvas(lay)
    s, left, top = lay["s"], lay["left"], lay["top"]
    TX, TY = left + P[:, 0] * s, top + P[:, 1] * s
    sx, sy = lay["seed_pt"]
    n = len(P)
    dist = np.hypot(TX - sx, TY - sy); dist /= dist.max()
    key = dist + 0.28 * rng.random(n)
    order = key.argsort().argsort() / n
    delay = 0.7 + 2.3 * order
    travel = rng.uniform(0.9, 1.5, n)
    vx, vy = TX - sx, TY - sy
    bend = rng.normal(0, 0.32, n)
    CX = sx + vx * 0.5 - vy * bend; CY = sy + vy * 0.5 + vx * bend
    tw_f = rng.uniform(0.4, 1.1, n)
    col = s2l(P[:, 4:7]) * np.array([LAYER_GAIN[int(k)] for k in range(4)])[P[:, 9].astype(int)][:, None]
    times = [i / fps for i in range(int(dur * fps))] if only is None else only
    proc = None
    if only is None:
        proc = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                                 "-r", str(fps), "-i", "-", "-c:v", "libx264", "-crf", "15", "-preset", "slow",
                                 "-pix_fmt", "yuv420p", "-movflags", "+faststart", os.path.join(OUT, "粒子聚合_动画测试_竖版.mp4")],
                                stdin=subprocess.PIPE)
    for fi, t in enumerate(times):
        p = np.clip((t - delay) / travel, 0, 1)
        e = np.where(p < 0.5, 4 * p ** 3, 1 - (-2 * p + 2) ** 3 / 2)
        drift = np.clip((t - 3.3) / 2.7, 0, 1) ** 0.8
        X = (1 - e) ** 2 * sx + 2 * (1 - e) * e * CX + e ** 2 * (TX + P[:, 10] * s * drift)
        Y = (1 - e) ** 2 * sy + 2 * (1 - e) * e * CY + e ** 2 * (TY + P[:, 11] * s * drift)
        vis = smooth(0.0, 0.12, p) * (0.55 + 0.45 * e) * (p > 0)
        hold = smooth(3.0, 4.5, t)
        twk = 1 - 0.18 * hold * (0.5 + 0.5 * np.sin(P[:, 8] + t * 2 * np.pi * tw_f))
        C = col * (P[:, 7] * vis * twk)[:, None]
        img = splat(W, H, X, Y, C, P[:, 3])
        # the seed of light: appears, breathes, hands its light over to the figure
        seed_a = smooth(0.0, 0.6, t) * (1 - smooth(2.6, 3.6, t)) * (1 + 0.15 * np.sin(t * 5))
        if seed_a > 0:
            yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
            r2 = (xx - sx) ** 2 + (yy - sy) ** 2
            img += (np.exp(-r2 / 18) * 3.0 + np.exp(-r2 / 400) * 0.35)[..., None] * s2l(GOLD_PALE) * seed_a
        sa = smooth(3.5, 4.8, t)
        if sa > 0:
            pos, ts = stream_pos(S, lay, shift=0.04 * (t - dur))
            st = splat(W, H, pos[:, 0], pos[:, 1], s2l(GOLD)[None] * ((1 - ts) ** 0.7 * S["br"] * sa)[:, None], S["sz"])
            st += g(st, 10) * 0.8
            st *= (1 - 0.85 * a_cv)[..., None]
            gi = S["glint"]
            amp = S["glint_amp"] * (1 - ts[gi] * 0.6) * sa * (0.6 + 0.4 * np.sin(t * 3 + np.arange(len(gi))))
            img += st + glints(W, H, pos[gi], S["glint_len"], amp)
        drift_y = -(t - dur) * 6
        au = A["u"].copy(); au[:, 1] = (au[:, 1] - (t - dur) * 0.006) % 1
        amb = splat(W, H, au[:, 0] * W, au[:, 1] * H, s2l(GOLD_PALE)[None] * (A["br"] * (0.7 + 0.3 * np.sin(A["phase"] + t * 2)))[:, None], A["sz"])
        amb += bokeh(W, H, A, dy=drift_y)
        sf = sf_full * smooth(3.2, 4.4, t)
        img += sf
        bg = bg_n + (bg_h - bg_n) * smooth(2.2, 4.2, t)
        frame = finish(bg + amb + img + bloom(img), W, H, rng)
        if proc:
            proc.stdin.write(frame.tobytes())
            if fi % 15 == 0:
                print(f"frame {fi}/{len(times)}", flush=True)
        else:
            Image.fromarray(frame).save(os.path.join(OUT, f"anim_t{t:.1f}.png"))
            print("saved t", t, flush=True)
    if proc:
        proc.stdin.close(); proc.wait()
        print("video done")

if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "stills"
    P, soft = build()
    print("particles", len(P), flush=True)
    if mode in ("stills", "all"):
        stills(P, soft); export_data(P, soft)
    if mode in ("anim", "all"):
        only = [float(v) for v in sys.argv[2].split(",")] if len(sys.argv) > 2 else None
        anim(P, soft, only)
