# usage: python scripts/sheet.py out.jpg img1 img2 ... (labels = file names) — contact sheet, 6 per row
import sys
from PIL import Image, ImageDraw, ImageFont
out, files = sys.argv[1], sys.argv[2:]
ims = [Image.open(f).convert("RGB") for f in files]
w, h = 270, 480
cols = min(6, len(ims)); rows = (len(ims) + cols - 1) // cols
S = Image.new("RGB", (cols * (w + 6), rows * (h + 30)), (40, 40, 40))
d = ImageDraw.Draw(S)
for i, (im, f) in enumerate(zip(ims, files)):
    im = im.resize((w, h))
    x, y = (i % cols) * (w + 6), (i // cols) * (h + 30)
    S.paste(im, (x, y + 24))
    d.text((x + 4, y + 4), f.split("/")[-1], fill=(255, 255, 255))
S.save(out, quality=90)
