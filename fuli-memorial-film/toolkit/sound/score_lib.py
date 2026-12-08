# helpers copied from ai-history/scripts/score.py (VSCO-2 CC0 samples + synthesis), reused for 《复利》, rendered offline with numpy.
# Instruments: VSCO-2 Community Edition samples (CC0) in audio/samples + synthesis.
# Every cue is placed on the same timeline as the picture (src/vo.json for narration times).
# out: audio/music.wav, audio/sfx.wav (stereo, 48 kHz, float32 written as 24-bit)
# usage: python scripts/score.py
import json, os, wave
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
TOTAL = float(os.environ.get("SCORE_TOTAL", "203.8"))
N = int(TOTAL * SR)
rng = np.random.default_rng(7)
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SMP = os.environ.get("VSCO_SAMPLES", "samples")  # VSCO-2 CE (CC0) sample folder
music = np.zeros((N, 2), np.float32)
sfx = np.zeros((N, 2), np.float32)

# ---------------- helpers ----------------
def read(name):
    w = wave.open(os.path.join(SMP, name))
    x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    x = x.reshape(-1, w.getnchannels())
    if x.shape[1] == 1: x = np.repeat(x, 2, 1)
    return x
_cache = {}
def S(name):
    if name not in _cache: _cache[name] = read(name)
    return _cache[name]

def place(buf, t, x, g=1.0, pan=0.0):
    a = int(round(t * SR))
    if a >= len(buf): return
    if a < 0: x = x[-a:]; a = 0
    n = min(len(x), len(buf) - a)
    if x.ndim == 1: x = np.stack([x, x], 1)
    l = np.cos((pan + 1) * np.pi / 4) * np.sqrt(2); r = np.sin((pan + 1) * np.pi / 4) * np.sqrt(2)
    buf[a:a + n, 0] += x[:n, 0] * g * l
    buf[a:a + n, 1] += x[:n, 1] * g * r

def env_adsr(n, a, d, s, r, hold=None):
    e = np.ones(n, np.float32) * s
    A = int(a * SR); D = int(d * SR); R = int(r * SR)
    A = min(A, n); e[:A] = np.linspace(0, 1, A, endpoint=False) if A else e[:A]
    if D: e[A:A + D] = np.linspace(1, s, len(e[A:A + D]))
    if R: e[max(0, n - R):] *= np.linspace(1, 0, len(e[max(0, n - R):]))
    return e

def lp(x, f, order=2):
    sos = butter(order, min(f, SR / 2 - 100) / (SR / 2), "low", output="sos"); return sosfilt(sos, x, axis=0).astype(np.float32)
def hp(x, f, order=2):
    sos = butter(order, f / (SR / 2), "high", output="sos"); return sosfilt(sos, x, axis=0).astype(np.float32)
def bp(x, f1, f2, order=2):
    sos = butter(order, [f1 / (SR / 2), min(f2, SR / 2 - 100) / (SR / 2)], "band", output="sos"); return sosfilt(sos, x, axis=0).astype(np.float32)

NOTE = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11, "Bb": 10, "Eb": 3, "Ab": 8}
def midi(n):
    name = n[:-1]; octv = int(n[-1]); return 12 * (octv + 1) + NOTE[name]
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)

def pitched(x, semis):
    if abs(semis) < 1e-3: return x
    ratio = 2 ** (semis / 12)
    idx = np.arange(0, len(x) - 1, ratio)
    out = np.empty((len(idx), 2), np.float32)
    for c in range(2): out[:, c] = np.interp(idx, np.arange(len(x)), x[:, c])
    return out

def avail(prefix):
    out = {}
    for f in os.listdir(SMP):
        if f.startswith(prefix + "_") and f.endswith(".wav"):
            nm = f[len(prefix) + 1:].split("_")[0].replace(".wav", "")
            try: out.setdefault(midi(nm), []).append(f)
            except Exception: pass
    return out
VC, VLN, TREM, SPIC = avail("vc"), avail("vln"), avail("trem"), avail("spic")
GLOCK = {midi(f[6:-4]): f for f in os.listdir(SMP) if f.startswith("glock_")}

def string_note(table, m, dur, att=0.8, rel=1.6, k=0):
    """sustained string note of length dur (re-triggers with crossfade past the sample length)"""
    best = min(table, key=lambda q: abs(q - m))
    src = pitched(S(table[best][k % len(table[best])]), m - best)
    src = src[int(0.12 * SR):]  # skip the bow attack transient; we build our own attack
    L = int(dur * SR) + int(rel * SR)
    out = np.zeros((L, 2), np.float32)
    seg = len(src) - int(0.5 * SR)
    pos = 0; xf = int(0.5 * SR)
    while pos < L:
        n = min(len(src), L - pos)
        piece = src[:n].copy()
        if pos > 0: piece[:xf] *= np.linspace(0, 1, xf)[:, None][:n]
        if pos + n < L: piece[-xf:] *= np.linspace(1, 0, xf)[:, None]
        out[pos:pos + n] += piece
        pos += seg
    e = env_adsr(L, att, 0.0, 1.0, rel)
    return out * e[:, None]

def strings(t, chord, dur, g=0.25, att=1.2, rel=2.0, table=None, pan_spread=0.5):
    for i, n in enumerate(chord):
        m = midi(n)
        tb = table or (VC if m < 55 else VLN)
        x = string_note(tb, m, dur, att, rel, k=i)
        place(music, t, x, g / np.sqrt(len(chord)) * 1.6, pan=(i / max(1, len(chord) - 1) - 0.5) * pan_spread)

def saw(f, n, detune=0.0):
    t = np.arange(n) / SR
    ph = (f * (1 + detune)) * t
    return (2 * (ph - np.floor(ph + 0.5))).astype(np.float32)

def pad(t, chord, dur, g=0.12, cutoff=1400, att=1.5, rel=2.5, bright=0.0):
    L = int((dur + rel) * SR)
    acc = np.zeros(L, np.float32)
    for n in chord:
        f = hz(midi(n))
        for d in (-0.004, 0.0, 0.0045):
            acc += saw(f, L, d) * 0.33
    acc = lp(acc, cutoff * (1 + bright), 2)
    e = env_adsr(L, att, 0, 1, rel)
    x = (acc * e / max(1, len(chord)) ** 0.5).astype(np.float32)
    # slow stereo motion
    lfo = 0.5 + 0.5 * np.sin(2 * np.pi * 0.07 * np.arange(L) / SR)
    st = np.stack([x * (0.7 + 0.3 * lfo), x * (1.0 - 0.3 * lfo)], 1)
    place(music, t, st, g)

def piano(t, n, g=0.18, dur=3.5, pan=0.0, buf=None):
    f = hz(midi(n)); L = int(dur * SR); tt = np.arange(L) / SR
    x = np.zeros(L, np.float32)
    for k, a in enumerate([1, 0.45, 0.22, 0.12, 0.07, 0.04]):
        fk = f * (k + 1) * (1 + 0.0004 * (k + 1) ** 2)
        x += a * np.sin(2 * np.pi * fk * tt) * np.exp(-tt * (0.9 + k * 0.7))
    x *= np.minimum(1, tt / 0.004)
    x = lp(x, 5200)
    place(buf if buf is not None else music, t, x * 0.5, g, pan)

def pluck(t, n, g=0.08, dur=0.5, cutoff=2600, pan=0.0):
    f = hz(midi(n)); L = int(dur * SR); tt = np.arange(L) / SR
    x = (saw(f, L) * 0.6 + saw(f, L, 0.006) * 0.4) * np.exp(-tt * 7)
    x = lp(x * np.minimum(1, tt / 0.002), cutoff)
    place(music, t, x, g, pan)

def sub_boom(t, g=0.9, f0=70, f1=32, dur=2.6, buf=None):
    L = int(dur * SR); tt = np.arange(L) / SR
    f = f1 + (f0 - f1) * np.exp(-tt * 3.5)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) * np.exp(-tt * 1.6) * np.minimum(1, tt / 0.003)
    click = hp(rng.standard_normal(int(0.02 * SR)).astype(np.float32), 1500) * np.exp(-np.arange(int(0.02 * SR)) / SR * 220)
    place(buf if buf is not None else sfx, t, x, g)
    place(buf if buf is not None else sfx, t, click, g * 0.25)

def noise(n): return rng.standard_normal(n).astype(np.float32)

def riser(t0, t1, g=0.25, f0=300, f1=6000, buf=None):
    L = int((t1 - t0) * SR); tt = np.linspace(0, 1, L)
    x = noise(L)
    # sweep a band through blocks
    out = np.zeros(L, np.float32); B = 2400
    for a in range(0, L, B):
        fc = f0 * (f1 / f0) ** tt[min(L - 1, a)]
        out[a:a + B] = bp(x[a:a + B], fc * 0.7, fc * 1.4, 1)
    out *= tt ** 2.2
    tone = saw(1, L) * 0  # placeholder for clarity
    st = np.stack([out, np.roll(out, 240)], 1)
    place(buf if buf is not None else sfx, t0, st, g)

def whoosh(t, dur=1.2, g=0.35, f0=400, f1=3000, pan0=-0.7, pan1=0.7, buf=None):
    L = int(dur * SR); tt = np.linspace(0, 1, L)
    x = bp(noise(L), f0, f1, 2) * np.sin(np.pi * tt) ** 1.5
    pan = pan0 + (pan1 - pan0) * tt
    st = np.stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)], 1) * 1.4
    place(buf if buf is not None else sfx, t, st, g)

def tick(t, g=0.12, f=3200, pan=0.0):
    L = int(0.03 * SR); tt = np.arange(L) / SR
    x = bp(noise(L), f * 0.6, f * 1.6, 2) * np.exp(-tt * 260) + np.sin(2 * np.pi * f * 0.5 * tt) * np.exp(-tt * 300) * 0.4
    place(sfx, t, x, g, pan)

def blip(t, f=1800, g=0.06, dur=0.09, pan=0.0, buf=None):
    L = int(dur * SR); tt = np.arange(L) / SR
    x = np.sin(2 * np.pi * f * tt) * np.exp(-tt * 40) * np.minimum(1, tt / 0.002)
    place(buf if buf is not None else sfx, t, x, g, pan)

def glock(t, n, g=0.12, pan=0.0):
    m = midi(n); best = min(GLOCK, key=lambda q: abs(q - m))
    place(music, t, pitched(S(GLOCK[best]), m - best), g, pan)

def hit(t, g=0.6):
    """orchestral impact: bass drum + timpani + low boom"""
    place(music, t, S("bd6r1.wav"), g * 0.9)
    place(music, t, S("timp2v4.wav"), g * 0.7)
    sub_boom(t, g * 0.8, buf=music)

def crash(t, g=0.25, which="crash1.wav"): place(music, t, S(which), g)
def swell(t_end, g=0.3, long=True):
    x = S("swellL.wav" if long else "swellM.wav")
    # find the swell peak and align it to t_end
    pk = int(np.argmax(np.abs(x[:, 0]))) / SR
    place(music, t_end - pk, x, g)

def wind(t0, t1, g=0.12, f0=300, f1=1400):
    L = int((t1 - t0) * SR); tt = np.arange(L) / SR
    x = noise(L)
    lfo = 0.5 + 0.5 * np.sin(2 * np.pi * 0.11 * tt + 1.0) * np.sin(2 * np.pi * 0.047 * tt)
    out = bp(x, f0, f1, 2) * (0.35 + 0.65 * lfo)
    out *= env_adsr(L, 2.5, 0, 1, 3.0)
    place(sfx, t0, np.stack([out, np.roll(out, 900)], 1), g)

def drums_bar(t, bpm, g=0.5, pattern="drive", fill=False):
    b = 60 / bpm
    kicks = {"drive": [0, 1.5, 2, 3.5], "half": [0, 2.5], "four": [0, 1, 2, 3]}[pattern]
    for k in kicks: place(music, t + k * b, S("bd5r1.wav" if int(k * 2) % 2 == 0 else "bd5r2.wav"), g * 0.8)
    for s in [1, 3]:
        L = int(0.25 * SR); tt = np.arange(L) / SR
        sn = (hp(noise(L), 1200) * np.exp(-tt * 18) * 0.6 + np.sin(2 * np.pi * 190 * tt) * np.exp(-tt * 25) * 0.5)
        place(music, t + s * b, sn, g * 0.55)
    for h in range(8):
        L = int(0.06 * SR); tt = np.arange(L) / SR
        hh = hp(noise(L), 7000) * np.exp(-tt * (60 if h % 2 else 35))
        place(music, t + h * b / 2, hh, g * (0.16 if h % 2 else 0.24), pan=0.25)

# ======================================================================
# ACT 01 · THE DREAM (0 – 25.2)
# ======================================================================
# ignition: glassy tone + sub at the point of light
def write(path, x):
    x = np.clip(x, -1, 1)
    pcm = (x * 8388607).astype(np.int32)
    b = np.zeros((len(pcm), 2, 3), np.uint8)
    for c in range(2):
        v = pcm[:, c]
        b[:, c, 0] = v & 255; b[:, c, 1] = (v >> 8) & 255; b[:, c, 2] = (v >> 16) & 255
    w = wave.open(path, "wb"); w.setnchannels(2); w.setsampwidth(3); w.setframerate(SR); w.writeframes(b.tobytes()); w.close()

# gentle stereo room on music (short multi-tap)
def room(x, g=0.18):
    out = x.copy()
    for d, a in [(0.023, 0.5), (0.037, 0.4), (0.051, 0.33), (0.079, 0.25), (0.113, 0.18), (0.161, 0.12)]:
        n = int(d * SR)
        out[n:, 0] += x[:-n, 1] * a * g
        out[n:, 1] += x[:-n, 0] * a * g
    return out
def glass_tone(t, f=1567.98, g=0.12, dur=6.0, buf=None):
    L = int(dur * SR); tt = np.arange(L) / SR
    x = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * f * 2.01 * tt) + 0.15 * np.sin(2 * np.pi * f * 3.98 * tt)) * np.exp(-tt * 0.7) * np.minimum(1, tt / 0.01)
    place(buf if buf is not None else music, t, x, g)
