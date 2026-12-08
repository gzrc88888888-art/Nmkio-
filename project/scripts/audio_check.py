# Per-line speech-to-bed ratio + per-act loudness of the bed. usage: python scripts/audio_check.py
import json, wave, numpy as np
def rd(p):
    w = wave.open(p); raw = w.readframes(w.getnframes()); b = np.frombuffer(raw, np.uint8).reshape(-1, 3).astype(np.int32)
    v = b[:, 0] | (b[:, 1] << 8) | (b[:, 2] << 16); v = np.where(v >= 1 << 23, v - (1 << 24), v)
    return (v.astype(np.float32) / 8388608).reshape(-1, 2).mean(1)
SR = 48000
vo, mu, sf = rd("out/stems/stem_vo.wav"), rd("out/stems/stem_music.wav"), rd("out/stems/stem_sfx.wav")
from scipy.signal import butter, sosfilt
_b = butter(3, [300 / 24000, 4000 / 24000], "band", output="sos")
vo_b, mu_b, sf_b = sosfilt(_b, vo), sosfilt(_b, mu), sosfilt(_b, sf)
db = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)
L = json.load(open("src/vo.json", encoding="utf-8"))["lines"]
worst = []
for l in L:
    a, b = int(l["t"] * SR), int((l["t"] + l["d"]) * SR)
    r = db(vo_b[a:b]) - db(mu_b[a:b] + sf_b[a:b]); worst.append((r, l["id"]))
    print(f'{l["id"]} speech {db(vo[a:b]):6.1f} dB  bed {db(mu[a:b]+sf[a:b]):6.1f} dB  speech-band ratio {r:5.1f} dB')
print("min ratio", min(worst))
for name, a, b in [("act1", 0, 25.2), ("act2", 25.2, 55), ("act3", 55, 90.6), ("act4", 90.6, 124.4), ("act5", 124.4, 155.6), ("act6", 155.6, 183)]:
    x = mu[int(a * SR):int(b * SR)] + sf[int(a * SR):int(b * SR)]
    print(name, "bed rms", round(db(x), 1), "peak", round(20 * np.log10(np.abs(x).max() + 1e-9), 1))
