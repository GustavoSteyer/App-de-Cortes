"""
Achar os momentos para a câmera "pular".

1) Risadas: "quando alguém der risada, faça o efeito da câmera mudando de posição".
2) Momentos fortes: "faça esses efeitos com mais frequência, não apenas quando a pessoa dá risada: quando a pessoa
   faz uma expressão com o rosto ou fala alguma palavra forte; prende a pessoa no vídeo".

O Claude não escuta o áudio, então este programa mede o som do corte e lista:
- RISADAS prováveis: pedaços com som alto e SEM palavra na legenda (ou palavra "kkk", "haha", "risos");
- PALAVRAS FORTES: as palavras ditas com mais força (pico de volume bem acima do normal da fala), uma a cada 4 s
  no mínimo, fora das mídias (com imagem na tela o efeito nem aparece).
Para cada uma tira 3 fotos numa prancha. O Claude OLHA (risada = gente rindo; momento forte = palavra que pesa na
frase e/ou cara de espanto, indignação, ênfase) e põe no corte, no tempo FINAL do corte:
  "risadas": [[inicio, fim], ...]   e   "pulos": [[inicio, fim], ...]   (o editar.py faz o efeito)

Uso (nesta pasta, com o Python do editor):
  "4) Não mexer/.venv/bin/python" achar_momentos.py "<episódio>" <corte>
"""
import re
import subprocess
import sys
import warnings
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

import episodios
from episodios import Episodio

warnings.filterwarnings("ignore")  # avisos do protobuf/mediapipe que não importam
PASTA_APP = Path(__file__).resolve().parent
FONTE = PASTA_APP / "4) Não mexer" / "fontes" / "Montserrat.ttf"
AMBIENTE = {"PATH": "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"}
JANELA = 0.05      # o som é medido de 50 em 50 ms
MIN_RISADA = 0.6   # pedaço sem palavra menor que isso é só respiração
PALAVRA_RISO = re.compile(r"^(k{2,}|(ha){2,}h?|(he){2,}h?|risos?|rs{1,})$")  # palavra inteira (não pegar "conversar")
FORTE = 1.5        # pico da palavra 1,5x acima do normal das palavras = dita com força
ENTRE_FORTES = 4.0  # no mínimo 4 s entre um momento forte e outro
PULO = (-0.15, 0.69)  # janela sugerida em volta da palavra forte (0,84 s = 2 pulos de 0,42 s, sem um 3o pela metade)
DUR_MIDIA = 3.7    # tempo que uma mídia costuma ficar na tela (com a transição de saída)


def audio_do_corte(video, trechos):
    """Volume (RMS) de 50 em 50 ms no tempo do corte (antes da aceleração), juntando os trechos."""
    partes = []
    for a, b in trechos:
        bruto = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{float(a):.3f}", "-t", f"{float(b) - float(a):.3f}",
                                "-i", str(video), "-vn", "-ac", "1", "-ar", "16000", "-f", "s16le", "-"],
                               capture_output=True, env=AMBIENTE).stdout
        partes.append(np.frombuffer(bruto, np.int16).astype(np.float32))
    som = np.concatenate(partes) if partes else np.zeros(0, np.float32)
    n = int(len(som) / (16000 * JANELA))
    return np.sqrt((som[:n * 800].reshape(n, 800) ** 2).mean(axis=1)) if n else np.zeros(0)


def risadas(legenda, rms, dur):
    """Pedaços sem palavra e com som alto (perto do volume da fala), e palavras de riso ("kkk", "haha")."""
    falando = np.zeros(len(rms), bool)
    for p in legenda:
        falando[int(p["a"] / JANELA):int(p["b"] / JANELA) + 1] = True
    fala = np.median(rms[falando]) if falando.any() else np.median(rms)
    alto = rms >= 0.45 * fala
    achados = []
    marcas = [0.0] + [x for p in legenda for x in (p["a"], p["b"])] + [dur]
    for a, b in zip(marcas[0::2], marcas[1::2]):  # buracos entre uma palavra e a próxima
        if b - a < MIN_RISADA:
            continue
        trecho = alto[int(a / JANELA):int(b / JANELA)]
        if len(trecho) and trecho.mean() >= 0.6:
            achados.append([round(a, 2), round(b, 2), "som alto sem palavra"])
    for p in legenda:
        if PALAVRA_RISO.match(re.sub(r"[^a-z]", "", p["txt"].lower())):
            achados.append([round(p["a"], 2), round(max(p["b"], p["a"] + MIN_RISADA), 2), f"palavra “{p['txt'].strip()}”"])
    return sorted(achados)


def fortes(legenda, rms, ocupado):
    """As palavras ditas com mais força, longe umas das outras e fora das mídias/risadas."""
    picos = []
    for i, p in enumerate(legenda):
        trecho = rms[int(p["a"] / JANELA):int(p["b"] / JANELA) + 1]
        if len(trecho) and len(re.sub(r"\W", "", p["txt"])) >= 3:  # "é", "o", "de" não contam
            picos.append((float(trecho.max()), i))
    if not picos:
        return []
    normal = np.median([v for v, _ in picos])
    achados = []
    for v, i in sorted(picos, reverse=True):
        a = legenda[i]["a"]
        if v < FORTE * normal or any(x <= a <= y for x, y in ocupado):
            continue
        if all(abs(a - b) >= ENTRE_FORTES for b, _, _ in achados):
            frase = " ".join(q["txt"].strip() for q in legenda[max(0, i - 4):i + 3])
            achados.append((a, f"“{legenda[i]['txt'].strip()}” {v / normal:.1f}x mais forte", frase))
    return sorted(achados)


EDITOR = PASTA_APP / "4) Não mexer"
EXPR_FPS = 5        # o rosto é medido 5 vezes por segundo
EXPR_FORTE = 3.0    # quanto a expressão foge do normal daquela pessoa no corte (em "desvios")
# o que conta como expressão (do FaceLandmarker do editor): sobrancelha levantada, olho arregalado, sorriso, cara fechada
EXPRESSOES = {"sobrancelha levantada": ("browInnerUp", "browOuterUpLeft", "browOuterUpRight"),
              "olho arregalado": ("eyeWideLeft", "eyeWideRight"),
              "sorriso": ("mouthSmileLeft", "mouthSmileRight"),
              "cara fechada": ("browDownLeft", "browDownRight")}


def expressoes(video, trechos, ocupado):
    """Momentos em que o rosto foge do normal (espanto, sobrancelha, sorriso, indignação), fora das mídias.
    Usa os mesmos modelos do editor (YuNet acha o rosto, FaceLandmarker mede a expressão)."""
    import cv2
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision
    aw, ah = 1280, 720
    yunet = cv2.FaceDetectorYN.create(str(EDITOR / "modelos" / "face_detection_yunet.onnx"), "", (aw, ah), 0.7)
    rosto = vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=str(EDITOR / "modelos" / "face_landmarker.task"),
                                 delegate=BaseOptions.Delegate.CPU),
        running_mode=vision.RunningMode.IMAGE, num_faces=1, output_face_blendshapes=True))
    tempos, medidas, acc = [], [], 0.0
    for a, b in trechos:
        a, b = float(a), float(b)
        bruto = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{a:.3f}", "-t", f"{b - a:.3f}", "-i", str(video),
                                "-vf", f"fps={EXPR_FPS},scale={aw}:{ah}", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"],
                               capture_output=True, env=AMBIENTE).stdout
        quadros = np.frombuffer(bruto, np.uint8)[:len(bruto) // (aw * ah * 3) * aw * ah * 3].reshape(-1, ah, aw, 3)
        for i, fr in enumerate(quadros):
            _, faces = yunet.detect(fr)
            if faces is None or not len(faces):
                continue
            x, y, w, h = max(faces, key=lambda f: f[2] * f[3])[:4]
            if h < 60:
                continue
            lado = int(max(w, h) * 2)
            x0, y0 = int(max(x + w / 2 - lado / 2, 0)), int(max(y + h / 2 - lado / 2, 0))
            rec = fr[y0:y0 + lado, x0:x0 + lado]
            if not rec.size:
                continue
            res = rosto.detect(mp.Image(image_format=mp.ImageFormat.SRGB,
                                        data=cv2.cvtColor(cv2.resize(rec, (256, 256)), cv2.COLOR_BGR2RGB)))
            if res.face_blendshapes:
                bs = {c.category_name: c.score for c in res.face_blendshapes[0]}
                tempos.append(acc + i / EXPR_FPS)
                medidas.append([max(bs.get(n, 0) for n in nomes) for nomes in EXPRESSOES.values()])
        acc += b - a
    rosto.close()
    if len(medidas) < 10:
        return []
    m = np.array(medidas)
    centro = np.median(m, axis=0)
    espalho = np.maximum(np.median(np.abs(m - centro), axis=0) * 1.48, 0.03)
    nota = (m - centro) / espalho
    achados = []
    for j in np.argsort(-nota.max(axis=1)):
        t, qual = tempos[j], int(np.argmax(nota[j]))
        vizinhos = [k for k in (j - 1, j + 1) if 0 <= k < len(tempos) and abs(tempos[k] - t) < 0.3]
        if nota[j].max() < EXPR_FORTE or not any(nota[k].max() >= EXPR_FORTE * 0.7 for k in vizinhos):
            continue  # só um quadro estranho (piscada, rosto de lado): não conta
        if any(x <= t <= y for x, y in ocupado) or any(abs(t - u) < ENTRE_FORTES for u, _ in achados):
            continue
        achados.append((t, f"{list(EXPRESSOES)[qual]} ({nota[j].max():.1f})"))
    return sorted(achados)


def _fonte(tam):
    try:
        f = ImageFont.truetype(str(FONTE), tam)
        f.set_variation_by_name("Bold")
        return f
    except Exception:
        return ImageFont.load_default()


def prancha(video, trechos, linhas, saida):
    """3 fotos de cada candidato, tiradas do vídeo longo. linhas = [(titulo, [tempos do corte])]."""
    tw, th = 320, 180
    folha = Image.new("RGB", (tw * 3, (th + 30) * max(1, len(linhas))), "white")
    d = ImageDraw.Draw(folha)
    for k, (titulo, tempos) in enumerate(linhas):
        y = k * (th + 30)
        d.text((6, y + 4), titulo[:95], fill="black", font=_fonte(18))
        for j, s in enumerate(tempos):
            longo = episodios.para_o_longo(trechos, max(0.0, s))
            q = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{longo:.2f}", "-i", str(video), "-frames:v", "1",
                                "-vf", f"scale={tw}:{th}", "-f", "image2pipe", "-vcodec", "png", "-"],
                               capture_output=True, env=AMBIENTE).stdout
            if q:
                folha.paste(Image.open(BytesIO(q)).convert("RGB"), (j * tw, y + 30))
    folha.save(saida, quality=85)


def main(nome_ep, cid):
    ep = Episodio(nome_ep)
    corte = ep.corte(int(cid))
    legenda_toda = ep.legenda(corte) or []
    legenda = [p for p in legenda_toda if p["txt"].strip()]
    trechos = corte.get("trechos", [])
    vel = float(corte.get("velocidade", 1.0))
    rms = audio_do_corte(ep.video(), trechos)
    dur = sum(float(b) - float(a) for a, b in trechos)

    ris = risadas(legenda, rms, dur)
    # com mídia na tela o efeito não aparece: não sugerir palavra forte ali
    midias = [legenda_toda[m["idx"]]["a"] for m in corte.get("imagens", [])
              if m.get("idx") is not None and m["idx"] < len(legenda_toda)]
    ocupado = [(t - 0.3, t + DUR_MIDIA) for t in midias] + [(a - 1, b + 1) for a, b, _ in ris]
    frt = fortes(legenda, rms, ocupado)
    exp = expressoes(ep.video(), trechos, ocupado + [(a - 1.5, a + 1.5) for a, _, _ in frt])

    def fala(t):
        return " ".join(q["txt"].strip() for q in legenda if t - 1.5 <= q["a"] <= t + 1.0)

    linhas = [(f"RISADA? {a / vel:.1f} a {b / vel:.1f} s · {porque}", (a + 0.1, (a + b) / 2, b - 0.1))
              for a, b, porque in ris]
    linhas += [(f"FORTE? {a / vel:.1f} s · {porque} · {frase}", (a - 0.3, a + 0.2, a + 0.7)) for a, porque, frase in frt]
    linhas += [(f"EXPRESSÃO? {t / vel:.1f} s · {qual} · {fala(t)}", (t - 0.4, t, t + 0.4)) for t, qual in exp]
    if not linhas:
        print("Nenhum momento achado neste corte.")
        return
    pasta = ep.pasta / ".busca" / "momentos"
    pasta.mkdir(parents=True, exist_ok=True)
    saida = pasta / f"{cid}.jpg"
    prancha(ep.video(), trechos, linhas, saida)
    print("RISADAS prováveis (conferir na prancha se tem gente rindo):")
    for a, b, porque in ris:
        print(f"  [{a / vel:.2f}, {b / vel:.2f}]  ({porque})")
    print("PALAVRAS FORTES (escolher as que pesam na frase / cara de espanto; janela sugerida para \"pulos\"):")
    for a, porque, frase in frt:
        print(f"  [{(a + PULO[0]) / vel:.2f}, {(a + PULO[1]) / vel:.2f}]  {porque} · ...{frase}...")
    print("EXPRESSÕES DO ROSTO (conferir na prancha se a cara mostra mesmo; janela sugerida para \"pulos\"):")
    for t, qual in exp:
        print(f"  [{(t - 0.35) / vel:.2f}, {(t + 0.49) / vel:.2f}]  {qual} · ...{fala(t)}...")
    print(f"PRANCHA: {saida}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(*sys.argv[1:])
