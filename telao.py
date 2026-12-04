"""TELA DE FOTO DO PODCAST.
O programa põe a foto do carro numa moldura com o LOGO deles e uma janelinha das pessoas; a câmera dava zoom num pedaço
("o vídeo ficou bugado"). Aqui, no base.mp4 do corte, cada quadro dessa tela vira: a FOTO deles (sem moldura/logo/janelinha)
inteira na largura da faixa, acima da legenda, com o fundo da própria foto desfocado. Só liga com "telao" no plano.json:
  "telao": {"ref": "telao_ref.png",            quadro de exemplo da tela em 96x54, na pasta do episódio
            "foto": [x0, y0, x1, y1],          a foto dentro da tela (pixels do vídeo)
            "apagar": [[x0, y0, x1, y1]]}      o que cobre a foto (canto da janelinha): preenchido pela vizinhança
"""
import subprocess
from pathlib import Path

import numpy as np

PW, PH = 96, 54
LARG_CAMERA = 934          # recorte da câmera nesses quadros (altura 1080 -> faixa 1080x1248)
TOPO_FOTO = 170            # alto da foto dentro do recorte: acaba antes da legenda


def _mascara():
    m = np.zeros((PH, PW), bool)   # só a moldura de fora (não muda com a foto)
    m[49:53, 18:58] = True
    m[22:30, 90:95] = True
    m[1:4, 80:95] = True
    return m


def achar(video, ref_arq):
    """Quadros (índices) do vídeo em que a tela de foto está no ar."""
    from PIL import Image
    ref = np.asarray(Image.open(ref_arq).convert("RGB").resize((PW, PH)), float)
    m = _mascara()
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", video, "-vf", f"scale={PW}:{PH}", "-pix_fmt", "rgb24",
                          "-f", "rawvideo", "-"], stdout=subprocess.PIPE)
    achou, i = [], 0
    while True:
        b = p.stdout.read(PW * PH * 3)
        if len(b) < PW * PH * 3:
            break
        q = np.frombuffer(b, np.uint8).reshape(PH, PW, 3).astype(float)
        if np.abs(q[m] - ref[m]).mean() < 28:
            achou.append(i)
        i += 1
    p.wait()
    return achou


def montar(quadro, cfg):
    """Um quadro novo (mesmo tamanho) com a foto inteira no meio do recorte da câmera."""
    import cv2
    h, w = quadro.shape[:2]
    q = quadro.copy()
    if cfg.get("apagar"):
        masc = np.zeros((h, w), np.uint8)
        for x0, y0, x1, y1 in cfg["apagar"]:
            masc[y0:y1, x0:x1] = 255
        q = cv2.inpaint(q, masc, 7, cv2.INPAINT_TELEA)
    x0, y0, x1, y1 = cfg["foto"]
    foto = q[y0:y1, x0:x1]
    fundo = cv2.resize(foto, (w, h))
    fundo = (cv2.GaussianBlur(fundo, (0, 0), 35) * 0.45).astype(np.uint8)
    alt = round(LARG_CAMERA * foto.shape[0] / foto.shape[1])
    cx = (w - LARG_CAMERA) // 2
    fundo[TOPO_FOTO:TOPO_FOTO + alt, cx:cx + LARG_CAMERA] = cv2.resize(foto, (LARG_CAMERA, alt), interpolation=cv2.INTER_AREA)
    return fundo


def com_foto(arq, w, h):
    """30/11/2026 (corte 12: "ele fala sobre Gol GTI e aparece a foto desse carro"): quando a foto que o podcast pôs na
    tela NÃO é o carro da fala, o corte leva "telao_fotos": ["x.jpg", ...] (da pasta imagens/) no lugar dela."""
    import cv2
    foto = cv2.imread(str(arq))
    fundo = cv2.resize(foto, (w, h))
    fundo = (cv2.GaussianBlur(fundo, (0, 0), 35) * 0.45).astype(np.uint8)
    esc = min(LARG_CAMERA / foto.shape[1], 540 / foto.shape[0])
    lw, lh = round(foto.shape[1] * esc), round(foto.shape[0] * esc)
    cx = (w - lw) // 2
    fundo[120:120 + lh, cx:cx + lw] = cv2.resize(foto, (lw, lh), interpolation=cv2.INTER_AREA)
    return fundo


def aplicar(video, cfg, pasta_ep, fps, w, h, fotos=None):
    """Troca no próprio `video` os quadros da tela de foto. Devolve o conjunto desses quadros."""
    quadros = set(achar(video, Path(pasta_ep) / cfg["ref"]))
    if not quadros:
        return quadros
    nossas = [com_foto(f, w, h).tobytes() for f in fotos or []]
    ordem = {f: k for k, f in enumerate(sorted(quadros))}
    # 30/11/2026 (corte 18: "a foto aparece e logo some, daí aparece outra"): tela que fica menos de 3,5 s não é
    # mostrada: nesses quadros continua a última imagem das pessoas (sem as nossas fotos no lugar).
    segurar = set()
    if not nossas:
        pedacos = []
        for f in sorted(quadros):
            if pedacos and f - pedacos[-1][-1] <= 2:
                pedacos[-1].append(f)
            else:
                pedacos.append([f])
        for p_ in pedacos:
            if p_[0] > 0 and p_[-1] - p_[0] + 1 < 3.5 * fps:
                segurar.update(range(p_[0], p_[-1] + 1))
    ultimo = None
    saida = video + ".telao.mp4"
    le = subprocess.Popen(["ffmpeg", "-v", "error", "-i", video, "-pix_fmt", "bgr24", "-f", "rawvideo", "-"],
                          stdout=subprocess.PIPE)
    grava = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{w}x{h}",
                              "-r", f"{fps}", "-i", "-", "-i", video, "-map", "0:v", "-map", "1:a", "-c:v", "libx264",
                              "-crf", "14", "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "copy",
                              "-movflags", "+faststart", saida], stdin=subprocess.PIPE)
    i, foto_base, pronto = 0, None, None
    x0, y0, x1, y1 = cfg["foto"]
    while True:
        b = le.stdout.read(w * h * 3)
        if len(b) < w * h * 3:
            break
        if i in segurar and ultimo is not None:
            b = ultimo
        elif i in quadros and nossas:   # as nossas fotos, uma depois da outra, em partes iguais
            b = nossas[ordem[i] * len(nossas) // len(ordem)]
        elif i in quadros:
            q = np.frombuffer(b, np.uint8).reshape(h, w, 3)
            pedaco = q[y0:y0 + (y1 - y0) // 2, x0:x1].astype(np.int16)   # metade de cima: sem janelinha
            if foto_base is None or np.abs(pedaco - foto_base).mean() > 9:  # trocou a foto: monta de novo
                foto_base, pronto = pedaco, montar(q, cfg).tobytes()
            b = pronto
        else:
            ultimo = b
        grava.stdin.write(b)
        i += 1
    grava.stdin.close()
    if le.wait() or grava.wait():
        raise RuntimeError("não consegui montar a tela de foto no base.mp4")
    Path(saida).replace(video)
    return quadros - segurar
