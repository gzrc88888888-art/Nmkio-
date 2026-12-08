"""v7 time warp: new film time (s2 VO) <-> v6 film time (q2 VO), so every v6 picture/sound event keeps its place
relative to the words it was cut to.

Anchors = start/end of every subtitle phrase that exists in both scripts (matched in order, by text), plus
the head (0 ↔ 0, H1 opening stays 1:1 for its first 6 s) and the tail (v6 V14 end → finale keeps v6 spacing).
Two inserted spans where v6 time stands still (only the projector loops keep running):
  WEALTH : the new V06B beat, between V06 and V07 (v6 time held at HOLD_W)
  V08 extension is NOT a hold: the 1959/blueprint/没有查理 sentences sit between the matched phrases
  「查理芒格」 and 「六十多年」, so the v6 duo-photo stretch is simply slowed there (and overridden in v7.py).
"""
import os, sys, re, bisect
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "film"))
import cues as C6
import cues7 as C7

_s = lambda s: re.sub(r"[^一-鿿0-9A-Za-z]", "", s)

def _phrases(L):
    out = []; pos = 0
    for v, _ in C6._split(L["vo"]):
        n = len(_s(v))
        if n: out.append((_s(v), L["chars"][pos][0], L["chars"][pos + n - 1][1])); pos += n
    return out

def _anchors():
    A = [(0.0, 0.0), (6.0, 6.0)]                      # H1 opening plays 1:1 (its end frame == stage_B)
    for k in [k for k in C7.ORDER if k in C6.LINES and k != "V15"]:
        po, pn = _phrases(C6.LINES[k]), _phrases(C7.LINES[k])
        j = 0
        for txt, a, b in po:                           # in-order text match (V08: the new middle sentences are skipped)
            for jj in range(j, len(pn)):
                if pn[jj][0] == txt:
                    A += [(a, pn[jj][1])]; j = jj + 1; break          # phrase STARTS only: each step spans word+pause,
        A += [(C6.LINES[k]["t1"], C7.LINES[k]["t1"])]                     # so short s2 comma pauses don't double the speed
    A = sorted(set(A))
    # keep strictly increasing in both axes (drop anchors before 6 s other than the head)
    out = []
    for o, n in A:
        if out and (o <= out[-1][0] + 1e-3 or n <= out[-1][1] + 1e-3): continue
        if 0 < o < 6.0 and (o, n) != (6.0, 6.0): continue
        out.append((o, n))
    return out

ANCH = _anchors()

# ---- the wealth insert (new V06B): v6 time holds just after V06's last word (P22 「能源」 still on, tags gone)
V06_END_O = C6.LINES["V06"]["t1"]; V07_T0_O = C6.LINES["V07"]["t0"]
V06_END_N = C7.LINES["V06"]["t1"]; V07_T0_N = C7.LINES["V07"]["t0"]
HOLD_W, HOLD_B = 88.6, 89.5                            # v6: tag 「能源」 ends 88.4; P22 photo static until the abel dissolve at 89.5
W0 = V06_END_N + (HOLD_W - V06_END_O)                  # new time the wealth beat starts (v6 88.6–89.5 is stretched under it)
W1 = V07_T0_N - (V07_T0_O - HOLD_B)                    # new time v6 resumes at 89.5 (abel page keeps its lead on V07)
ANCH = [a for a in ANCH if not (V06_END_O < a[0] < V07_T0_O)] + [(HOLD_W, W0), (HOLD_B, W1)]
ANCH = sorted(ANCH)

# ---- tail: after v6 V14's last word everything keeps v6 spacing (H3 dissolve, city lights, finale hand-off)
_o14, _n14 = C6.LINES["V14"]["t1"], C7.LINES["V14"]["t1"]
FIN0_O = 188.5
SEAM6 = 5655                                           # v6 seam frame (== finale frame 0 == join_5655.png)
SEAM = int(round((FIN0_O - _o14 + _n14) * 30))         # v7 seam frame, frame-aligned
FIN0 = SEAM / 30
SHIFT = FIN0 - FIN0_O                                  # tail is a pure shift by a whole number of frames
FOFF = SEAM6 - SEAM                                    # legacy frame index = fi + FOFF (loop phase, grain, weave)
_n14 = _o14 + SHIFT                                    # V14's last word lands within 1/60 s of the take
ANCH = [a for a in ANCH if a[0] < _o14 - 1e-6] + [(_o14, _n14), (260.0, 260.0 + SHIFT)]
NFRAMES = SEAM + 1020
TOTAL = NFRAMES / 30

_O = np.array([a[0] for a in ANCH]); _N = np.array([a[1] for a in ANCH])
assert np.all(np.diff(_O) > 0) and np.all(np.diff(_N) > 0), "warp not monotonic"

def to_old(tn):
    return float(np.interp(tn, _N, _O))

def to_new(to):
    return float(np.interp(to, _O, _N))

def slope(tn, h=0.05):
    return (to_old(tn + h) - to_old(tn - h)) / (2 * h)

if __name__ == "__main__":
    print("anchors", len(ANCH), "FIN0", round(FIN0, 4), "SEAM", SEAM, "FOFF", FOFF, "TOTAL", TOTAL, "frames", NFRAMES)
    print("wealth hold new", round(W0, 2), "->", round(W1, 2), f"({W1 - W0:.2f} s)")
    for o, n in ANCH:
        print(f"  v6 {o:8.2f}  ->  v7 {n:8.2f}")
    sl = [(t, slope(t)) for t in np.arange(0.5, FIN0, 0.25)]
    print("slope min/max outside holds:", min(s for t, s in sl if s > 0.02), max(s for t, s in sl))
