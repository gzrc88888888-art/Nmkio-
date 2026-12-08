# Original score + sound design for 《人工智能的历史》, rendered offline with numpy.
# Instruments: VSCO-2 Community Edition samples (CC0) in audio/samples + synthesis.
# Every cue is placed on the same timeline as the picture (src/vo.json for narration times).
# out: audio/music.wav, audio/sfx.wav (stereo, 48 kHz, float32 written as 24-bit)
# usage: python scripts/score.py
import json, os, wave
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
TOTAL = 185.0
N = int(TOTAL * SR)
rng = np.random.default_rng(7)
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SMP = os.path.join(ROOT, "audio", "samples")
VO = {l["id"]: l for l in json.load(open(os.path.join(ROOT, "src", "vo.json"), encoding="utf-8"))["lines"]}
def vo(i): return VO[i]["t"]
def vo_end(i): return VO[i]["t"] + VO[i]["d"]
def word(i, ch, k=0):
    """time the k-th occurrence of character ch is spoken in line i"""
    n = 0
    for c in VO[i]["chars"]:
        if c["c"] == ch or c["c"].startswith(ch):
            if n == k: return c["t0"]
            n += 1
    return VO[i]["t"]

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
def glass_tone(t, f=1567.98, g=0.12, dur=6.0, buf=None):
    L = int(dur * SR); tt = np.arange(L) / SR
    x = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * f * 2.01 * tt) + 0.15 * np.sin(2 * np.pi * f * 3.98 * tt)) * np.exp(-tt * 0.7) * np.minimum(1, tt / 0.01)
    place(buf if buf is not None else music, t, x, g)
glass_tone(0.15, g=0.09)
sub_boom(1.0, 0.75, f0=60, f1=28, dur=4.0)
glass_tone(1.02, f=783.99, g=0.07)
pad(0.4, ["D2", "A2", "D3"], 11.5, g=0.16, cutoff=500, att=3.0, rel=3.0)
# clockwork: escapement ticks as the machine wakes (16ths at 132 bpm), gear whir
for i in range(int((11.0 - 4.2) / (60 / 132 / 2))):
    tt = 4.2 + i * (60 / 132 / 2)
    gain = 0.07 * min(1, (tt - 4.2) / 1.5) * (1 - max(0, (tt - 9.8) / 1.2))
    tick(tt, g=gain * (1.4 if i % 4 == 0 else 1.0), f=2600 if i % 2 else 3600, pan=0.3 if i % 2 else -0.3)
whoosh(4.4, dur=2.2, g=0.12, f0=150, f1=900, pan0=0.6, pan1=-0.6)
# digit-wheel steps: soft mechanical clunks
for i, tt in enumerate(np.arange(6.2, 9.8, 0.62)):
    tick(tt, g=0.05, f=900, pan=0.4)
# A03 calculation -> reasoning: piano motif (D minor)
for i, (n, dt) in enumerate([("D4", 0.0), ("F4", 0.55), ("A4", 1.1), ("E5", 1.65), ("D5", 2.6), ("A4", 3.15)]):
    piano(vo("A03") + 0.2 + dt, n, g=0.16, pan=0.2 - 0.1 * i)
# reveal + title: strings swell
strings(9.4, ["D2", "A2", "F3", "A3", "D4"], 8.0, g=0.30, att=2.2, rel=3.0)
strings(9.8, ["A4", "D5"], 7.5, g=0.12, att=2.6, rel=3.0, table=VLN)
swell(10.95, g=0.22, long=False)
sub_boom(10.95, 0.45, f0=55, f1=30, dur=3.0)
# glyphs orbit: glockenspiel sparkles
for i, tt in enumerate(np.arange(12.4, 18.2, 0.38)):
    glock(tt, ["D6", "A5", "F5", "E6", "C6", "A5"][i % 6], g=0.05 + 0.02 * (i % 2), pan=np.sin(i) * 0.6)
# the question: tension bed, rising, then the fly-through
strings(17.6, ["Bb1", "F2", "D3", "E3"], 7.0, g=0.26, att=2.0, rel=0.8)
pad(18.0, ["D3", "E3", "A3"], 6.6, g=0.08, cutoff=1800, att=2.5, rel=0.6)
riser(20.4, 24.9, g=0.22)
whoosh(23.4, dur=1.8, g=0.4, f0=300, f1=5000, pan0=0.0, pan1=0.0)
sub_boom(25.05, 0.9, f0=80, f1=30, dur=3.0)
crash(25.05, g=0.18)

# ======================================================================
# ACT 02 · THE FIRST QUESTION (25.2 – 55)
# ======================================================================
# paper & typewriter: Turing's first sentence is typed
for i, tt in enumerate(np.arange(26.0, 31.6, 0.11)):
    if rng.random() < 0.82:
        tick(tt + rng.random() * 0.02, g=0.05 + rng.random() * 0.03, f=1500 + rng.random() * 900, pan=-0.2 + (i % 30) / 30 * 0.4)
blip(31.7, f=2093, g=0.08)  # carriage bell
pad(25.4, ["D3", "F3", "A3", "C4"], 15.0, g=0.07, cutoff=1200, att=3.0, rel=3.0)
for i, (n, dt) in enumerate([("A4", 0), ("C5", 0.9), ("D5", 1.8), ("A4", 3.6), ("G4", 4.5), ("F4", 5.4)]):
    piano(26.8 + dt, n, g=0.13, pan=-0.2)
# imitation game: two voices behind glass — question/answer blips, left vs right
for i in range(9):
    tq = vo("B02") + i * 0.66
    blip(tq, f=[1318, 1567, 1174][i % 3], g=0.04, pan=-0.6 if i % 2 == 0 else 0.6)
strings(32.6, ["G2", "D3", "Bb3", "D4"], 7.5, g=0.18, att=2.0, rel=2.0)
# Dartmouth: a pulse builds toward the name
for i, tt in enumerate(np.arange(vo("B03") - 0.2, vo("B04") - 0.05, 60 / 96 / 2)):
    k = (tt - vo("B03")) / (vo("B04") - vo("B03"))
    pluck(tt, ["D3", "A3", "D4", "F4"][i % 4], g=0.04 + 0.06 * k, cutoff=1200 + 3000 * k, pan=0.3 * np.sin(i))
strings(vo("B03"), ["D2", "D3", "F3", "A3"], 7.4, g=0.22, att=3.5, rel=0.6)
riser(vo("B04") - 3.2, vo("B04") - 0.25, g=0.18)
# "人工智能。" — spoken into near-silence; the golden hit lands as the word ends
T = vo_end("B04") - 0.12
hit(T, g=0.75)
crash(T, g=0.28, which="crash2.wav")
strings(T, ["Bb1", "F2", "D3", "F3", "Bb3", "D4", "F4"], 6.0, g=0.36, att=0.25, rel=3.5)
strings(T, ["Bb4", "D5", "F5"], 5.5, g=0.14, att=0.5, rel=3.5, table=VLN)
glass_tone(T + 0.02, f=932.33, g=0.06, dur=5)

# ======================================================================
# ACT 03 · THE LONG WINTER (55 – 90.6)
# ======================================================================
# optimism: an ascending shimmer, quickly thinning
for i, tt in enumerate(np.arange(vo("C01") + 0.2, vo("C01") + 6.6, 0.42)):
    glock(tt, ["F5", "A5", "C6", "E6", "G6", "A6"][i % 6], g=0.05 * (1 - i / 18), pan=np.sin(i * 1.3) * 0.5)
pad(55.2, ["F3", "A3", "C4", "E4"], 7.8, g=0.07, cutoff=1600, att=2.0, rel=2.5)
# "认不出一只猫": a dry error
blip(word("C02", "猫") + 0.05, f=220, g=0.12, dur=0.35)
blip(word("C02", "猫") + 0.25, f=207, g=0.10, dur=0.35)
# winter: wind, high cold harmonics, low drone
wind(vo("C03") - 1.0, 90.6, g=0.16)
strings(vo("C03"), ["D5", "E5"], 16.0, g=0.08, att=4.0, rel=4.0, table=VLN)
pad(vo("C03"), ["D2", "A2"], 15.5, g=0.11, cutoff=260, att=4.0, rel=4.0)
# crisis: a dissonant cluster as the money stops (red)
strings(word("C03", "寒") - 0.3, ["C3", "C#3", "D3", "D#3"], 4.5, g=0.16, att=1.2, rel=2.5)
sub_boom(word("C03", "寒"), 0.5, f0=50, f1=28, dur=3.5)
# ice crackle while the frost grows
for i in range(140):
    tt = vo("C03") + rng.random() * (vo("C04") - vo("C03") + 2)
    tick(tt, g=0.02 + rng.random() * 0.03, f=4000 + rng.random() * 5000, pan=rng.random() * 2 - 1)
# expert systems: brief warmth, a gentle rule-pulse
for i, tt in enumerate(np.arange(vo("C04") + 0.2, vo("C05") - 0.2, 60 / 104 / 2)):
    pluck(tt, ["A3", "C4", "E4", "C4"][i % 4], g=0.05, cutoff=1500, pan=0.25 * np.sin(i * 0.7))
pad(vo("C04"), ["F3", "A3", "C4", "E4"], 7.4, g=0.08, cutoff=1500, att=1.5, rel=1.0)
# crack — the second winter
T = word("C05", "寒")
sub_boom(T - 0.1, 0.65, f0=90, f1=28, dur=3.0)
L = int(0.8 * SR); tt_ = np.arange(L) / SR
place(sfx, T - 0.12, hp(noise(L), 2500) * np.exp(-tt_ * 6) * 0.5, 0.35)
pad(T, ["D2", "A2"], 5.0, g=0.08, cutoff=200, att=0.5, rel=2.0)

# ======================================================================
# ACT 04 · THE AWAKENING (90.6 – 124.4)
# ======================================================================
A4 = 90.6
glass_tone(A4 + 0.5, f=1174.66, g=0.08, dur=5)
blip(A4 + 0.5, f=2349, g=0.06)
# heartbeat-like low pulse while the dendrites grow
for i, tt in enumerate(np.arange(A4 + 1.0, vo("D02"), 60 / 64)):
    sub_boom(tt, 0.18, f0=60, f1=40, dur=0.5)
    sub_boom(tt + 0.24, 0.10, f0=55, f1=40, dur=0.4)
pad(A4 + 0.5, ["D3", "A3", "E4"], 7.0, g=0.07, cutoff=900, att=3.0, rel=2.0)
# backprop: forward sparkle (rising) then gold error flowing back (falling)
for i in range(10): blip(vo("D02") + 1.2 + i * 0.2, f=1200 * 2 ** (i / 12 * 2), g=0.035, pan=-0.5 + i / 10)
for i in range(10): glock(vo("D02") + 3.6 + i * 0.22, ["A6", "F6", "E6", "D6", "C6", "A5", "G5", "F5", "E5", "D5"][i], g=0.05, pan=0.5 - i / 10)
# arpeggio engine starts with D02 and grows
BPM = 104; b = 60 / BPM
prog = [["D3", "F3", "A3", "D4"], ["Bb2", "D3", "F3", "Bb3"], ["G2", "Bb2", "D3", "G3"], ["A2", "C#3", "E3", "A3"]]
t = vo("D02") - 0.3; bar = 0
while t < 124.0:
    ch = prog[bar % 4]
    k = min(1, max(0, (t - vo("D02")) / (vo("D05") - vo("D02"))))
    for s in range(16):
        n = ch[s % 4] if s % 8 < 4 else ch[(3 - s % 4)]
        n2 = n[:-1] + str(int(n[-1]) + (1 if s % 4 == 3 else 0))
        pluck(t + s * b / 4, n2, g=0.035 + 0.05 * k, cutoff=900 + 4200 * k, pan=0.35 * np.sin(s * 0.9))
    pad(t, [ch[0], ch[2], ch[3]], 4 * b, g=0.05 + 0.04 * k, cutoff=700 + 1500 * k, att=0.6, rel=0.8)
    if t >= vo("D03") - 0.1:
        drums_bar(t, BPM, g=(0.28 + 0.18 * k) * (0.6 if vo("D04") - 0.2 < t < vo_end("D04") else 1.0), pattern="half" if t < vo("D04") else "drive")
        strings(t, [ch[0][:-1] + "2", ch[0], ch[2]], 4 * b, g=0.08 + 0.1 * k, att=0.8, rel=0.6)
    t += 4 * b; bar += 1
    if t > vo("D05") - 4 * b and t < vo("D05"): pass
# into the dive
riser(vo("D04") - 1.6, vo("D04") + 0.05, g=0.22)
whoosh(vo("D04") - 0.4, dur=2.4, g=0.32, f0=200, f1=4000, pan0=0, pan1=0)
sub_boom(vo("D04"), 0.55)
# D05: the age of deep learning — the hit lands on "开始了"
T = word("D05", "开") - 0.05
riser(T - 2.0, T, g=0.2)
hit(T, g=0.7)
crash(T, g=0.25)
strings(T, ["Bb1", "F2", "D3", "F3", "Bb3", "D4"], 4.6, g=0.34, att=0.3, rel=2.6)
strings(T, ["F4", "Bb4", "D5"], 4.4, g=0.14, att=0.5, rel=2.6, table=VLN)

# ======================================================================
# ACT 05 · THE TRANSFORMATION (124.4 – 155.6)
# ======================================================================
A5 = 124.4
# glass chimes as the tokens appear
for i in range(5): glass_tone(A5 + 0.3 + i * 0.28, f=hz(midi(["G5", "Bb5", "D6", "F6", "A6"][i])), g=0.04, dur=3)
pad(A5 + 0.2, ["G2", "D3", "Bb3", "F4", "A4"], 8.0, g=0.075, cutoff=1500, att=2.0, rel=2.0)
strings(A5 + 0.4, ["G2", "D3", "Bb3"], 7.6, g=0.12, att=2.5, rel=2.0)
attn = vo("E01") + 3.7
swell(attn, g=0.16, long=False)
strings(attn - 0.4, ["Eb3", "G3", "Bb3", "D4"], 4.4, g=0.18, att=1.0, rel=2.0)
for i in range(16): blip(vo("E01") + 0.8 + i * 0.25, f=[880, 1046, 1318, 1567][i % 4] * 2, g=0.02, pan=np.sin(i) * 0.7)
# scale: a long build as the swarm rises
E2 = vo("E02")
dive = vo("E03") - 0.6
pad(E2 - 0.6, ["D2", "A2", "E3", "A3"], dive - E2 + 1.0, g=0.12, cutoff=600, att=1.0, rel=0.4, bright=1.5)
riser(E2 + 0.5, dive + 0.6, g=0.3, f0=150, f1=9000)
for i, tt in enumerate(np.arange(E2, dive + 0.5, 60 / 120 / 2)):
    k = (tt - E2) / (dive + 0.5 - E2)
    pluck(tt, ["A2", "E3", "A3", "C4"][i % 4], g=0.03 + 0.06 * k, cutoff=600 + 5000 * k)
    if i % 4 == 0: place(music, tt, S("bd7r1.wav"), 0.12 + 0.3 * k)
strings(E2, ["A1", "E2", "A2", "C3", "E3"], dive - E2 + 0.6, g=0.25, att=4.0, rel=0.3)
# dive -> chip run
whoosh(dive + 0.2, dur=0.9, g=0.45, f0=600, f1=7000, pan0=0, pan1=0)
sub_boom(dive + 0.6, 0.6, f0=110, f1=40, dur=1.6)
chip0, chip1 = dive + 0.6, vo("E03") + 3.6
for i, tt in enumerate(np.arange(chip0, chip1, 60 / 140 / 4)):
    pluck(tt, ["D4", "A4", "D5", "F5"][i % 4], g=0.028, cutoff=4200, pan=0.6 * np.sin(i * 1.7))
    if i % 2 == 0: tick(tt, g=0.022, f=6000, pan=-0.6 * np.sin(i))
for j in range(5): whoosh(chip0 + 0.3 + j * 0.62, dur=0.6, g=0.08, f0=1200, f1=8000, pan0=(-1) ** j * 0.8, pan1=-(-1) ** j * 0.8)
riser(chip1 - 1.4, chip1, g=0.24, f0=800, f1=12000)
# burst into the universe: the climax (D major opens up)
U = chip1
hit(U, g=0.85)
crash(U, g=0.32, which="crash2.wav")
place(music, U, S("gong.wav"), 0.22)
BPM2 = 88; b2 = 60 / BPM2
climax = [["D2", "A2", "D3", "F#3", "A3", "D4"], ["A1", "E2", "A2", "C#3", "E3", "A3"], ["B1", "F#2", "B2", "D3", "F#3", "B3"], ["G1", "D2", "G2", "B2", "D3", "G3"]]
t = U; i = 0
while t < 155.0:
    ch = climax[i % 4]
    dur = 4 * b2 if t + 4 * b2 < 155.4 else 155.4 - t
    kE = 0.68 if t >= vo("E04") - 1.5 else 1.0  # v4: the climax steps back while E04 is spoken
    strings(t, ch, dur + 0.3, g=0.34 * kE, att=0.35 if i else 0.15, rel=1.6)
    strings(t, [n[:-1] + str(int(n[-1]) + 2) for n in ch[-3:]], dur + 0.3, g=0.12 * kE, att=0.5, rel=1.6, table=VLN)
    pad(t, ch[2:], dur, g=0.07, cutoff=2400, att=0.4, rel=1.0)
    drums_bar(t, BPM2, g=0.38, pattern="four" if i >= 2 else "half")
    for s in range(8):
        pluck(t + s * b2 / 2, ch[2 + s % 4], g=0.04, cutoff=3800, pan=0.4 * np.sin(s))
    t += 4 * b2; i += 1
# merge: everything streams into one point -> swell and release into silence
swell(155.2, g=0.24, long=True)
riser(max(vo("E04") + 3.5, 152.0), 155.2, g=0.14, f0=400, f1=8000)  # v4: starts late so it does not sit under the narration
sub_boom(155.3, 0.6, f0=60, f1=26, dur=4.0)

# ======================================================================
# ACT 06 · THE NEXT FRONTIER (155.6 – 183)
# ======================================================================
A6 = 155.6
glass_tone(A6 + 0.1, f=1174.66, g=0.06, dur=6)
pad(A6, ["D3", "A3", "E4", "F#4"], 13.0, g=0.08, cutoff=1300, att=3.0, rel=4.0)
# agent steps: understand · plan · act
for k, ch in enumerate(["理", "规", "调"]):
    tt = word("F01", ch)
    glock(tt, ["A5", "D6", "F#6"][k], g=0.07, pan=-0.4 + 0.4 * k)
    blip(tt + 0.02, f=[1760, 2349, 2960][k], g=0.03)
for i, (n, dt) in enumerate([("F#4", 0), ("A4", 0.8), ("D5", 1.6), ("C#5", 3.2), ("B4", 4.0), ("A4", 4.8)]):
    piano(vo("F01") + 0.4 + dt, n, g=0.12, pan=0.15)
strings(vo("F02") - 0.4, ["G2", "D3", "B3", "D4"], 5.0, g=0.18, att=2.0, rel=2.5)
# echo of the opening: the same glass tone, the same question
glass_tone(vo("F03") - 0.2, g=0.08, dur=7)
pad(vo("F03") - 0.4, ["D2", "A2", "D3"], 5.5, g=0.12, cutoff=500, att=1.5, rel=2.0)
for i, (n, dt) in enumerate([("D4", 0.0), ("F4", 0.55), ("A4", 1.1), ("E5", 1.65)]):
    piano(vo("F03") + 0.3 + dt, n, g=0.12, pan=0.2)
# the final turn: the minor question resolves into D major (and stays open on the 9th)
T = vo("F04")
strings(T - 0.3, ["G1", "D2", "B2", "D3", "G3"], 3.2, g=0.24, att=1.4, rel=1.2)
strings(T + 3.0, ["D2", "A2", "F#3", "A3", "D4", "E4"], 8.5, g=0.30, att=1.8, rel=3.0)
strings(T + 3.2, ["F#4", "A4", "E5"], 8.0, g=0.12, att=2.4, rel=3.0, table=VLN)
glass_tone(T + 3.1, f=1318.51, g=0.06, dur=7)
piano(T + 3.2, "D5", g=0.12)
piano(T + 4.0, "A5", g=0.08)
piano(T + 5.0, "E6", g=0.06)
sub_boom(T + 3.0, 0.35, f0=50, f1=28, dur=4)
# last point of light
glass_tone(182.2, f=1567.98, g=0.07, dur=2.8)
pad(T + 6.0, ["D3", "A3", "E4"], 5.0, g=0.06, cutoff=900, att=1.5, rel=2.5)

# ---------------- write ----------------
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
music = room(music, 0.35)
mpk = np.abs(music).max(); spk = np.abs(sfx).max()
print("peaks music %.2f sfx %.2f" % (mpk, spk))
k = 0.8 / max(mpk, spk, 1e-6)
music *= k
sfx *= k
write(os.path.join(ROOT, "audio", "music.wav"), music)
write(os.path.join(ROOT, "audio", "sfx.wav"), sfx)
print("wrote audio/music.wav, audio/sfx.wav", TOTAL, "s")
