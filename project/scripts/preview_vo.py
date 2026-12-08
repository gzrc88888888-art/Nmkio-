# Voice-style preview: put a narration take (only the preview lines) on the real picture + score.
# Three excerpts are joined: Act 1 (0–25.2 s), the Act 4 climax (109–124.4 s) and the ending (166.6–182.6 s).
# usage: python scripts/preview_vo.py <take_dir> <take_prefix> <out.mp4> "<label>"
#   e.g. python scripts/preview_vo.py audio/preview/p1 p1 out/preview/1.mp4 "试听 1 · 科技纪录片"
import os, sys, wave, subprocess, re, tempfile
import numpy as np
from scipy.signal import butter, sosfilt

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
sys.path.insert(0, "scripts")
TD, PRE, OUT, LABEL = sys.argv[1:5]
SR = 48000
TOTAL = 185.0
IDS = ["A01", "A02", "A03", "A04", "D04", "D05", "F03", "F04"]
PLACE = {"A01": 1.2, "A02": 4.5, "A03": 8.7, "A04": 18.4, "D04": 111.4, "D05": 119.6, "F03": 167.8, "F04": 174.0}
SEGS = [(0.0, 25.2), (109.0, 124.4), (166.6, 182.6)]
CLEAN = "out/final/AI_History_v7_clean_1080x1920_30fps_final.mp4"

def rd(p):
    w = wave.open(p); n = w.getnframes(); sw = w.getsampwidth(); ch = w.getnchannels(); sr = w.getframerate(); raw = w.readframes(n)
    if sw == 2: x = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
    else:
        b = np.frombuffer(raw, np.uint8).reshape(-1, 3).astype(np.int32)
        v = b[:, 0] | (b[:, 1] << 8) | (b[:, 2] << 16); v = np.where(v >= 1 << 23, v - (1 << 24), v)
        x = v.astype(np.float32) / 8388608
    return x.reshape(-1, ch), sr

# narration track: same placement + per-line level match as place_vo.py; a line that would run into
# the previous one is pushed back so it keeps at least 0.25 s of air
vo = np.zeros(int(TOTAL * SR), np.float32)
prev_end = -1.0
for lid in IDS:
    x, sr = rd(f"{TD}/{PRE}_{lid}.wav"); x = x.mean(1)
    d = len(x) / sr
    xi = np.interp(np.arange(int(d * SR)) / SR, np.arange(len(x)) / sr, x).astype(np.float32)
    fr = xi[: len(xi) // 480 * 480].reshape(-1, 480); r = np.sqrt((fr ** 2).mean(1) + 1e-12)
    v = r[r > 10 ** (-45 / 20)]
    xi *= 10 ** ((-23.0 - 20 * np.log10(np.sqrt((v ** 2).mean()))) / 20)
    t = max(PLACE[lid], prev_end + 0.25)
    a = int(t * SR); vo[a:a + len(xi)] += xi
    prev_end = t + d
    print(f"{lid} {t:6.2f} -> {prev_end:6.2f}")

# same voice chain and ducking as mix.py
vo = np.repeat(vo[:, None], 2, 1)
vo = sosfilt(butter(2, 80 / (SR / 2), "high", output="sos"), vo, axis=0).astype(np.float32)
vo = vo + 0.25 * sosfilt(butter(2, [2500 / (SR / 2), 5000 / (SR / 2)], "band", output="sos"), vo, axis=0).astype(np.float32)
win = int(0.03 * SR)
rms = np.sqrt(np.convolve(vo[:, 0] ** 2, np.ones(win) / win, "same") + 1e-9)
vo = vo * np.where(rms > 0.06, (0.06 / rms) ** 0.4, 1.0)[:, None]
vo *= 0.62 / max(1e-6, np.abs(vo).max())
mus, _ = rd("audio/music.wav"); sfx, _ = rd("audio/sfx.wav")
n = min(len(mus), len(sfx), len(vo)); mus, sfx, vo = mus[:n], sfx[:n], vo[:n]
env = np.clip(np.sqrt(np.convolve(vo[:, 0] ** 2, np.ones(int(0.05 * SR)) / int(0.05 * SR), "same")) / 0.08, 0, 1)
a_att = np.exp(-1 / (0.06 * SR)); a_rel = np.exp(-1 / (0.45 * SR)); sm = np.zeros_like(env); y = 0.0
for i in range(0, len(env), 16):
    v = env[i]; a = a_att if v > y else a_rel; y = v + (y - v) * (a ** 16); sm[i:i + 16] = y
mix = mus * (0.72 * (1 - 0.68 * sm))[:, None] + sfx * (0.75 * (1 - 0.5 * sm))[:, None] + vo
mix = np.concatenate([mix[int(s * SR):int(e * SR)] for s, e in SEGS]) * 0.5

tmp = tempfile.mkdtemp()
wav = os.path.join(tmp, "a.wav")
w = wave.open(wav, "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((np.clip(mix, -1, 1) * 32767).astype(np.int16).tobytes()); w.close()
r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", wav, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True)
g = -14.0 - float(re.findall(r"I:\s+(-?[\d.]+) LUFS", r.stderr)[-1])

lab = os.path.join(tmp, "label.txt"); open(lab, "w", encoding="utf-8").write(LABEL)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
# picture: two excerpts of the clean (caption-free) cut, a small style label at the top
vf = "".join(f"[0:v]trim={s}:{e},setpts=PTS-STARTPTS[v{k}];" for k, (s, e) in enumerate(SEGS))
vf += f"[v0][v1][v2]concat=n=3:v=1:a=0,drawtext=fontfile=public/fonts/NotoSansSC-VF.ttf:textfile='{lab.replace(chr(92), '/').replace(':', chr(92) + ':')}':fontsize=40:fontcolor=white@0.85:x=(w-tw)/2:y=150:box=1:boxcolor=black@0.45:boxborderw=18[v]"
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", CLEAN, "-i", wav, "-filter_complex", vf,
                "-map", "[v]", "-map", "1:a", "-af", f"volume={g:.2f}dB,alimiter=limit=0.84:level=false",
                "-c:v", "libx264", "-crf", "20", "-preset", "fast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-shortest", OUT], check=True)
print("wrote", OUT)
