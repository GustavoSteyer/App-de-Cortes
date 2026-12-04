"""Prancha do VÍDEO PRONTO de um corte (1 quadro a cada 2,5 s) para conferir antes de avisar ele (MANUAL §9).
Uso: "4) Não mexer/.venv/bin/python" revisar.py <ep> <id> [passo]  -> Cortes/<corte>/motion/revisao.jpg"""
import subprocess, sys
from io import BytesIO
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, str(Path(__file__).resolve().parent))
from episodios import Episodio
ep = Episodio(sys.argv[1]); c = ep.corte(int(sys.argv[2])); passo = float(sys.argv[3]) if len(sys.argv) > 3 else 2.5
# 01/12/2026: corte aprovado não se confere
if c.get("ok_revisao") or c.get("entregue"):
    sys.exit(f"corte {c['id']} já foi APROVADO por ele: não se confere")
v = ep.video_final(c)
dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(v)], capture_output=True, text=True).stdout)
ts = [k * passo + 0.5 for k in range(int(dur // passo) + 1) if k * passo + 0.5 < dur - 0.1]
W, H, cols = 270, 480, 8
f = Image.new("RGB", (cols * W, ((len(ts) + cols - 1) // cols) * (H + 26)), "black"); d = ImageDraw.Draw(f)
fonte = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 20)
for k, t in enumerate(ts):
    png = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{t:.2f}", "-i", str(v), "-frames:v", "1", "-f", "image2pipe", "-vcodec", "png", "-"], capture_output=True).stdout
    im = Image.open(BytesIO(png)).convert("RGB").resize((W, H))
    x, y = (k % cols) * W, (k // cols) * (H + 26)
    f.paste(im, (x, y)); d.text((x + 6, y + H + 2), f"{t:.1f} s", fill="yellow", font=fonte)
saida = ep.pasta_motion(c) / "revisao.jpg"; f.save(saida, quality=82); print(saida, f"{dur:.1f} s", len(ts), "quadros")
