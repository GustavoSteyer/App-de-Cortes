"""cenas_meio.py <ep> <id...>: uma imagem por cena aberta do corte (quadro do meio da cena) em Episodios/<ep>/.trabalho_claude/meio_<id>.jpg"""
import json, subprocess, sys, glob
from PIL import Image, ImageDraw
from episodios import Episodio
ep = Episodio(sys.argv[1])
for cid in sys.argv[2:]:
    c = ep.corte(int(cid)); pm = ep.pasta_corte(c) / "motion"
    ab = json.load(open(pm / "camera_info.json"))["abertas"]
    ims = []
    for a, b, _ in ab:
        t = (a + b) / 2
        f = f"/tmp/meio_{cid}_{t:.1f}.jpg"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t}", "-i", str(pm / "public" / "base.mp4"), "-frames:v", "1", "-vf", "scale=480:-1", f], check=True)
        im = Image.open(f); ImageDraw.Draw(im).text((6, 6), f"{a:.1f}-{b:.1f}", fill="yellow"); ims.append(im)
    w, h = ims[0].size; cols = min(4, len(ims)); rows = (len(ims) + cols - 1) // cols
    m = Image.new("RGB", (cols * w, rows * h))
    for k, im in enumerate(ims): m.paste(im, ((k % cols) * w, (k // cols) * h))
    out = ep.pasta / ".trabalho_claude" / f"meio_{cid}.jpg"; m.save(out, quality=80); print(cid, ab, out)
