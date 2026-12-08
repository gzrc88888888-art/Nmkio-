# Place every narration line on the film timeline.
# in : audio/vo/<take>/<take>_<ID>.wav (per line), <take>_all.json (per-character alignment of the joined take)
# out: src/vo.json (absolute per-character times for captions/cues), audio/vo_track.wav (48 kHz mono, film length)
# usage: python scripts/place_vo.py [take]
import json, sys, wave, re
import numpy as np

TAKE = sys.argv[1] if len(sys.argv) > 1 else "v4"
GAP = 0.4  # silence between lines in the joined take (tts.py --gap default)
TOTAL = 185.0
SR = 48000

# absolute start time of each line (seconds) — the film's narrative rhythm lives here
PLACE = {
    "A01": 1.2, "A02": 4.5, "A03": 8.7, "A04": 18.4,
    "B01": 26.4, "B02": 33.0, "B03": 40.2, "B04": 48.9,
    "C01": 55.6, "C02": 63.3, "C03": 68.5, "C04": 76.9, "C05": 84.2,
    "D01": 91.4, "D02": 97.7, "D03": 105.8, "D04": 111.4, "D05": 119.6,
    "E01": 125.2, "E02": 132.6, "E03": 139.0, "E04": 148.8,
    "F01": 156.2, "F02": 163.0, "F03": 167.8, "F04": 174.0,
}

def read(path):
    w = wave.open(path)
    sr = w.getframerate()
    n = w.getnframes()
    x = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float32) / 32768.0
    if w.getnchannels() > 1:
        x = x.reshape(-1, w.getnchannels()).mean(1)
    return x, sr

lines = []
for raw in open("audio/vo.txt", encoding="utf-8"):
    raw = raw.strip()
    if not raw or raw.startswith("#"):
        continue
    i, txt = raw.split("|", 1)
    lines.append((i, txt))

al = json.load(open(f"audio/vo/{TAKE}/{TAKE}_all.json", encoding="utf-8"))
words = al["words"]

track = np.zeros(int(TOTAL * SR), dtype=np.float32)
out = []
off = 0.0  # offset of the line inside the joined take
prev_end = -1
for lid, txt in lines:
    x, sr = read(f"audio/vo/{TAKE}/{TAKE}_{lid}.wav")
    d = len(x) / sr
    # words belonging to this line in the joined take
    ws = [w for w in words if w["start"] >= off - 0.05 and w["start"] < off + d - 0.02]
    t = PLACE[lid]
    chars = []
    for w in ws:
        tx = w["text"]
        n = max(1, len(tx)) if re.fullmatch(r"[一-鿿]+", tx) else 1
        # an English word counts as one caption "char" unit spanning its duration
        if n == 1:
            chars.append({"c": tx, "t0": round(t + w["start"] - off, 3), "t1": round(t + w["end"] - off, 3)})
        else:
            step = (w["end"] - w["start"]) / n
            for k, ch in enumerate(tx):
                chars.append({"c": ch, "t0": round(t + w["start"] - off + k * step, 3), "t1": round(t + w["start"] - off + (k + 1) * step, 3)})
    if t < prev_end + 0.15:
        print(f"WARNING {lid} starts {t} before previous ends {prev_end:.2f}")
    prev_end = t + d
    # resample to 48k (linear) and drop into the track
    if sr != SR:
        xi = np.interp(np.arange(int(d * SR)) / SR, np.arange(len(x)) / sr, x).astype(np.float32)
    else:
        xi = x
    # per-line level match: RMS over the voiced part (frames above -45 dBFS) -> -23 dBFS
    fr = xi[: len(xi) // 480 * 480].reshape(-1, 480)
    fr_rms = np.sqrt((fr ** 2).mean(1) + 1e-12)
    voiced = fr_rms[fr_rms > 10 ** (-45 / 20)]
    if len(voiced):
        cur = 20 * np.log10(np.sqrt((voiced ** 2).mean()))
        xi = xi * 10 ** ((-23.0 - cur) / 20)
    a = int(t * SR)
    track[a:a + len(xi)] += xi[: max(0, len(track) - a)]
    out.append({"id": lid, "t": t, "d": round(d, 3), "text": txt, "chars": chars})
    print(f"{lid} {t:7.2f} -> {t + d:7.2f}  ({len(chars)} timed units)  {txt}")
    off += d + GAP

json.dump({"take": TAKE, "total": TOTAL, "lines": out}, open("src/vo.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
pcm = (np.clip(track, -1, 1) * 32767).astype(np.int16)
w = wave.open("audio/vo_track.wav", "wb")
w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes()); w.close()
print("last line ends", round(prev_end, 2), "of", TOTAL)
