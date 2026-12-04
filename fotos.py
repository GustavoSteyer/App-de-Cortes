"""
Jeito novo (16/10/2026): EU (Claude) busco e baixo as fotos que entram nos efeitos de cada corte. Usa a busca do buscar_midias.py (Wikimedia + Pixabay, só licença
livre; ele autorizou baixar desses dois sites sem perguntar).

Uso (Python do editor, nesta pasta):
  $PY fotos.py buscar "<episódio>" <corte> <nome> "termo 1" ["termo 2"]   # 12 opções + PRANCHA numerada para OLHAR
  $PY fotos.py baixar "<episódio>" <corte> <nome> <k>                     # baixa a opção k -> imagens/<nome>.jpg
  $PY fotos.py ver "<episódio>" <corte> <nome>                            # a foto com grade de 10% (para enquadrar)
  $PY fotos.py enquadrar "<episódio>" <corte> <nome> x0 y0 x1 y1          # em %: tira céu/chão/sobras em volta
  $PY fotos.py buscar-video "<episódio>" <corte> <nome> "termo"          # 22/10/2026: vídeos do Pixabay + PRANCHA
  $PY fotos.py baixar "<episódio>" <corte> <nome> <k>                     #   (o mesmo baixar) -> imagens/<nome>.mp4
  $PY fotos.py ver-video "<episódio>" <corte> <nome>                      #   1 quadro por segundo (escolher "inicio")
A foto fica em Cortes/<id - título>/imagens/<nome>.jpg e é usada no efeitos.json como "foto": "<nome>.jpg".
Créditos (o Wikimedia pede) ficam guardados em imagens/creditos.json.
ENQUADRAR: o carro/motor inteiro ocupando ~75-90% da largura, com uma folga em volta; nunca cortar parte dele.
A original fica em imagens/.originais/ (enquadrar de novo parte sempre dela).
"""
import json
import subprocess
import sys
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageDraw

import buscar_midias as bm
from episodios import Episodio


def _corte(ep_nome, cid):
    ep = Episodio(ep_nome)
    return ep, ep.corte(int(cid))


def cmd_buscar(ep_nome, cid, nome, *termos, tipo="imagem"):
    ep, corte = _corte(ep_nome, cid)
    destino = ep.pasta / ".busca" / str(cid) / nome
    destino.mkdir(parents=True, exist_ok=True)
    lista, avisos = bm.opcoes({"tipo": tipo, "procurar": list(termos)})
    if tipo == "video":  # 22/10/2026: só os vídeos (as fotos que a busca mistura ficam para o "buscar")
        lista = [c for c in lista if c["tipo"] == "video"]
    for a in avisos:
        print("aviso:", a)
    (destino / "opcoes.json").write_text(json.dumps(lista, ensure_ascii=False, indent=1), encoding="utf-8")
    cols, lado = 4, 360
    linhas = (len(lista) + cols - 1) // cols
    prancha = Image.new("RGB", (cols * lado, max(1, linhas) * (lado + 40)), "black")
    d = ImageDraw.Draw(prancha)
    fonte = bm._fonte(22)
    for k, c in enumerate(lista):
        mini = destino / f"{k:02d}.jpg"
        if not mini.exists() and not bm._miniatura(c, mini):
            continue
        im = Image.open(mini).convert("RGB")
        im.thumbnail((lado, lado))
        x, y = (k % cols) * lado, (k // cols) * (lado + 40)
        prancha.paste(im, (x + (lado - im.width) // 2, y + (lado - im.height) // 2))
        cor = (120, 255, 120) if max(c["w"], c["h"]) >= bm.BOM_LADO else (255, 170, 60)
        d.rectangle([x, y + lado, x + lado, y + lado + 40], fill=(20, 20, 20))
        dur = f"  {c.get('dur', 0)}s" if c["tipo"] == "video" else ""
        d.text((x + 6, y + lado + 8), f"{k}  {c['site'][:4]}  {c['w']}x{c['h']}{dur}", font=fonte, fill=cor)
    prancha.save(destino / "prancha.jpg", quality=86)
    print(destino / "prancha.jpg")


def cmd_baixar(ep_nome, cid, nome, k):
    ep, corte = _corte(ep_nome, cid)
    destino = ep.pasta / ".busca" / str(cid) / nome
    c = json.loads((destino / "opcoes.json").read_text(encoding="utf-8"))[int(k)]
    if c["tipo"] == "video":
        return _baixar_video(ep, corte, nome, c)
    dados = bm.ler(c["baixar"], bm.UA_WIKI if c["site"] == "wikimedia" else bm.NAVEGADOR)
    im = Image.open(BytesIO(dados)).convert("RGB")  # .jpg sem transparência
    im.thumbnail((1920, 1920))
    pasta_img = ep.pasta_corte(corte) / "imagens"
    pasta_img.mkdir(parents=True, exist_ok=True)
    arq = pasta_img / f"{nome}.jpg"
    im.save(arq, quality=92)
    _guardar_credito(pasta_img, f"{nome}.jpg", c)
    print(f"{arq}  {im.width}x{im.height}  {c['site']}  {c['licenca']}  {c['autor']}")


def _guardar_credito(pasta_img, arquivo, c):
    cred_arq = pasta_img / "creditos.json"
    cred = json.loads(cred_arq.read_text(encoding="utf-8")) if cred_arq.exists() else {}
    cred[arquivo] = {k_: c.get(k_) for k_ in ("site", "autor", "licenca", "titulo", "pagina")}
    cred_arq.write_text(json.dumps(cred, ensure_ascii=False, indent=1), encoding="utf-8")


# VÍDEO BAIXADO. Vem do Pixabay; vai para imagens/<nome>.mp4 (sem o áudio, até
# 1920 px) e entra no efeitos.json como {"tipo": "foto", "video": "<nome>.mp4", "inicio": <segundo do vídeo>}.
def _baixar_video(ep, corte, nome, c):
    pasta_img = ep.pasta_corte(corte) / "imagens"
    pasta_img.mkdir(parents=True, exist_ok=True)
    bruto = pasta_img / f".{nome}-bruto.mp4"
    bm.baixar_arquivo(c["baixar"], bruto)
    arq = pasta_img / f"{nome}.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(bruto), "-an", "-vf",
                    "scale='min(1920,iw)':-2", "-c:v", "libx264", "-preset", "fast", "-crf", "20",
                    "-pix_fmt", "yuv420p", "-r", "30", str(arq)], check=True)
    bruto.unlink()
    _guardar_credito(pasta_img, f"{nome}.mp4", c)
    print(f"{arq}  {c['w']}x{c['h']}  {c.get('dur')}s  {c['site']}")


def cmd_buscar_video(ep_nome, cid, nome, *termos):
    cmd_buscar(ep_nome, cid, nome, *termos, tipo="video")


def cmd_ver_video(ep_nome, cid, nome):
    """1 quadro por segundo do vídeo baixado (para escolher o "inicio": ~1 s antes da ação)."""
    import tempfile
    ep, corte = _corte(ep_nome, cid)
    arq = ep.pasta_corte(corte) / "imagens" / f"{nome}.mp4"
    saida = ep.pasta / ".busca" / str(cid) / nome / "quadros.jpg"
    saida.parent.mkdir(parents=True, exist_ok=True)
    tmp = Path(tempfile.mkdtemp())
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(arq), "-vf", "fps=1,scale=360:-2",
                    str(tmp / "q%03d.jpg")], check=True)
    qs = sorted(tmp.glob("q*.jpg"))[:30]
    if not qs:
        print("sem quadros");return
    w, h = Image.open(qs[0]).size
    prancha = Image.new("RGB", (5 * w, ((len(qs) + 4) // 5) * h), "black")
    d = ImageDraw.Draw(prancha)
    fonte = bm._fonte(26)
    for k, q in enumerate(qs):
        x, y = (k % 5) * w, (k // 5) * h
        prancha.paste(Image.open(q), (x, y))
        d.rectangle([x, y, x + 70, y + 34], fill="black")
        d.text((x + 6, y + 3), f"{k}s", font=fonte, fill=(255, 220, 0))
    prancha.save(saida, quality=85)
    print(saida)


def _original(ep_nome, cid, nome):
    ep, corte = _corte(ep_nome, cid)
    pasta_img = ep.pasta_corte(corte) / "imagens"
    arq = pasta_img / f"{nome}.jpg"
    orig = pasta_img / ".originais" / f"{nome}.jpg"
    if not orig.exists():
        orig.parent.mkdir(exist_ok=True)
        orig.write_bytes(arq.read_bytes())
    return arq, orig


def cmd_ver(ep_nome, cid, nome):
    arq, orig = _original(ep_nome, cid, nome)
    im = Image.open(orig).convert("RGB")
    im.thumbnail((1200, 1200))
    d = ImageDraw.Draw(im)
    fonte = bm._fonte(18)
    for k in range(1, 10):
        x, y = im.width * k // 10, im.height * k // 10
        d.line([x, 0, x, im.height], fill=(255, 220, 0), width=1)
        d.line([0, y, im.width, y], fill=(255, 220, 0), width=1)
        d.text((x + 3, 3), str(k * 10), font=fonte, fill=(255, 220, 0))
        d.text((3, y + 3), str(k * 10), font=fonte, fill=(255, 220, 0))
    saida = orig.with_name(f"ver-{nome}.jpg")  # dentro de .originais/ (não entra no vídeo)
    im.save(saida, quality=85)
    print(saida)


def cmd_enquadrar(ep_nome, cid, nome, x0, y0, x1, y1):
    arq, orig = _original(ep_nome, cid, nome)
    im = Image.open(orig).convert("RGB")
    caixa = [round(float(v) / 100 * (im.width if k % 2 == 0 else im.height)) for k, v in enumerate((x0, y0, x1, y1))]
    im = im.crop(caixa)
    im.save(arq, quality=92)
    print(f"{arq}  {im.width}x{im.height}")


if __name__ == "__main__":
    {"buscar": cmd_buscar, "buscar-video": cmd_buscar_video, "baixar": cmd_baixar, "ver": cmd_ver,
     "ver-video": cmd_ver_video, "enquadrar": cmd_enquadrar}[sys.argv[1]](*sys.argv[2:])
