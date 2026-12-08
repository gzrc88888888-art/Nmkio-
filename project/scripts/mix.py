# Mix narration + music + sfx -> public/audio/mix.wav (-14 LUFS integrated, -1 dBTP), plus stems in out/stems.
# Music ducks under the voice (sidechain from the VO track). usage: python scripts/mix.py
import os, wave, subprocess, json, re
import numpy as np
from scipy.signal import butter, sosfilt
SR = 48000
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def rd(p):
    w = wave.open(p); n = w.getnframes(); sw = w.getsampwidth(); ch = w.getnchannels(); raw = w.readframes(n)
    if sw == 2: x = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
    else:
        b = np.frombuffer(raw, np.uint8).reshape(-1, 3).astype(np.int32)
        v = b[:, 0] | (b[:, 1] << 8) | (b[:, 2] << 16); v = np.where(v >= 1 << 23, v - (1 << 24), v)
        x = v.astype(np.float32) / 8388608
    x = x.reshape(-1, ch)
    return x if ch == 2 else np.repeat(x, 2, 1)
def wr(p, x, bits=24):
    x = np.clip(x, -1, 1); w = wave.open(p, "wb"); w.setnchannels(2); w.setframerate(SR)
    if bits == 16:
        w.setsampwidth(2); w.writeframes((x * 32767).astype(np.int16).tobytes())
    else:
        v = (x * 8388607).astype(np.int32); b = np.zeros((len(v), 2, 3), np.uint8)
        for c in range(2): b[:, c, 0] = v[:, c] & 255; b[:, c, 1] = (v[:, c] >> 8) & 255; b[:, c, 2] = (v[:, c] >> 16) & 255
        w.setsampwidth(3); w.writeframes(b.tobytes())
    w.close()
mus = rd(os.path.join(ROOT, "audio/music.wav")); sfx = rd(os.path.join(ROOT, "audio/sfx.wav")); vo = rd(os.path.join(ROOT, "audio/vo_track.wav"))
n = min(len(mus), len(sfx), len(vo)); mus, sfx, vo = mus[:n], sfx[:n], vo[:n]
# voice: high-pass, gentle presence lift, level
vo = sosfilt(butter(2, 80 / (SR / 2), "high", output="sos"), vo, axis=0).astype(np.float32)
pres = sosfilt(butter(2, [2500 / (SR / 2), 5000 / (SR / 2)], "band", output="sos"), vo, axis=0).astype(np.float32)
vo = vo + pres * 0.45  # v4 (LibTV Seed, deep voice): more presence for intelligibility
# v4: the Seed voice is very chesty; a ~-4 dB low shelf under 180 Hz keeps the peak normalisation from being
# spent on boom, so the intelligible band sits higher over the score
vo = vo - 0.4 * sosfilt(butter(2, 180 / (SR / 2), "low", output="sos"), vo, axis=0).astype(np.float32)
# soft compression on the voice (RMS follower)
win = int(0.03 * SR)
rms = np.sqrt(np.convolve(vo[:, 0] ** 2, np.ones(win) / win, "same") + 1e-9)
thr = 0.06
gain = np.where(rms > thr, (thr / rms) ** 0.4, 1.0)
vo = vo * gain[:, None]
vo *= 0.62 / max(1e-6, np.abs(vo).max())
# ducking envelope from the voice
env = np.sqrt(np.convolve(vo[:, 0] ** 2, np.ones(int(0.05 * SR)) / int(0.05 * SR), "same"))
env = np.clip(env / 0.08, 0, 1)
# attack 60 ms / release 450 ms smoothing
a_att = np.exp(-1 / (0.06 * SR)); a_rel = np.exp(-1 / (0.45 * SR))
sm = np.zeros_like(env); y = 0.0
for i in range(0, len(env), 16):
    v = env[i]; a = a_att if v > y else a_rel; y = v + (y - v) * (a ** 16); sm[i:i + 16] = y
duck_m = 1 - 0.8 * sm   # about -14 dB under speech
duck_s = 1 - 0.5 * sm
MUS_G, SFX_G, VO_G = 0.72, 0.75, 1.0
mix = mus * (MUS_G * duck_m)[:, None] + sfx * (SFX_G * duck_s)[:, None] + vo * VO_G
os.makedirs(os.path.join(ROOT, "out/stems"), exist_ok=True)
wr(os.path.join(ROOT, "out/stems/stem_vo.wav"), vo * VO_G)
wr(os.path.join(ROOT, "out/stems/stem_music.wav"), mus * (MUS_G * duck_m)[:, None])
wr(os.path.join(ROOT, "out/stems/stem_sfx.wav"), sfx * (SFX_G * duck_s)[:, None])
raw = os.path.join(ROOT, "audio/mix_raw.wav"); wr(raw, mix * 0.5)
# loudness: measure, linear gain, then 4x-oversampled true-peak limiter (no dynamic loudnorm)
def lufs(p):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", p, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True)
    I = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", r.stderr)[-1]); return I
I = lufs(raw)
g = -14.0 - I
out = os.path.join(ROOT, "public/audio/mix.wav")
os.makedirs(os.path.dirname(out), exist_ok=True)
af = f"volume={g:.2f}dB,aresample=192000,alimiter=limit=0.84:attack=1:release=60:level=false:latency=1,aresample=48000"
subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", raw, "-af", af, "-c:a", "pcm_s24le", out], check=True)
r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", out, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True)
print("raw", round(I, 2), "LUFS -> gain", round(g, 2), "dB")
print("\n".join([l for l in r.stderr.splitlines() if re.search(r"I:|LRA:|Peak:", l)][-4:]))
