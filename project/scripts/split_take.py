# Split one continuous narration take (e.g. a LibTV Seed / MiniMax generation of several lines) into per-line wavs.
# Uses qwen3-asr forced alignment of the verbatim script, then cuts each boundary at the quietest 10 ms inside the
# pause between lines.  Writes <out>/<prefix>_<ID>.wav (mono, source rate) + <prefix>_split.json.
# Also writes <prefix>_all.json: word times as if the cut lines were joined with 0.4 s gaps (what place_vo.py reads).
# usage: python scripts/split_take.py <take.wav|mp3> <lines.txt (ID|text)> <out_dir> <prefix>
import json, os, re, subprocess, sys, tempfile
import numpy as np
from scipy.io import wavfile

src, lines_txt, out, pre = sys.argv[1:5]
os.makedirs(out, exist_ok=True)
lines = [l.strip().split("|", 1) for l in open(lines_txt, encoding="utf-8") if "|" in l and not l.startswith("#")]
tmp = tempfile.mkdtemp()
wav = os.path.join(tmp, f"{pre}_full.wav")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-ac", "1", "-ar", "48000", wav], check=True)
script = os.path.join(tmp, "script.txt")
open(script, "w", encoding="utf-8").write("".join(t for _, t in lines))
ASR = os.environ.get("QWEN3_ASR_PYTHON", "python")  # python that has qwen-asr installed
TRANSCRIBE = os.environ.get("QWEN3_ASR_SCRIPT", "transcribe.py")  # path to qwen3-asr transcribe.py
subprocess.run([ASR, TRANSCRIBE, wav, "-o", tmp, "-l", "Chinese", "--align-text", script],
               check=True, capture_output=True)
aj = [f for f in os.listdir(tmp) if f.endswith(".json")][0]
words = json.load(open(os.path.join(tmp, aj), encoding="utf-8"))["words"]

norm = lambda s: re.sub(r"[^0-9a-z一-鿿]", "", s.lower())
sr, x = wavfile.read(wav)
x = x.astype(np.float32) / 32768
i = 0
spans = []
for lid, text in lines:
    target, acc, st, en, ws = norm(text), "", None, None, []
    while i < len(words) and len(acc) < len(target):
        if st is None: st = words[i]["start"]
        acc += norm(words[i]["text"]); en = words[i]["end"]; ws.append(words[i]); i += 1
    assert acc == target, (lid, acc, target)
    spans.append((lid, st, en, ws))

def quietest(a, b):
    a, b = int(a * sr), int(b * sr)
    if b - a < 480: return (a + b) / 2 / sr
    fr = x[a:b][: (b - a) // 480 * 480].reshape(-1, 480)
    return (a + 480 * int(np.argmin((fr ** 2).mean(1))) + 240) / sr

cuts = [max(0.0, spans[0][1] - 0.15)]
for k in range(len(spans) - 1):
    cuts.append(quietest(spans[k][2], spans[k + 1][1]))
GAP = 0.4  # same convention as tts.py / place_vo.py: lines joined with 0.4 s gaps
all_words, off = [], 0.0
cuts.append(min(len(x) / sr, spans[-1][2] + 0.4))
info = []
for k, (lid, st, en, ws) in enumerate(spans):
    a = cuts[k] if k == 0 else cuts[k]
    b = cuts[k + 1]
    # trim to the voice with small handles, so placement is by spoken start
    a2, b2 = max(a, st - 0.08), min(b, en + 0.25)
    seg = x[int(a2 * sr):int(b2 * sr)]
    wavfile.write(os.path.join(out, f"{pre}_{lid}.wav"), sr, (np.clip(seg, -1, 1) * 32767).astype(np.int16))
    info.append({"id": lid, "start": round(st, 3), "end": round(en, 3), "dur": round(b2 - a2, 3), "pause_after": round(spans[k + 1][1] - en, 3) if k + 1 < len(spans) else None})
    all_words += [{"text": w["text"], "start": round(off + w["start"] - a2, 3), "end": round(off + w["end"] - a2, 3)} for w in ws]
    off += len(seg) / sr + GAP
    print(f"{lid} {b2 - a2:5.2f}s  speech {en - st:5.2f}s")
json.dump({"words": all_words}, open(os.path.join(out, f"{pre}_all.json"), "w", encoding="utf-8"), ensure_ascii=False)
json.dump(info, open(os.path.join(out, f"{pre}_split.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
