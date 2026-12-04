"""
CONFERIR A CÂMERA DAS CENAS ABERTAS (20/10/2026). Ferramenta do Claude (Python do editor).

Pedido dele: "a câmera fica na pessoa errada (quem toma alguma coisa, mexe no celular)... de um jeito definitivo".
Nos closes a câmera vai sozinha em quem fala pela voz (quem_fala.py). Na cena ABERTA (mesa inteira, 3+ pessoas,
rostos pequenos) nem a voz nem a boca dizem com certeza quem fala: o rosto é pequeno demais e quem bebe/come mexe a
boca mais do que quem fala (corte 8 do episódio 3). Então, nessas cenas, EU OLHO e travo a câmera no corte:
    "centro": [[t0, t1, x], ...]      (segundos do vídeo final; x = centro do rosto de quem fala no vídeo original)

Uso:  $PY conferir_camera.py "<episódio>" <corte>
Precisa do motion/public/base.mp4 do corte (o app faz ao gerar). Gera motion/cenas_abertas.jpg: para cada cena
aberta, 3 quadros com uma régua de x (0 a 1920) e as palavras faladas na cena, e escreve no terminal as cenas que
ainda NÃO têm "centro"/"camera" no corte. Olhe a prancha, veja quem mexe a boca (pela transcrição: quem conta a
história), e escreva o "centro". Nenhuma cena aberta pode ficar sem conferir.
"""
import json
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np

APP = Path(__file__).resolve().parent
sys.path.insert(0, str(APP / "4) Não mexer"))
sys.path.insert(0, str(APP))

import editar  # noqa: E402
import quem_fala  # noqa: E402
from episodios import Episodio  # noqa: E402

ABERTA_FH = 0.2   # rosto menor que 20% da altura do vídeo = cena aberta


def cenas_abertas(rostos, cenas, fps, sh):
    abertas = []
    for a, b in zip(cenas[:-1], cenas[1:]):
        if b - a < 8:
            continue
        ps = quem_fala._pessoas(rostos, a, b)
        if not ps:
            continue
        fh = max(np.median([r["fh"] for r in p["frames"].values()]) for p in ps)
        if len(ps) >= 3 or (len(ps) >= 2 and fh < ABERTA_FH * sh):
            abertas.append((a, b, sorted(p["x"] for p in ps)))
    return abertas


def main():
    ep = Episodio(sys.argv[1])
    corte = ep.corte(int(sys.argv[2]))
    pasta, pm = ep.pasta_corte(corte), ep.pasta_motion(corte)
    base = str(pm / "public" / "base.mp4")
    vel = float(corte.get("velocidade", 1.0))
    pal = [{"txt": p["txt"], "a": p["a"] / vel, "b": p["b"] / vel}
           for p in json.loads((pasta / "legenda.json").read_text(encoding="utf-8"))]
    sw, sh, fps, _ = editar.info_video(base)
    dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", base]))
    rostos, cenas = editar.analisar_rostos(base, 0.0, dur, sw, sh, fps)
    abertas = cenas_abertas(rostos, cenas, fps, sh)
    # QUEM É CADA VOZ: o rosto de cada voz num CLOSE deste corte (cena de 1 pessoa em que só essa voz fala). Na
    # prancha, cada cena aberta diz qual voz fala em cada trecho; é só achar esse rosto na mesa.
    voz = quem_fala.voz_por_quadro(base, pal, len(rostos), fps, maximo=int(ep.plano().get("pessoas", 3)) + 1)
    rosto_da_voz = {}
    for a, b in zip(cenas[:-1], cenas[1:]):
        ps = quem_fala._pessoas(rostos, a, b)
        if len(ps) != 1 or any(a <= x[0] < b for x in abertas):
            continue
        v = voz[a:b]
        for c in set(int(x) for x in v if x >= 0):
            n = int(np.sum(v == c))
            if n > rosto_da_voz.get(c, (0, 0))[0] and n >= 0.5 * np.sum(v >= 0):
                rosto_da_voz[c] = (n, a + int(np.argmax(v == c)) + n // 2)
    feitos = [(a, b) for a, b, *_ in corte.get("centro", []) + corte.get("camera", [])]
    if not abertas:
        print("nenhuma cena aberta: a câmera vai sozinha em quem fala (pela voz)")
        return
    linhas = []
    cap = cv2.VideoCapture(base)
    for a, b, xs in abertas:
        t0, t1 = a / fps, b / fps
        coberto = any(fa <= t0 + 0.3 and fb >= t1 - 0.3 for fa, fb in feitos)
        texto = " ".join(p["txt"] for p in pal if t0 <= p["a"] < t1)
        trechos, f = [], a
        while f < b:  # quem fala em cada pedaço da cena: "VOZ 1 48.8-52.0"
            g = f
            while g < b and voz[g] == voz[f]:
                g += 1
            if voz[f] >= 0 and g - f >= 0.4 * fps:
                trechos.append(f"VOZ {voz[f]} {f / fps:.1f}-{g / fps:.1f}")
            f = g
        texto = " | ".join(trechos) + " :: " + texto
        situacao = "(já conferida)" if coberto else '<- FALTA pôr "centro"'
        print(f"cena aberta {t0:.1f}-{t1:.1f} s, rostos em x={[round(x) for x in xs]} {situacao}")
        print(f"   fala: {texto}")
        quadros = []
        for f in np.linspace(a + 3, b - 3, 3).astype(int):
            cap.set(cv2.CAP_PROP_POS_FRAMES, int(f))
            ok, fr = cap.read()
            if not ok:
                continue
            for x in range(0, sw, 100):
                cv2.line(fr, (x, 0), (x, 30 if x % 500 else 60), (0, 230, 255), 3)
                if x % 200 == 0:
                    cv2.putText(fr, str(x), (x + 4, 90), cv2.FONT_HERSHEY_SIMPLEX, 1.4, (0, 230, 255), 3)
            for x in xs:
                cv2.line(fr, (int(x), 100), (int(x), sh), (255, 255, 255), 2)
            cv2.putText(fr, f"{f / fps:.1f}s", (20, sh - 30), cv2.FONT_HERSHEY_SIMPLEX, 2, (0, 230, 255), 4)
            quadros.append(cv2.resize(fr, (640, 360)))
        if quadros:
            faixa = np.hstack(quadros + [np.zeros_like(quadros[0])] * (3 - len(quadros)))
            caixa = np.zeros((90, faixa.shape[1], 3), np.uint8)
            cv2.putText(caixa, f"{t0:.1f}-{t1:.1f}s: {texto[:120]}", (10, 35), cv2.FONT_HERSHEY_SIMPLEX, 0.75, (255, 255, 255), 2)
            cv2.putText(caixa, texto[120:240], (10, 75), cv2.FONT_HERSHEY_SIMPLEX, 0.75, (255, 255, 255), 2)
            linhas.append(np.vstack([caixa, faixa]))
    if rosto_da_voz and linhas:  # os rostos de cada voz (closes do corte), no topo da prancha
        fotos = []
        for c, (_, f) in sorted(rosto_da_voz.items()):
            cap.set(cv2.CAP_PROP_POS_FRAMES, f)
            ok, fr = cap.read()
            if ok:
                fr = cv2.resize(fr, (480, 270))
                cv2.putText(fr, f"VOZ {c}", (10, 50), cv2.FONT_HERSHEY_SIMPLEX, 1.6, (0, 230, 255), 4)
                fotos.append(fr)
        if fotos:
            topo = np.hstack(fotos)
            largura = linhas[0].shape[1]
            topo = cv2.resize(topo, (min(largura, topo.shape[1]), int(topo.shape[0] * min(largura, topo.shape[1]) / topo.shape[1])))
            linhas.insert(0, np.pad(topo, ((0, 0), (0, largura - topo.shape[1]), (0, 0))))
        print("rostos das vozes (closes):", {c: f"{f / fps:.1f}s" for c, (_, f) in rosto_da_voz.items()})
    if linhas:
        saida = pm / "cenas_abertas.jpg"
        cv2.imwrite(str(saida), np.vstack(linhas), [cv2.IMWRITE_JPEG_QUALITY, 85])
        print(saida)


if __name__ == "__main__":
    main()
