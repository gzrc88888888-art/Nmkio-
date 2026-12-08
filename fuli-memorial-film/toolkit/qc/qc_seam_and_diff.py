"""v6 final QC: specs, loudness of decoded AAC, seam diffs, frame-diff curve, black frames, contact sheet."""
import subprocess, json, sys, os, re
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "out", os.environ.get("QC_DIR", "v7_final")); os.makedirs(os.path.join(OUT, "chk"), exist_ok=True)
F = sys.argv[1] if len(sys.argv) > 1 else os.path.join(OUT, os.environ.get("QC_FILE", "复利_巴菲特纪念_9x16_成片_v7.mp4")); SEAM = 6182
res = {}
# raw packet timestamps (no ffmpeg frame filling)
pk = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "packet=pts", "-of", "csv=p=0", F], capture_output=True, text=True).stdout.split()
tb = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=time_base", "-of", "csv=p=0", F], capture_output=True, text=True).stdout.strip()
num, den = map(int, tb.split("/"))
pts = np.sort(np.array([int(x) for x in pk if x.strip().lstrip("-").isdigit()]))
dd = np.diff(pts)
res["pts"] = dict(packets=int(len(pts)), time_base=tb, first=float(pts[0] * num / den), last=float(pts[-1] * num / den),
                  step_min=float(dd.min() * num / den), step_max=float(dd.max() * num / den), steps_unique=sorted({int(x) for x in dd}))

pr = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", F], capture_output=True, text=True).stdout)
v = [s for s in pr["streams"] if s["codec_type"] == "video"][0]; a = [s for s in pr["streams"] if s["codec_type"] == "audio"][0]
res["spec"] = dict(dur=float(pr["format"]["duration"]), w=v["width"], h=v["height"], fps=v["r_frame_rate"], nb=v.get("nb_frames"),
                   prim=v.get("color_primaries"), trc=v.get("color_transfer"), space=v.get("color_space"), range=v.get("color_range"),
                   vdur=float(v.get("duration", 0)), acodec=a["codec_name"], ar=a["sample_rate"], abr=a.get("bit_rate"), adur=float(a.get("duration", 0)))

e = subprocess.run(["ffmpeg", "-nostats", "-i", F, "-map", "0:a", "-af", "ebur128=peak=true:framelog=quiet", "-f", "null", "-"], capture_output=True, text=True).stderr
summ = e[e.rfind("Summary:"):]
res["I"] = float(re.search(r"I:\s+(-?[\d.]+) LUFS", summ).group(1))
res["LRA"] = float(re.search(r"LRA:\s+(-?[\d.]+) LU", summ).group(1))
res["TP"] = float(re.search(r"Peak:\s+(-?[\d.]+) dBFS", summ[summ.find("True peak"):]).group(1))
ln = subprocess.run(["ffmpeg", "-nostats", "-i", F, "-map", "0:a", "-af", "loudnorm=I=-14:TP=-1:print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr
j = json.loads(ln[ln.rfind("{"):ln.rfind("}") + 1]); res["loudnorm_I"] = float(j["input_i"]); res["loudnorm_TP"] = float(j["input_tp"])

def frames(f0, n):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", F, "-vf", f"trim=start_frame={f0}:end_frame={f0 + n}", "-fps_mode", "passthrough",
                          "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, 1920, 1080, 3).astype(np.int16)

seam = frames(SEAM - 3, 6)
res["seam"] = []
for k in range(5):
    d = np.abs(seam[k + 1] - seam[k])
    res["seam"].append(dict(pair=f"{SEAM - 3 + k}->{SEAM - 2 + k}", full=round(float(d.mean()), 3), screen=round(float(d[410:1010, 90:990].mean()), 3)))
for k, im in enumerate(seam):
    Image.fromarray(im.astype(np.uint8)).save(os.path.join(OUT, "chk", f"seam_{SEAM - 3 + k}.png"))

# whole-film curve at FULL res (mean |diff| RGB, 0–255 scale) + luma for black frames
cmd = ["ffmpeg", "-v", "error", "-i", F, "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
p = subprocess.Popen(cmd, stdout=subprocess.PIPE); sz = 1080 * 1920 * 3
prev = None; diffs = []; luma = []; sheet = []; i = 0
while True:
    b = p.stdout.read(sz)
    if len(b) < sz: break
    f = np.frombuffer(b, np.uint8).reshape(1920, 1080, 3).astype(np.int16)
    luma.append(float(f.mean()))
    diffs.append(float(np.abs(f - prev).mean()) if prev is not None else 0.0)
    if i % 150 == 0: sheet.append((i, Image.fromarray(f.astype(np.uint8)).resize((360, 640))))
    prev = f; i += 1
res["n_frames_decoded"] = i
diffs = np.array(diffs); luma = np.array(luma); t = np.arange(i) / 30
EXEMPT = [(0.33, 2.0), (196.18, 199.16)]   # lamp strike from black (gate 3 H1 reveals from 0.33 s), H3 lamp-out
ok = np.array([not any(a <= tt <= b for a, b in EXEMPT) for tt in t])
bad = [(round(t[k], 2), round(diffs[k], 2)) for k in np.where((diffs > 8) & ok)[0]]
res["diff_max_nonexempt"] = round(float(diffs[ok].max()), 2); res["diff_over8"] = bad
blk = t[luma < 4.0]
runs = []
for tt in blk:
    if runs and tt - runs[-1][1] < 0.05: runs[-1][1] = tt
    else: runs.append([tt, tt])
res["black_runs"] = [(round(a, 2), round(b, 2)) for a, b in runs]
np.save(os.path.join(OUT, "chk", "diffs.npy"), diffs)

cols = 9; rows = (len(sheet) + cols - 1) // cols
S = Image.new("RGB", (cols * 360, rows * 670), (20, 20, 20)); d = ImageDraw.Draw(S)
for k, (fi, im) in enumerate(sheet):
    x, y = (k % cols) * 360, (k // cols) * 670; S.paste(im, (x, y)); d.text((x + 6, y + 644), f"{fi / 30:.1f}s", fill=(255, 255, 255))
S.save(os.path.join(OUT, "chk", "contact_5s.jpg"), quality=85)
json.dump(res, open(os.path.join(OUT, "chk", "qc.json"), "w"), ensure_ascii=False, indent=1)
print(json.dumps(res, ensure_ascii=False, indent=1))
