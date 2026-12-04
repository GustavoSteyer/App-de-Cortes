"""
CONFERÊNCIA DE QUEM FALA, FALA POR FALA (18/11/2026). Roda com o Python do editor, DEPOIS do preparar_motion.py.

Pedido dele: "a câmera fica na pessoa errada e não na que está falando; já mandei arrumar várias vezes e sempre volta
a acontecer, ache uma solução definitiva". O automático (voz + boca, quem_fala.py) acerta quase sempre, mas não
sempre. A parte definitiva é ESTA: em todo corte, antes de gerar o vídeo, o Claude OLHA esta prancha. Cada linha é
uma fala (mesma voz seguida): à esquerda a cena INTEIRA do podcast com o quadro da câmera em amarelo, à direita o que
vai aparecer no vídeo, e embaixo o texto que está sendo dito. Se o quadro amarelo não está em quem fala:
"camera": [[t0, t1, "esq"|"dir"|"meio"]] ou "centro": [[t0, t1, x]] no corte e rodar de novo.

Uso: <python do editor> conferir_falante.py <plano.json> <id do corte>   ->  motion/falantes.jpg
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

APP = Path(__file__).resolve().parent
sys.path.insert(0, str(APP))
from episodios import Episodio  # noqa: E402
import quem_fala  # noqa: E402

FONTE = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"


def quadro(video, t, w=640):
    r = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{t:.3f}", "-i", video, "-frames:v", "1", "-f", "image2pipe",
                        "-vcodec", "png", "-"], capture_output=True)
    from io import BytesIO
    im = Image.open(BytesIO(r.stdout)).convert("RGB")
    return im


def main():
    plano_arq, cid = sys.argv[1], int(sys.argv[2])
    plano = json.loads(Path(plano_arq).read_text(encoding="utf-8"))
    ep = Episodio(Path(plano_arq).parent.name)
    corte = ep.corte(cid, plano)
    pm = ep.pasta_motion(corte)
    props = json.loads((pm / "props.json").read_text(encoding="utf-8"))
    d = props["dados"]
    fps, cam, palavras = d["fps"], d["camera"], d["palavras"]
    base = str(pm / "public" / "base.mp4")
    voz = quem_fala.voz_por_quadro(base, palavras, len(cam), fps, maximo=int(plano.get("pessoas", 3)) + 1)
    # falas: trechos seguidos da mesma voz (buracos de até 0,6 s já foram preenchidos)
    falas, k = [], 0
    while k < len(voz):
        m = k
        while m < len(voz) and voz[m] == voz[k]:
            m += 1
        if voz[k] >= 0 and (m - k) >= 0.6 * fps:
            falas.append((k, m, int(voz[k])))
        k = m
    # fala muito longa: um quadro a cada ~4 s (a câmera pode trocar de cena no meio)
    linhas = []
    for a, b, c in falas:
        n = max(1, int(round((b - a) / fps / 4)))
        for j in range(n):
            f = int(a + (j + 0.5) * (b - a) / n)
            linhas.append((a, b, c, f))
    fonte = ImageFont.truetype(FONTE, 22)
    peq = ImageFont.truetype(FONTE, 18)
    W, Hc = 640, 360
    larg_rec = int(Hc * 1080 / 1216)
    altura = Hc + 70
    folha = Image.new("RGB", (2 * (W + larg_rec + 30), altura * ((len(linhas) + 1) // 2) + 10), (20, 20, 24))
    cores = [(255, 214, 0), (0, 200, 255), (255, 90, 160), (120, 255, 120), (255, 150, 60)]
    for n, (a, b, c, f) in enumerate(linhas):
        im = quadro(base, f / fps)
        sw, sh = im.size
        x, y, w, h = cam[min(f, len(cam) - 1)]
        rec = im.crop((int(x), int(y), int(x + w), int(y + h))).resize((larg_rec, Hc))
        cena = im.resize((W, Hc))
        dr = ImageDraw.Draw(cena)
        k = W / sw
        dr.rectangle([x * k, y * k, (x + w) * k, (y + h) * k], outline=cores[c % len(cores)], width=4)
        col, lin = n % 2, n // 2
        ox, oy = 10 + col * (W + larg_rec + 30), 10 + lin * altura
        folha.paste(cena, (ox, oy))
        folha.paste(rec, (ox + W + 6, oy))
        texto = " ".join(p["txt"] for p in palavras if a / fps - 0.05 <= p["a"] < b / fps)
        if len(texto) > 70:
            texto = texto[:67] + "..."
        g = ImageDraw.Draw(folha)
        g.text((ox, oy + Hc + 4), f"VOZ {c}  {a / fps:.1f}-{b / fps:.1f} s  (quadro em {f / fps:.1f} s)", fill=cores[c % len(cores)], font=fonte)
        g.text((ox, oy + Hc + 32), texto, fill=(235, 235, 235), font=peq)
    saida = pm / "falantes.jpg"
    folha.save(saida, quality=85)
    print(saida, len(linhas), "quadros,", len(set(c for _, _, c in falas)), "vozes")


if __name__ == "__main__":
    main()
