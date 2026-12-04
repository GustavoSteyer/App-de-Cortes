"""
Jeito novo (16/10/2026): confere o vídeo pronto antes de ele chegar em "Revisar cortes".
Roda com o Python do editor. Uso: conferir_motion.py <video.mp4> <saida.json> [pulos.txt]

1. Faixas pretas: acima de y=352 e abaixo de y=1600 tem que ser preto.
2. Queixo x legenda: o queixo de quem fala
   (YuNet + FaceLandmarker, ponto 152) tem que ficar acima da legenda (letras a partir de y~1148), também nos pulos.
Grava {"preto": {...}, "queixo": {...}, "ok": true|false} e escreve um resumo.
"""
import json
import subprocess
import sys
import time
from pathlib import Path

import numpy as np

EDITOR = Path(__file__).resolve().parent / "4) Não mexer"
W, H = 540, 960  # metade do 1080x1920
CIMA, BAIXO = 352 // 2 - 3, 1600 // 2 + 3  # 3 px (meio) de folga por causa da compressão
QUEIXO_LIMITE = 1125


def quadros(video, fps, formato, canais):
    proc = subprocess.Popen(["ffmpeg", "-v", "error", "-i", video, "-vf", f"fps={fps},scale={W}:{H}", "-f", "rawvideo",
                             "-pix_fmt", formato, "-"], stdout=subprocess.PIPE)
    tam = W * H * canais
    i = 0
    while True:
        bruto = proc.stdout.read(tam)
        if len(bruto) < tam:
            break
        yield i / fps, np.frombuffer(bruto, np.uint8).reshape((H, W, canais) if canais > 1 else (H, W))
        i += 1
    proc.wait()


def conferir_preto(video):
    ruins, total = [], 0
    for t, fr in quadros(video, 10, "gray", 1):
        total += 1
        for area in (fr[:CIMA], fr[BAIXO:]):
            if int((area > 24).sum()) > 20:
                ruins.append(round(t, 1))
                break
    return {"ok": not ruins, "quadros": len(ruins), "de": total, "tempos": ruins[:20]}


def conferir_queixo(video, pulos):
    import cv2
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision
    modelos = EDITOR / "modelos"
    yunet = cv2.FaceDetectorYN.create(str(modelos / "face_detection_yunet.onnx"), "", (W, H), 0.7)
    marc = vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=str(modelos / "face_landmarker.task"), delegate=BaseOptions.Delegate.CPU),
        running_mode=vision.RunningMode.IMAGE, num_faces=1))
    k = 1920 / H
    normal, nos_pulos = [], []
    for t, fr in quadros(video, 6, "bgr24", 3):
        _, faces = yunet.detect(fr)
        if faces is None or not len(faces):
            continue
        x, y, w, h = max(faces, key=lambda f: f[2] * f[3])[:4]
        lado = int(max(w, h) * 2)
        x0, y0 = int(max(x + w / 2 - lado / 2, 0)), int(max(y + h / 2 - lado / 2, 0))
        rec = fr[y0:y0 + lado, x0:x0 + lado]
        if not rec.size:
            continue
        res = marc.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(cv2.resize(rec, (256, 256)), cv2.COLOR_BGR2RGB)))
        if not res.face_landmarks:
            continue
        q = (y0 + res.face_landmarks[0][152].y * rec.shape[0]) * k
        (nos_pulos if any(a <= t <= b for a, b in pulos) else normal).append((round(t, 1), round(q)))
    pior = max(normal, key=lambda v: v[1], default=(0, 0))
    pior_pulo = max(nos_pulos, key=lambda v: v[1], default=(0, 0))
    return {"ok": pior[1] <= QUEIXO_LIMITE and pior_pulo[1] <= QUEIXO_LIMITE, "max": pior[1], "max_em": pior[0],
            "max_pulos": pior_pulo[1], "max_pulos_em": pior_pulo[0],
            "acima_do_limite": sorted({t for t, q in normal + nos_pulos if q > QUEIXO_LIMITE})[:20]}


def main():
    video, saida = sys.argv[1], sys.argv[2]
    pulos = []
    if len(sys.argv) > 3 and Path(sys.argv[3]).exists():
        txt = Path(sys.argv[3]).read_text().strip()
        pulos = [tuple(map(float, p.split("-"))) for p in txt.split(",") if p]
    print("conferindo as faixas pretas ...", flush=True)
    preto = conferir_preto(video)
    print("conferindo o queixo x legenda ...", flush=True)
    queixo = conferir_queixo(video, pulos)
    resultado = {"preto": preto, "queixo": queixo, "ok": preto["ok"] and queixo["ok"], "quando": time.time()}
    Path(saida).write_text(json.dumps(resultado, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"faixas pretas: {'OK' if preto['ok'] else str(preto['quadros']) + ' quadros com algo no preto'}")
    print(f"queixo: mais baixo y={queixo['max']} (pulos: y={queixo['max_pulos']}) -> {'OK' if queixo['ok'] else 'EM CIMA DA LEGENDA'}")


if __name__ == "__main__":
    main()
