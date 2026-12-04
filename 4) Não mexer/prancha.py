"""
Monta uma prancha com todas as midias que o usuario baixou para um corte (imagens e 2
quadros de cada video), numeradas na ordem em que foram salvas, para o Claude olhar o
conteudo e encaixar cada uma no item certo.
Uso: python prancha.py <pasta do corte> <saida.jpg>
Imprime a lista "numero  caminho relativo".
"""
import glob
import os
import subprocess
import sys
import tempfile

from PIL import Image, ImageDraw, ImageFont

EXT = (".jpg", ".jpeg", ".png", ".webp", ".avif", ".mp4", ".mov", ".webm", ".m4v")
AQUI = os.path.dirname(os.path.abspath(__file__))


def main():
    pasta, saida = sys.argv[1], sys.argv[2]
    final = os.path.basename(os.path.normpath(pasta)) + ".mp4"
    arqs = [p for p in glob.glob(os.path.join(pasta, "imagens", "*")) + glob.glob(os.path.join(pasta, "*"))
            if os.path.isfile(p) and p.lower().endswith(EXT) and os.path.basename(p) != final]
    arqs.sort(key=os.path.getmtime)
    fonte = ImageFont.truetype(os.path.join(AQUI, "fontes", "Montserrat.ttf"), 15)
    tiles = []
    tmp = tempfile.mktemp(suffix=".jpg")
    for k, p in enumerate(arqs, 1):
        print(f"{k}\t{os.path.relpath(p, pasta)}")
        if p.lower().endswith((".mp4", ".mov", ".webm", ".m4v")):
            quadros = [(1, f"{k} VIDEO 1s"), (5, f"{k} VIDEO 5s")]
        else:
            quadros = [(None, str(k))]
        for ss, rot in quadros:
            try:
                if ss is None:
                    im = Image.open(p).convert("RGB")
                else:
                    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(ss), "-i", p, "-frames:v", "1", tmp])
                    im = Image.open(tmp).convert("RGB")
            except Exception:
                continue
            im.thumbnail((200, 240))
            t = Image.new("RGB", (200, 265), "white")
            t.paste(im, (0, 0))
            ImageDraw.Draw(t).text((3, 245), rot, fill="red", font=fonte)
            tiles.append(t)
    if not tiles:
        print("(nenhuma midia)")
        return
    por_linha = 8
    linhas = (len(tiles) + por_linha - 1) // por_linha
    sh = Image.new("RGB", (200 * min(len(tiles), por_linha), 265 * linhas), "white")
    for i, t in enumerate(tiles):
        sh.paste(t, (200 * (i % por_linha), 265 * (i // por_linha)))
    sh.save(saida)


if __name__ == "__main__":
    main()
