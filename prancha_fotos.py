"""PRANCHA DAS FOTOS.

Uma folha com TODAS as fotos/vídeos do corte, cada uma ao lado da frase em que ela entra (a palavra em amarelo), do que
o Claude disse que ela mostra ("mostra") e da palavra falada que ela representa ("dito"). O Claude OLHA a folha e faz a
pergunta do manual para cada uma: "quem assiste olha e entende na hora o que está sendo dito AGORA?". O selo.py só
libera o corte se esta folha foi feita depois do último efeitos.json.

Uso (Python do editor, tem o Pillow):  "4) Não mexer/.venv/bin/python" prancha_fotos.py <ep> <id>  ->  motion/fotos.jpg
"""
import json
import subprocess
import sys
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

APP = Path(__file__).resolve().parent
sys.path.insert(0, str(APP))
from episodios import Episodio  # noqa: E402

FONTE = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"
W, FOTO_H, LINHA_H = 1500, 300, 340


def miniatura(arq):
    if arq.suffix.lower() in (".mp4", ".mov"):
        r = subprocess.run(["ffmpeg", "-v", "error", "-ss", "1", "-i", str(arq), "-frames:v", "1", "-f", "image2pipe",
                            "-vcodec", "png", "-"], capture_output=True)
        im = Image.open(BytesIO(r.stdout))
    else:
        im = Image.open(arq)
    im = im.convert("RGBA")
    fundo = Image.new("RGBA", im.size, (90, 90, 96, 255))  # PNG sem fundo aparece sobre cinza
    im = Image.alpha_composite(fundo, im).convert("RGB")
    im.thumbnail((480, FOTO_H))
    return im


def quebrar(texto, fonte, largura, d):
    linhas, atual = [], ""
    for w in texto.split():
        teste = (atual + " " + w).strip()
        if d.textlength(teste.replace("[", "").replace("]", ""), font=fonte) > largura and atual:
            linhas.append(atual)
            atual = w
        else:
            atual = teste
    return linhas + ([atual] if atual else [])


def main():
    ep = Episodio(sys.argv[1])
    corte = ep.corte(int(sys.argv[2]))
    pc, pm = ep.pasta_corte(corte), ep.pasta_motion(corte)
    vel = float(corte.get("velocidade") or 1.0)
    pal = [dict(p, a=p["a"] / vel) for p in (ep.legenda(corte) or [])]
    efeitos = json.loads((pm / "efeitos.json").read_text(encoding="utf-8")).get("efeitos", [])
    fotos = [e for e in efeitos if e.get("tipo") in ("midia", "foto") and (e.get("foto") or e.get("video"))]
    f_txt, f_peq = ImageFont.truetype(FONTE, 30), ImageFont.truetype(FONTE, 24)
    folha = Image.new("RGB", (W, max(1, len(fotos)) * LINHA_H + 80), (22, 22, 26))
    d = ImageDraw.Draw(folha)
    d.text((20, 20), f"Corte {corte['id']} — {corte.get('titulo', '')}: {len(fotos)} fotos/vídeos", fill=(255, 255, 255), font=f_txt)
    for n, e in enumerate(fotos):
        y = 80 + n * LINHA_H
        nome = e.get("foto") or e.get("video")
        arq = pc / "imagens" / nome
        try:
            mini = miniatura(arq)
            folha.paste(mini, (20 + (480 - mini.width) // 2, y))
        except Exception as erro:
            d.text((20, y + 100), f"NÃO ABRIU: {nome} ({erro})", fill=(255, 80, 80), font=f_peq)
        i = int(e.get("idx", 0))
        x0 = 530
        t = pal[i]["a"] if 0 <= i < len(pal) else 0
        d.text((x0, y), f"{n + 1}) {t:.1f} s   {nome}", fill=(160, 160, 170), font=f_peq)
        d.text((x0, y + 36), f"DITO: {e.get('dito') or '— FALTOU —'}", fill=(255, 230, 0), font=f_txt)
        d.text((x0, y + 76), f"MOSTRA: {e.get('mostra') or '— FALTOU —'}", fill=(120, 220, 255), font=f_txt)
        frase = " ".join((f"[{p['txt']}]" if k == i else p["txt"]) for k, p in enumerate(pal) if i - 8 <= k <= i + 10)
        yy = y + 130
        for linha in quebrar(frase, f_txt, W - x0 - 30, d)[:4]:
            xx = x0
            for w in linha.split():
                cor = (255, 230, 0) if w.startswith("[") else (235, 235, 235)
                w2 = w.strip("[]") + " "
                d.text((xx, yy), w2, fill=cor, font=f_txt)
                xx += d.textlength(w2, font=f_txt)
            yy += 40
        d.line([(20, y + LINHA_H - 12), (W - 20, y + LINHA_H - 12)], fill=(60, 60, 66), width=2)
    saida = pm / "fotos.jpg"
    folha.save(saida, quality=85)
    print(saida, len(fotos), "fotos")


if __name__ == "__main__":
    main()
