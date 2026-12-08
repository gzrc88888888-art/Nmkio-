# Final-file QC. usage: python scripts/qc.py out/final/<file>.mp4
# Checks spec, black frames, frozen frames, luminance jumps (flicker), loudness / true peak, A/V duration,
# and writes 1-fps contact sheets (out/qc/sheet_XX.jpg) for visual review.
import json, os, re, subprocess, sys
import numpy as np

f = sys.argv[1]
os.makedirs("out/qc", exist_ok=True)
rep = []
ok = True
def check(name, cond, info):
    global ok
    rep.append(f"[{'PASS' if cond else 'FAIL'}] {name}: {info}")
    ok &= bool(cond)

p = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", f], capture_output=True, text=True).stdout)
v = [s for s in p["streams"] if s["codec_type"] == "video"][0]
a = [s for s in p["streams"] if s["codec_type"] == "audio"]
check("resolution", v["width"] == 1080 and v["height"] == 1920, f'{v["width"]}x{v["height"]}')
check("frame rate", v["r_frame_rate"] == "30/1", v["r_frame_rate"])
check("video codec", v["codec_name"] == "h264" and v.get("pix_fmt") == "yuv420p", f'{v["codec_name"]} {v.get("pix_fmt")}')
dur_v = float(v.get("duration", p["format"]["duration"]))
check("duration ~185 s", abs(dur_v - 185) < 0.2, f"{dur_v:.3f} s, {v.get('nb_frames')} frames")
check("audio present", len(a) == 1 and a[0]["codec_name"] == "aac", f'{a[0]["codec_name"]} {a[0].get("sample_rate")} Hz {a[0].get("channels")} ch' if a else "none")
if a:
    dur_a = float(a[0].get("duration", 0))
    check("A/V duration match", abs(dur_a - dur_v) < 0.1, f"audio {dur_a:.3f} s vs video {dur_v:.3f} s")

# per-frame luma (downscaled), via raw pipe
W, H = 108, 192
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-vf", f"scale={W}:{H},format=gray", "-f", "rawvideo", "-"], capture_output=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32)
mean = fr.mean((1, 2))
n = len(mean)
# black frames: mean < 2 (outside the deliberate end fade)
# a frame is 'black' only if it has no visible content at all (designed dark frames with a point of
# light or small type are fine); range-aware: limited-range black is 16
peak = fr.reshape(n, -1).max(1)
floor = 16.0 if subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=color_range", "-of", "csv=p=0", f], capture_output=True, text=True).stdout.strip() == "tv" else 0.0
# v10: two designed dips through black between acts (Act 4 -> 5 at 2:04.3, Act 5 -> 6 at 2:35.5), each preceded
# by a 0.3-0.7 s fade; anything else that is fully black is a gap
DIPS = [(124.15, 124.47), (155.42, 155.62)]
black = [i for i in range(n) if peak[i] < floor + 6 and i < n - 90 and not any(a <= i / 30 <= b for a, b in DIPS)]  # last 3 s = designed end card + fade
check("no unintended black frames", len(black) == 0, f"{len(black)} frames" + (f" e.g. at {[round(b / 30, 2) for b in black[:8]]} s" if black else ""))
# frozen frames: identical consecutive frames for > 1 s (excluding near-black)
diff = np.abs(np.diff(fr, axis=0)).mean((1, 2))
run = 0; frozen = []
for i, d in enumerate(diff):
    run = run + 1 if (d < 0.02 and mean[i] > 4 + (16 if 'floor' in dir() else 0)) else 0
    if run == 30: frozen.append(i / 30)
check("no frozen picture > 1 s", len(frozen) == 0, f"{frozen[:6]}")
# flicker: big single-frame luma jumps that revert immediately (A-B-A)
flick = []
for i in range(1, n - 1):
    if abs(mean[i] - mean[i - 1]) > 18 and abs(mean[i + 1] - mean[i - 1]) < 6:
        flick.append(round(i / 30, 2))
check("no single-frame flicker", len(flick) == 0, f"{flick[:10]}")
# v10: motion-continuity checks (from the v9 review). Designed hard moments are allow-listed by time window:
# the light point (2.1 s), the white-out into Act 2, the "人工智能" hit, the chip dive and the universe portal.
DESIGNED = [(1.9, 2.4), (24.3, 25.7), (49.9, 50.9), (138.6, 139.5), (142.1, 143.1)]
designed = lambda i: any(a <= i / 30 <= b for a, b in DESIGNED)
dd = np.r_[0, diff]
# (a) one-frame global jump: a large frame difference that the neighbours do not share, with a whole-frame shift
win = np.outer(np.hanning(H), np.hanning(W)).astype(np.float32)
def shift(i):
    A = np.fft.rfft2((fr[i - 1] - fr[i - 1].mean()) * win); B = np.fft.rfft2((fr[i] - fr[i].mean()) * win)
    R = B * np.conj(A); R /= np.abs(R) + 1e-6
    c = np.fft.irfft2(R, s=(H, W)); j = int(np.argmax(c)); y, x = divmod(j, W)
    return (x - W if x > W // 2 else x, y - H if y > H // 2 else y, float(c.max()))
jumps = []
for i in range(2, n - 2):
    loc = np.median(dd[max(0, i - 8):i + 8])
    if dd[i] > 3 * max(loc, 0.5) and dd[i] > 2.5 and dd[i - 1] < dd[i] / 2 and dd[i + 1] < dd[i] / 2 and not designed(i):
        sx, sy, pk = shift(i)
        jumps.append((round(i / 30, 2), f"shift {sx},{sy}" if pk > 0.15 else "local"))
check("no one-frame global jump", len(jumps) == 0, f"{jumps[:10]}")
# (b) bright picture cut to black in one frame (transitions must dim first)
cutblack = [round(i / 30, 2) for i in range(1, n) if mean[i - 1] - mean[i] > 5 and mean[i] < floor + 2.5 and not designed(i) and i < n - 90]
check("no hard cut to black", len(cutblack) == 0, f"{cutblack[:10]}")
# (c) a held (repeated) frame inside continuous motion
held = []
for i in range(2, n - 2):
    # a repeated frame: (near-)zero difference while BOTH neighbours move (a camera starting from rest is not a hold)
    if dd[i] < 0.12 and dd[i - 1] > 0.8 and dd[i + 1] > 0.8 and not designed(i):
        held.append(round(i / 30, 2))
check("no held frame inside motion", len(held) == 0, f"{held[:10]}")
big = [round(i / 30, 2) for i in range(1, n) if abs(mean[i] - mean[i - 1]) > 25]
rep.append(f"[INFO] luma cuts > 25 (designed flashes / portal cuts expected): {big[:20]}")
# loudness
r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", f, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
I = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", r)[-1]); TP = float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", r)[-1]); LRA = float(re.findall(r"LRA:\s+(-?[\d.]+) LU", r)[-1])
check("loudness -14 LUFS ±1", abs(I + 14) <= 1.0, f"{I} LUFS, LRA {LRA} LU")
check("true peak <= -1 dBTP", TP <= -1.0, f"{TP} dBTP")
# contact sheets: 30 s each, 1 fps
for k in range(0, int(dur_v), 30):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(k), "-t", "30", "-i", f, "-vf", "fps=1,scale=180:320,tile=10x3:padding=2", "-frames:v", "1", f"out/qc/sheet_{k:03d}.jpg"])
rep.append(f"[INFO] contact sheets written to out/qc/ (1 fps)")
txt = "\n".join(rep) + f"\n\nRESULT: {'ALL PASS' if ok else 'SOME CHECKS FAILED'}\n"
open("out/qc/qc_report.txt", "w", encoding="utf-8").write(f"QC report for {f}\n\n" + txt)
print(txt)
