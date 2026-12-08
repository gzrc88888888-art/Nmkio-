# Subtitle files from the placed narration (src/vo.json) + English translation (audio/vo_en.json).
# out/final/subtitles_{zh,en,bilingual}.{srt,vtt}. Chinese is chunked exactly like the burned-in captions.
import json, re, os
L = json.load(open("src/vo.json", encoding="utf-8"))["lines"]
EN = json.load(open("audio/vo_en.json", encoding="utf-8"))
PUNCT = "，。：；？！——、"
def chunks(l):
    out, cur, n = [], "", 0
    def flush():
        nonlocal cur, n
        s = cur.strip().lstrip("，。：；、").rstrip("，。；：、")
        if s: out.append((s, n))
        cur, n = "", 0
    for ch in l["text"]:
        cur += ch
        if ch not in PUNCT and ch != " ": n += 1
        if ch in PUNCT and len(re.sub(r"[，。：；？！——、\s]", "", cur)) >= 6: flush()
    flush()
    res, ci = [], 0
    for s, n in out:
        a = l["chars"][ci]["t0"] if ci < len(l["chars"]) else l["t"]
        b = l["chars"][min(len(l["chars"]) - 1, ci + n - 1)]["t1"] if l["chars"] else l["t"] + l["d"]
        res.append([s, a, b]); ci += n
    return res
def ts(t, vtt=False):
    h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60
    return f"{h:02d}:{m:02d}:{s:06.3f}".replace(".", "." if vtt else ",")
zh = [c for l in L for c in chunks(l)]
for i in range(len(zh)):
    nx = zh[i + 1][1] if i + 1 < len(zh) else 1e9
    zh[i][2] = min(nx - 0.04, zh[i][2] + 0.7)
lines = []
for l in L:
    a = l["chars"][0]["t0"] if l["chars"] else l["t"]
    b = l["chars"][-1]["t1"] if l["chars"] else l["t"] + l["d"]
    lines.append([l["text"], EN[l["id"]], a, b + 0.5])
for i in range(len(lines) - 1): lines[i][3] = min(lines[i][3], lines[i + 1][2] - 0.04)
os.makedirs("out/final", exist_ok=True)
def write(name, cues):
    for vtt in (False, True):
        with open(f"out/final/{name}.{'vtt' if vtt else 'srt'}", "w", encoding="utf-8") as f:
            if vtt: f.write("WEBVTT\n\n")
            for i, (txt, a, b) in enumerate(cues, 1):
                if not vtt: f.write(f"{i}\n")
                f.write(f"{ts(a, vtt)} --> {ts(b, vtt)}\n{txt}\n\n")
write("subtitles_zh", [(s, a, b) for s, a, b in zh])
write("subtitles_en", [(e, a, b) for _, e, a, b in lines])
write("subtitles_bilingual", [(z.rstrip("。") + "\n" + e, a, b) for z, e, a, b in lines])
print(len(zh), "zh cues,", len(lines), "en/bilingual cues")
