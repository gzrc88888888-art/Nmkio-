"""Rendering core for 《复利》: linear-light point splatting, sprites, line art, text, finish.
Everything is a pure function of time; random numbers are drawn once at import with fixed seeds."""
import os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

W, H = 1080, 1920
SIGMAS = (0.55, 1.15, 2.8)
GAINS = (1.0, 3.4, 15.0)
EXPOSURE = 1.12
GOLD = np.array([1.0, 0.78, 0.46], np.float32)
GOLD_PALE = np.array([1.0, 0.89, 0.68], np.float32)
COOL = np.array([0.62, 0.72, 0.95], np.float32)
NAVY_TOP = np.array([3, 6, 16]) / 255
NAVY_BOT = np.array([11, 17, 40]) / 255

SERIF = os.environ.get("SERIF_FONT", "C:/Windows/Fonts/NotoSerifSC-VF.ttf")
ITAL = os.environ.get("ITALIC_FONT", "C:/Windows/Fonts/georgiai.ttf")

# ------------------------------------------------------------------ math helpers
def clamp(x, a=0.0, b=1.0):
    return np.minimum(np.maximum(x, a), b)

def smooth(e0, e1, x):
    t = clamp((np.asarray(x, np.float64) - e0) / (e1 - e0))
    return t * t * (3 - 2 * t)

def ease(t):  # easeInOutCubic
    t = clamp(np.asarray(t, np.float64))
    return np.where(t < 0.5, 4 * t ** 3, 1 - (-2 * t + 2) ** 3 / 2)

def ease_out(t):
    t = clamp(np.asarray(t, np.float64))
    return 1 - (1 - t) ** 3

def env(t, a, b, fi=0.6, fo=0.4):
    """0→1 at a (fade fi), 1→0 at b (fade fo)"""
    return float(smooth(a, a + fi, t) * (1 - smooth(b - fo, b, t)))

def lerp(a, b, k):
    return a + (b - a) * k

def keyframes(t, keys):
    """keys: [(t, value_tuple)], eased interpolation, clamped"""
    if t <= keys[0][0]:
        return np.array(keys[0][1], np.float64)
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if t <= t1:
            k = float(ease((t - t0) / max(t1 - t0, 1e-6)))
            return np.array(v0, np.float64) + (np.array(v1, np.float64) - np.array(v0, np.float64)) * k
    return np.array(keys[-1][1], np.float64)

def s2l(c):
    c = np.clip(c, 0, None)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

def l2s(c):
    c = np.clip(c, 0, None)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)

def aces(x):
    x = np.clip(x, 0, None)
    return np.clip(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0, 1)

def g(a, s):
    if a.ndim == 3:
        return ndimage.gaussian_filter(a, (s, s, 0))
    return ndimage.gaussian_filter(a, s)

def blur_down(P, k, s):
    h, w = H // k, W // k
    d = P[:h * k, :w * k].reshape(h, k, w, k, 3).mean((1, 3))
    d = g(d, s)
    up = ndimage.zoom(d, (H / h, W / w, 1), order=1)
    out = np.zeros_like(P); out[:up.shape[0], :up.shape[1]] = up[:H, :W]
    return out

# ------------------------------------------------------------------ point batches
class Pts:
    """collects coloured points (linear rgb * intensity) with a size class, then splats once"""
    def __init__(self):
        self.X, self.Y, self.C, self.K = [], [], [], []
    def add(self, x, y, c, k=0):
        x = np.asarray(x, np.float32).ravel(); y = np.asarray(y, np.float32).ravel()
        n = len(x)
        if n == 0:
            return
        c = np.asarray(c, np.float32)
        if c.ndim == 1:
            c = np.broadcast_to(c, (n, 3))
        k = np.broadcast_to(np.asarray(k, np.float32), (n,))
        self.X.append(x); self.Y.append(y); self.C.append(c); self.K.append(k)
    def splat(self):
        out = np.zeros((H, W, 3), np.float32)
        if not self.X:
            return out
        X = np.concatenate(self.X); Y = np.concatenate(self.Y); C = np.concatenate(self.C); K = np.concatenate(self.K)
        for k, sig in enumerate(SIGMAS):
            m = (K == k) & (X >= 0) & (X < W - 1) & (Y >= 0) & (Y < H - 1) & (C.max(1) > 1e-5)
            if not m.any():
                continue
            x, y, c = X[m], Y[m], C[m]
            x0, y0 = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64)
            fx, fy = x - x0, y - y0
            buf = np.zeros((3, H * W), np.float64)
            for dx, dy, wt in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)):
                idx = (y0 + dy) * W + x0 + dx
                for ch in range(3):
                    buf[ch] += np.bincount(idx, weights=wt * c[:, ch], minlength=H * W)
            out += g(buf.reshape(3, H, W).transpose(1, 2, 0).astype(np.float32), sig) * GAINS[k]
        return out

def sprite(buf, x, y, sig, amp, col, halo=0.0, halo_sig=None):
    """soft round light added in place (core gaussian + optional wide halo)"""
    if amp <= 1e-5:
        return
    hs = halo_sig or sig * 8
    r = int(max(sig * 4, hs * 3.2 if halo > 0 else 0) + 2)
    x0, x1 = int(max(0, x - r)), int(min(W, x + r + 1))
    y0, y1 = int(max(0, y - r)), int(min(H, y + r + 1))
    if x1 <= x0 or y1 <= y0:
        return
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    d2 = (xx - x) ** 2 + (yy - y) ** 2
    v = amp * np.exp(-d2 / (2 * sig * sig))
    if halo > 0:
        v = v + amp * halo * np.exp(-d2 / (2 * hs * hs))
    buf[y0:y1, x0:x1] += v[..., None] * np.asarray(col, np.float32)

def ring(buf, x, y, r, width, amp, col):
    rr = int(r + width * 4 + 2)
    x0, x1 = int(max(0, x - rr)), int(min(W, x + rr + 1))
    y0, y1 = int(max(0, y - rr)), int(min(H, y + rr + 1))
    if x1 <= x0 or y1 <= y0 or amp <= 0:
        return
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    d = np.sqrt((xx - x) ** 2 + (yy - y) ** 2)
    buf[y0:y1, x0:x1] += (amp * np.exp(-((d - r) / width) ** 2 / 2))[..., None] * np.asarray(col, np.float32)

# ------------------------------------------------------------------ line art
class Lines:
    """polylines resampled into dense points with a draw-order parameter u in [0,1]"""
    def __init__(self, polys, spacing=0.6, order="seq"):
        xs, ys, us = [], [], []
        lens = []
        segs = []
        for p in polys:
            p = np.asarray(p, np.float64)
            d = np.hypot(*np.diff(p, axis=0).T)
            L = d.sum()
            n = max(2, int(L / spacing))
            cum = np.r_[0, np.cumsum(d)]
            s = np.linspace(0, L, n)
            segs.append((np.interp(s, cum, p[:, 0]), np.interp(s, cum, p[:, 1]), s / max(L, 1e-6)))
            lens.append(L)
        tot = sum(lens)
        acc = 0.0
        for (x, y, f), L in zip(segs, lens):
            xs.append(x); ys.append(y)
            if order == "seq":       # drawn one after another
                us.append((acc + f * L) / tot)
            else:                     # all strokes grow together
                us.append(f)
            acc += L
        self.x = np.concatenate(xs).astype(np.float32)
        self.y = np.concatenate(ys).astype(np.float32)
        self.u = np.concatenate(us).astype(np.float32)

    def emit(self, pts, cam, progress, alpha, col=GOLD, li=0.30, tip=True):
        if alpha <= 1e-4 or progress <= 0:
            return
        m = self.u <= progress
        X, Y = cam(self.x[m], self.y[m])
        w = li / 1.21 * alpha
        pts.add(X, Y, s2l(col) * w, 0)
        pts.add(X[::3], Y[::3], s2l(col) * w * 0.10, 1)
        if tip and progress < 1:
            near = m & (self.u > progress - 0.012)
            if near.any():
                X2, Y2 = cam(self.x[near], self.y[near])
                pts.add(X2, Y2, s2l(GOLD_PALE) * w * 1.6, 1)

# shape helpers -------------------------------------------------------
def rect(x, y, w, h):
    return [[(x, y), (x + w, y), (x + w, y + h), (x, y + h), (x, y)]]

def circle(cx, cy, r, n=None, a0=0, a1=2 * math.pi):
    n = n or max(16, int(abs(a1 - a0) * r / 3))
    a = np.linspace(a0, a1, n)
    return [list(zip(cx + r * np.cos(a), cy + r * np.sin(a)))]

def line(*p):
    return [list(p)]

def rrect(x, y, w, h, r):
    out = []
    pts = []
    for cx, cy, a0 in ((x + w - r, y + r, -math.pi / 2), (x + w - r, y + h - r, 0), (x + r, y + h - r, math.pi / 2), (x + r, y + r, math.pi)):
        a = np.linspace(a0, a0 + math.pi / 2, 8)
        pts += list(zip(cx + r * np.cos(a), cy + r * np.sin(a)))
    pts.append(pts[0])
    return [pts]

# ------------------------------------------------------------------ text (screen space, sRGB overlay)
_FONTS = {}
def font(path, size, wght=None):
    key = (path, size, wght)
    if key not in _FONTS:
        f = ImageFont.truetype(path, size)
        if wght is not None:
            try:
                f.set_variation_by_axes([wght])
            except Exception:
                pass
        _FONTS[key] = f
    return _FONTS[key]

_TXT = {}
def text_img(key, lines, fnt, color, align="center", spacing=1.35, stroke=0, shadow=0.0, max_w=None):
    """cached RGBA float image of (multi-line) text; returns (img, w, h)"""
    if key in _TXT:
        return _TXT[key]
    asc, desc = fnt.getmetrics()
    lh = int((asc + desc) * spacing)
    widths = [fnt.getbbox(l)[2] - fnt.getbbox(l)[0] if l else 0 for l in lines]
    w = max(widths + [1]) + 2 * stroke + 24
    h = lh * len(lines) + 2 * stroke + 24
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for i, l in enumerate(lines):
        lw = widths[i]
        x = {"center": (w - lw) / 2, "left": 12 + stroke, "right": w - lw - 12 - stroke}[align]
        d.text((x, 12 + stroke + i * lh), l, font=fnt, fill=tuple(color) + (255,),
               stroke_width=stroke, stroke_fill=(4, 7, 16, 235) if stroke else None)
    a = np.asarray(im).astype(np.float32) / 255
    if shadow > 0:
        sh = ndimage.gaussian_filter(a[..., 3], 5) * shadow
        rgb = a[..., :3] * a[..., 3:4]
        al = a[..., 3] + sh * (1 - a[..., 3])
        a = np.dstack([rgb, al])  # premultiplied rgb (shadow is black)
    else:
        a = np.dstack([a[..., :3] * a[..., 3:4], a[..., 3]])
    _TXT[key] = (a, w, h)
    return _TXT[key]

def overlay(out, img, cx, cy, alpha, anchor="center"):
    """composite premultiplied RGBA onto float sRGB frame"""
    if alpha <= 1e-3:
        return
    a, w, h = img
    if anchor == "center":
        x0, y0 = int(round(cx - w / 2)), int(round(cy - h / 2))
    elif anchor == "left":
        x0, y0 = int(round(cx - 12)), int(round(cy - h / 2))
    else:  # bottom-center
        x0, y0 = int(round(cx - w / 2)), int(round(cy - h))
    sx0, sy0 = max(0, -x0), max(0, -y0)
    ex, ey = min(w, W - x0), min(h, H - y0)
    if ex <= sx0 or ey <= sy0:
        return
    tile = a[sy0:ey, sx0:ex]
    reg = out[y0 + sy0:y0 + ey, x0 + sx0:x0 + ex]
    al = tile[..., 3:4] * alpha
    reg[:] = reg * (1 - al) + tile[..., :3] * alpha

# ------------------------------------------------------------------ background + finish
_yy, _xx = np.mgrid[0:H, 0:W].astype(np.float32)
BG_GRAD = s2l(NAVY_TOP + (NAVY_BOT - NAVY_TOP) * (_yy / H)[..., None] ** 1.3).astype(np.float32)

def _rosette(cx, cy):
    dx, dy = _xx - cx, _yy - cy
    r = np.hypot(dx, dy); th = np.arctan2(dy, dx)
    pat = np.zeros((H, W), np.float32)
    for amp, freq, ph in [(14, 18, 0.0), (10, 24, 1.3), (8, 30, 2.1)]:
        rr = r + amp * np.sin(freq * th + ph)
        pat += np.clip(1 - np.abs(((rr / 22.0) % 1.0) - 0.5) * 2 / 0.08, 0, 1) * 0.33
    rmax = max(W, H) * 0.55
    return (pat * np.clip(1 - r / rmax, 0, 1) ** 1.5 * np.clip(r / (rmax * 0.18), 0, 1)).astype(np.float32)
ROSETTE = _rosette(560, 980)

def halo(buf, x, y, amp, rx=0.22, col=(0.95, 0.72, 0.42)):
    if amp <= 1e-4:
        return
    rh = np.hypot((_xx - x) / W, (_yy - y) / H)
    buf += (np.exp(-(rh / rx) ** 2) * amp)[..., None] * s2l(np.array(col))

VIGNETTE = (1 - 0.38 * np.clip(np.hypot((_xx - W / 2) / (W * 0.62), (_yy - H / 2) / (H * 0.62)) - 0.35, 0, 1) ** 1.6)[..., None].astype(np.float32)

def bloom(P):
    return g(P, 2.5) * 0.12 + blur_down(P, 4, 4) * 0.20 + blur_down(P, 8, 9) * 0.20

def finish(lin, frame_idx):
    out = l2s(aces(lin * EXPOSURE)) * VIGNETTE
    rng = np.random.default_rng(1000 + frame_idx // 2)   # grain refreshes every 2 frames
    out = out + rng.normal(0, 0.005, (H, W, 1)).astype(np.float32)
    return out.astype(np.float32)
