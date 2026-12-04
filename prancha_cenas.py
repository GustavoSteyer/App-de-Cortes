"""CENAS DE UM CORTE ANTES DE FECHAR O PLANO (01/12/2026; antes ficava em Episodios/1/.trabalho_claude e se perdeu).
Um quadro do vídeo longo a cada 3,5 s dos trechos do corte, com o tempo embaixo. Serve para ver ANTES de gerar:
cena aberta, telão/tela de foto do podcast, logo/QR/patrocinador, carro já mostrado pelo programa.

Uso (Python do editor, tem o Pillow):
  "4) Não mexer/.venv/bin/python" prancha_cenas.py <ep> <id> [passo]  ->  Episodios/<ep>/.trabalho_claude/cenas_<id>.jpg
"""
import subprocess
import sys
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
from episodios import Episodio  # noqa: E402


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        return 2
    ep = Episodio(sys.argv[1])
    corte = ep.corte(int(sys.argv[2]))
    passo = float(sys.argv[3]) if len(sys.argv) > 3 else 3.5
    tempos = []
    for a, b in corte["trechos"]:
        t = float(a) + 0.3
        while t < float(b):
            tempos.append(t)
            t += passo
    W, H, cols = 320, 180, 6
    folha = Image.new("RGB", (cols * W, ((len(tempos) + cols - 1) // cols) * (H + 22)), "black")
    d = ImageDraw.Draw(folha)
    for k, t in enumerate(tempos):
        r = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{t:.2f}", "-i", str(ep.video() or (ep.plano() or {}).get('video')), "-frames:v", "1",
                            "-vf", f"scale={W}:{H}", "-f", "image2", "-c:v", "png", "-"], capture_output=True)
        x, y = (k % cols) * W, (k // cols) * (H + 22)
        if r.stdout:
            folha.paste(Image.open(BytesIO(r.stdout)).convert("RGB"), (x, y))
        m, s = divmod(t, 60)
        d.text((x + 4, y + H + 4), f"{t:.1f} s ({int(m)}:{s:04.1f})", fill="yellow")
    saida = ep.pasta / ".trabalho_claude" / f"cenas_{corte['id']}.jpg"
    saida.parent.mkdir(exist_ok=True)
    folha.save(saida, quality=80)
    print(saida)
    return 0


if __name__ == "__main__":
    sys.exit(main())
