"""
Editor automatico de cortes - Conteudo Automotivo

Uso:
  python editar.py <plano.json>            # renderiza todos os cortes do plano
  python editar.py <plano.json> 3 5        # renderiza so os cortes 3 e 5

O plano.json (eu, o Claude, monto ele a partir da transcricao) tem o formato:
{
  "video": "/caminho/Video longo.mp4",
  "saida": "/caminho/pasta de saida",
  "cortes": [
    {"id": 1, "titulo": "...", "trechos": [[123.4, 150.0], [162.3, 201.9]],
     "imagens": [{"t": 2.5, "dur": 2.0, "busca": "marcador de combustivel na reserva"}]}
  ]
}
"trechos" sao os pedacos do video longo (em segundos) que entram no corte, em ordem; assim da
para tirar partes do meio. Os tempos das imagens ("t") sao relativos ao corte ja montado.
As imagens ficam em <saida>/<id> - <titulo>/imagens/ e sao usadas na ordem em que foram
salvas. Se faltar imagem, o trecho fica sem imagem.
"""
import json
import os
import re
import subprocess
import sys
import tempfile

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

AQUI = os.path.dirname(os.path.abspath(__file__))
MODELO_WHISPER = os.path.join(AQUI, "modelos", "ggml-large-v3-turbo.bin")
MODELO_ROSTO = os.path.join(AQUI, "modelos", "face_landmarker.task")
MODELO_YUNET = os.path.join(AQUI, "modelos", "face_detection_yunet.onnx")
FONTE = os.path.join(AQUI, "fontes", "Montserrat.ttf")

# ---- Layout (medido nos cortes originais) ----
W, H = 1080, 1920                 # tela final
FAIXA_Y, FAIXA_H = 352, 1216      # faixa do video no meio, tarjas pretas em cima/baixo
LEGENDA_Y = 1320                  # centro vertical da legenda (usuario pediu um pouco mais para cima)
TAM_FONTE = 58                    # usuario pediu um pouco menor (era 64)
AMARELO = (255, 230, 0)
MAX_PALAVRAS, MAX_CHARS = 3, 18

# ---- Rastreio ----
ZOOM_ROSTO = 2.7          # (08/10/2026 de novo: ainda suave, mais perto)
# antes: altura do recorte = altura do rosto * ZOOM_ROSTO
ALTURA_OLHOS = 0.42       # centro do rosto fica a 42% do topo (espaco acima da cabeca)
SUAVIZACAO = 1.8          # 09/10/2026: VOLTOU para 1.8.
# sigma (em frames) do movimento da camera (menor = acompanha mais rapido)

# ---- Imagens ----
TRANSICAO = 0.35          # duracao (s) da transicao shake slide
IMG_MIN, IMG_MAX = 2.5, 3.5   # tempo de cada imagem na tela (termina no fim da frase)
PNG_ZOOM = 1.30          # PNG sem fundo: zoom 100% -> 130%
IMG_ZOOM = 1.30           # zoom da imagem: 100% -> 130% durante o tempo dela (igual aos keyframes do CapCut)
# sons que entram junto com cada imagem, em sequencia (os mesmos do CapCut do usuario)
SONS = [os.path.join(AQUI, "sons", "1 - clique.mp3"), os.path.join(AQUI, "sons", "2 - woosh.mp3")]
VOLUME_SOM = 1.0          # no CapCut ele usa volume 100%
TROCA_MIN_FRAMES = 20     # tempo minimo antes de trocar de pessoa numa cena com 2+ pessoas

# ---- Textos grandes ----
# No plano: "textos": [{"idx": N, "texto": "R$ 250 MIL", "linha2": "opcional, menor", "dur": 2.2}]
# 15/10/2026: NAO na cor da legenda e NAO la em cima ("fica estranho"). Agora e uma
# etiqueta branca com letra preta (2a linha numa faixa preta), um pouco inclinada, logo acima da legenda.
TEXTO_TAM = 78            # letra da linha principal (a legenda tem 58)
TEXTO_Y = 1110            # centro do texto: acima da legenda (1320), embaixo do rosto
TEXTO_DUR = 2.2           # segundos na tela (ou "dur" no plano)
# 15/10/2026 (3a correcao dele): frase junto com a foto e bom, mas nunca EM CIMA da foto e nunca la no alto:
# a foto fica um pouco menor, com o topo aqui (y da tela), e a frase vai logo acima dela, como um titulo.
TEXTO_TOPO_IMG = 640

# ---- Camera "pulando": a camera pula entre
# enquadramentos. No video dele o giro era enorme (quase de cabeca para baixo) e cortava a cabeca: aqui o rosto fica
# sempre inteiro (gira e aproxima em volta dele) e o giro e pequeno. Ele gostou e pediu MAIS VEZES: na risada e
# tambem numa palavra forte ou numa expressao do rosto ("prende a pessoa no video").
# No plano: "risadas": [[inicio_s, fim_s], ...] e "pulos": [[inicio_s, fim_s], ...] no tempo FINAL do corte
# (o Claude acha com o achar_momentos.py do app). Os dois fazem o mesmo efeito.
RISADA_PASSO = 0.42       # cada enquadramento fica ~0,4 s, corte seco
# (zoom, giro em graus, deslocamento x em fracao da largura) de cada "pulo"
RISADA_POSES = [(1.30, -5.0, -0.035), (1.60, 4.0, 0.03), (1.22, 6.0, 0.045), (1.75, -3.0, -0.02),
                (1.40, -7.0, 0.0), (1.55, 5.0, 0.025)]


def sh(cmd, **kw):
    return subprocess.run(cmd, check=True, **kw)


def info_video(path):
    out = subprocess.check_output([
        "ffprobe", "-v", "error", "-select_streams", "v:0",
        "-show_entries", "stream=width,height,r_frame_rate", "-of", "json", path])
    s = json.loads(out)["streams"][0]
    n, d = s["r_frame_rate"].split("/")
    return s["width"], s["height"], float(n) / float(d), s["r_frame_rate"]


def ler_frames(path, inicio, dur, w, h):
    """Decodifica o trecho com ffmpeg e entrega frames BGR um a um."""
    p = subprocess.Popen([
        "ffmpeg", "-v", "error", "-ss", f"{inicio:.3f}", "-i", path, "-t", f"{dur:.3f}",
        "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{w}x{h}", "-"],
        stdout=subprocess.PIPE, bufsize=10**8)
    tam = w * h * 3
    while True:
        buf = p.stdout.read(tam)
        if len(buf) < tam:
            break
        yield np.frombuffer(buf, np.uint8).reshape(h, w, 3)
    p.wait()


# ======================================================================
# 1) Legendas: transcricao palavra por palavra do trecho
# ======================================================================
def transcrever_palavras(video, trechos, pasta_tmp):
    wav = os.path.join(pasta_tmp, "trecho.wav")
    partes, filtros = [], []
    for k, (a, b) in enumerate(trechos):
        partes += ["-ss", f"{a:.3f}", "-t", f"{b - a:.3f}", "-i", video]
        filtros.append(f"[{k}:a]")
    fc = "".join(filtros) + f"concat=n={len(trechos)}:v=0:a=1[a]"
    sh(["ffmpeg", "-v", "error", "-y", *partes, "-filter_complex", fc, "-map", "[a]",
        "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", wav])
    base = os.path.join(pasta_tmp, "trecho")
    sh(["whisper-cli", "-m", MODELO_WHISPER, "-f", wav, "-l", "pt", "-ml", "1", "-sow",
        "-dtw", "large.v3.turbo", "-oj", "-of", base, "-np"],
       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    with open(base + ".json", encoding="utf-8", errors="replace") as f:
        dados = json.load(f)
    palavras = []
    for seg in dados["transcription"]:
        txt = seg["text"].strip()
        if not txt:
            continue
        a = seg["offsets"]["from"] / 1000.0
        b = seg["offsets"]["to"] / 1000.0
        palavras.append({"txt": txt, "a": a, "b": max(b, a + 0.08)})
    return palavras


def juntar_porcento(palavras):
    """'100 por cento' / '100 porcento' falado vira '100%' na legenda."""
    out = []
    i = 0
    while i < len(palavras):
        p = dict(palavras[i])
        num = re.fullmatch(r"\d+([.,]\d+)?", p["txt"].strip())
        prox = [re.sub(r"[^\w]", "", x["txt"]).lower() for x in palavras[i + 1:i + 3]]
        if num and prox[:2] == ["por", "cento"]:
            p["txt"] += "%"
            p["b"] = palavras[i + 2]["b"]
            i += 3
        elif num and prox[:1] == ["porcento"]:
            p["txt"] += "%"
            p["b"] = palavras[i + 1]["b"]
            i += 2
        else:
            i += 1
        out.append(p)
    return out


def agrupar_legendas(palavras):
    grupos, atual = [], []
    for i, p in enumerate(juntar_porcento(palavras)):
        # mantem letras, numeros e simbolos que aparecem na fala (%, R$, km/h...)
        limpa = re.sub(r"[^\w\-/.%$ ]", "", p["txt"]).strip(". ").upper()
        if not limpa:
            continue
        pausa = atual and p["a"] - atual[-1]["b"] > 0.45
        chars = sum(len(x["txt"]) + 1 for x in atual) + len(limpa)
        if atual and (len(atual) >= MAX_PALAVRAS or chars > MAX_CHARS or pausa):
            grupos.append(atual)
            atual = []
        atual.append({"txt": limpa, "a": p["a"], "b": p["b"]})
        if re.search(r"[.?!,]$", p["txt"]):
            grupos.append(atual)
            atual = []
    if atual:
        grupos.append(atual)
    # cada grupo fica na tela ate o proximo comecar (se o intervalo for curto)
    for i, g in enumerate(grupos):
        fim = g[-1]["b"]
        if i + 1 < len(grupos) and grupos[i + 1][0]["a"] - fim < 0.6:
            fim = grupos[i + 1][0]["a"]
        g_fim = fim
        for p in g:
            p["grupo_fim"] = g_fim
    return grupos


class Legendas:
    def __init__(self, grupos):
        self.grupos = grupos
        self.fonte = ImageFont.truetype(FONTE, TAM_FONTE)
        try:
            self.fonte.set_variation_by_name("Black")
        except Exception:
            pass
        self.cache = {}

    def _render(self, gi, ativa):
        palavras = [p["txt"] for p in self.grupos[gi]]
        esp = self.fonte.getlength(" ")
        larg = [self.fonte.getlength(p) for p in palavras]
        total = sum(larg) + esp * (len(palavras) - 1)
        borda = 7
        img = Image.new("RGBA", (int(total) + borda * 4, TAM_FONTE * 2), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        x = borda * 2
        for i, p in enumerate(palavras):
            cor = AMARELO if i == ativa else (255, 255, 255)
            d.text((x, TAM_FONTE // 2), p, font=self.fonte, fill=cor,
                   stroke_width=borda, stroke_fill=(0, 0, 0))
            x += larg[i] + esp
        return np.array(img)

    def desenhar(self, frame, t):
        for gi, g in enumerate(self.grupos):
            if g[0]["a"] <= t < g[0]["grupo_fim"]:
                ativa = 0
                for i, p in enumerate(g):
                    if t >= p["a"]:
                        ativa = i
                chave = (gi, ativa)
                if chave not in self.cache:
                    self.cache[chave] = self._render(gi, ativa)
                colar_rgba(frame, self.cache[chave], (W - self.cache[chave].shape[1]) // 2,
                           LEGENDA_Y - self.cache[chave].shape[0] // 2)
                return


class Textos:
    """Textos grandes por cima do video (15/10/2026): entram com um "pulo" (cresce e volta) e somem
    devagar no fim. 2a versao: etiqueta branca com letra preta, 2a linha numa faixa preta com
    letra branca, cantos redondos, 2,5 graus inclinada e com sombra (diferente da legenda amarela)."""

    def __init__(self, itens):
        self.itens = itens
        self.cache = {}

    def _fonte(self, tam, peso="Black"):
        fonte = ImageFont.truetype(FONTE, int(tam))
        try:
            fonte.set_variation_by_name(peso)
        except Exception:
            pass
        return fonte

    def _etiqueta(self, txt, tam, peso, fundo, cor, pad, raio):
        f = self._fonte(tam, peso)
        while f.getlength(txt) + pad[0] * 2 > W * 0.9 and tam > 30:  # texto comprido: diminui ate caber
            tam *= 0.92
            f = self._fonte(tam, peso)
        asc, desc = f.getmetrics()
        im = Image.new("RGBA", (int(f.getlength(txt)) + pad[0] * 2, asc + desc + pad[1] * 2), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        d.rounded_rectangle([0, 0, im.width - 1, im.height - 1], raio, fill=fundo)
        d.text((pad[0], pad[1] - 2), txt, font=f, fill=cor)
        return im

    def _render(self, k):
        item = self.itens[k]
        a = self._etiqueta(item["texto"].upper(), TEXTO_TAM, "Black", (255, 255, 255, 255), (17, 17, 17), (34, 16), 18)
        b = self._etiqueta(item["linha2"].upper(), TEXTO_TAM * 0.56, "ExtraBold", (17, 17, 17, 255), (255, 255, 255),
                           (24, 10), 12) if item.get("linha2") else None
        larg = max(a.width, b.width if b else 0)
        img = Image.new("RGBA", (larg, a.height + (b.height - 8 if b else 0)), (0, 0, 0, 0))
        img.alpha_composite(a, ((larg - a.width) // 2, 0))
        if b:
            img.alpha_composite(b, ((larg - b.width) // 2, a.height - 8))
        img = img.rotate(2.5, resample=Image.BICUBIC, expand=True)
        # sombra suave embaixo, para descolar do video
        com_sombra = Image.new("RGBA", (img.width + 40, img.height + 40), (0, 0, 0, 0))
        sombra = Image.new("RGBA", img.size, (0, 0, 0, 0))
        sombra.putalpha(img.split()[3].point(lambda x: x * 120 // 255))
        com_sombra.paste(sombra, (28, 28), sombra)
        com_sombra = com_sombra.filter(ImageFilter.GaussianBlur(10))
        com_sombra.alpha_composite(img, (20, 20))
        return np.array(com_sombra)

    def desenhar(self, frame, t):
        for k, item in enumerate(self.itens):
            p = t - item["t"]
            if not 0 <= p < item["dur"]:
                continue
            if k not in self.cache:
                self.cache[k] = self._render(k)
            rgba = self.cache[k]
            # "pulo": 55% -> 112% em 0,12 s, volta para 100% em 0,1 s; some nos ultimos 0,2 s
            esc = 0.55 + 0.57 * p / 0.12 if p < 0.12 else (1.12 - 0.12 * (p - 0.12) / 0.1 if p < 0.22 else 1.0)
            alfa = min(1.0, (item["dur"] - p) / 0.2)
            if abs(esc - 1.0) > 1e-3:
                rgba = cv2.resize(rgba, (max(1, int(rgba.shape[1] * esc)), max(1, int(rgba.shape[0] * esc))),
                                  interpolation=cv2.INTER_LINEAR)
            if alfa < 1.0:
                rgba = rgba.copy()
                rgba[..., 3] = (rgba[..., 3] * alfa).astype(np.uint8)
            if item.get("acima"):  # em cima da foto: a base da frase acompanha o topo da foto (que cresce no zoom)
                y = int(topo_sobre(item["acima"], t)) - 4 - self.cache[k].shape[0] // 2
            else:
                y = TEXTO_Y
            colar_rgba(frame, rgba, (W - rgba.shape[1]) // 2, y - rgba.shape[0] // 2)


def encaixar_textos(itens, imagens):
    """Onde cada frase aparece:
    - junto com uma FOTO (entra na mesma palavra): "isso e bom", mas nunca em cima dela e nunca la no alto. A foto
      fica um pouco menor e mais baixa (topo em TEXTO_TOPO_IMG) e a frase vai logo acima dela, como um titulo, e sai
      junto com a foto;
    - junto com VIDEO ou PNG sem fundo (ocupam a tela): a frase entra logo depois (ate 1,5 s) ou fica fora;
    - sem midia: logo acima da legenda (TEXTO_Y). Se uma midia entra no meio dela, ela sai antes."""
    out = []
    for x in itens:
        t, fim = x["t"], x["t"] + x["dur"]
        foto = next((m for m in imagens if m["tipo"] in ("sobre", "img") and "orig" in m
                     and m["t"] - 0.25 <= t < m["t"] + m["dur"] - 1.0), None)
        if foto is not None:
            if not foto.get("com_texto"):
                foto["com_texto"] = True
                foto["tipo"] = "sobre"
                foto["img"] = montar_sobre(foto["orig"], max_w=W * 0.94,
                                           max_h=2 * (FAIXA_Y + FAIXA_H / 2 - TEXTO_TOPO_IMG))
            t = max(t, foto["t"])
            out.append(dict(x, t=t, dur=foto["t"] + foto["dur"] - 0.05 - t, acima=foto))
            continue
        for m in sorted(imagens, key=lambda m: m["t"]):
            a, b = m["t"], m["t"] + m["dur"]
            if a - 0.05 <= t < b + 0.1:   # comeca durante um video/PNG: espera ele sair
                t, fim = b + 0.15, max(fim, b + 0.15 + 1.2)
            elif t < a < fim:             # uma midia entra no meio da frase: a frase sai antes
                fim = a - 0.1
        if t - x["t"] > 1.5 or fim - t < 1.2:
            print(f"  frase “{x['texto']}” ficou fora: cai em cima de um video")
            continue
        out.append(dict(x, t=t, dur=min(fim - t, x["dur"])))
    return out


def efeito_risada(faixa, t, janelas):
    """Camera pulando entre enquadramentos na risada ou num momento forte (15/10/2026). O giro e o zoom sao em
    volta do rosto (que o rastreio ja deixa no meio, a ALTURA_OLHOS do topo), entao a cabeca nunca sai da tela.
    Cada pulo entra 8% mais perto e assenta em 0,12 s (um "soco" leve). Cada janela comeca numa pose diferente,
    para o efeito nao ficar repetido quando aparece varias vezes no corte."""
    for n, (a, b) in enumerate(sorted(janelas)):
        if a <= t < b:
            p = t - a
            k = int(p / RISADA_PASSO)
            zoom, giro, dx = RISADA_POSES[(k + 2 * n) % len(RISADA_POSES)]
            q = p - k * RISADA_PASSO
            zoom *= 1 + 0.08 * max(0.0, 1 - q / 0.12)
            h, w = faixa.shape[:2]
            m = cv2.getRotationMatrix2D((w / 2, h * ALTURA_OLHOS), giro, zoom)
            m[0, 2] += dx * w
            return cv2.warpAffine(faixa, m, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT101)
    return faixa


def colar_rgba(fundo, rgba, x, y):
    h, w = rgba.shape[:2]
    x0, y0 = max(x, 0), max(y, 0)
    x1, y1 = min(x + w, fundo.shape[1]), min(y + h, fundo.shape[0])
    if x1 <= x0 or y1 <= y0:
        return
    src = rgba[y0 - y:y1 - y, x0 - x:x1 - x]
    a = src[..., 3:4].astype(np.float32) / 255.0
    rgb = src[..., :3][..., ::-1].astype(np.float32)  # RGB -> BGR
    reg = fundo[y0:y1, x0:x1].astype(np.float32)
    fundo[y0:y1, x0:x1] = (rgb * a + reg * (1 - a)).astype(np.uint8)


# ======================================================================
# 2) Rastreio de camera: acha quem fala e segue a cabeca
# ======================================================================
def analisar_rostos(video, inicio, dur, sw, sh_, fps):
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision

    # YuNet acha os rostos (inclusive pequenos, em plano geral); o FaceLandmarker roda
    # em cima de cada rosto recortado so para medir a boca (quem esta falando).
    aw, ah = 1280, 720
    esc = sh_ / ah
    yunet = cv2.FaceDetectorYN.create(MODELO_YUNET, "", (aw, ah), 0.7)
    opts = vision.FaceLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=MODELO_ROSTO, delegate=BaseOptions.Delegate.CPU),
        running_mode=vision.RunningMode.IMAGE, num_faces=1,
        min_face_detection_confidence=0.3, output_face_blendshapes=True)
    boca = vision.FaceLandmarker.create_from_options(opts)

    def recorte_cinza(cinza, cx, cy, larg, alt):
        x0, y0 = int(cx - larg / 2), int(cy - alt / 2)
        x1, y1 = int(cx + larg / 2), int(cy + alt / 2)
        if x0 < 0 or y0 < 0 or x1 > aw or y1 > ah or x1 - x0 < 4 or y1 - y0 < 4:
            return None
        p = cv2.resize(cinza[y0:y1, x0:x1], (24, 16)).astype(np.float32)
        return p - p.mean()

    rostos, cortes, prev = [], [0], None
    for i, fr in enumerate(ler_frames(video, inicio, dur, aw, ah)):
        cinza = cv2.cvtColor(fr, cv2.COLOR_BGR2GRAY)
        pequeno = cv2.resize(cinza, (64, 36)).astype(np.float32)
        if prev is not None and np.mean(np.abs(pequeno - prev)) > 18:
            cortes.append(i)
        prev = pequeno
        _, faces = yunet.detect(fr)
        lst = []
        for f in (faces if faces is not None else []):
            x, y, w, h = f[:4]
            fh = h * esc
            if fh < 60:  # pequeno demais (bonecos na estante etc.)
                continue
            cx, cy = x + w / 2, y + h / 2
            lado = int(max(w, h) * 2)
            x0, y0 = int(max(cx - lado / 2, 0)), int(max(cy - lado / 2, 0))
            rec = fr[y0:y0 + lado, x0:x0 + lado]
            jaw = np.nan
            if rec.size:
                rec = cv2.resize(rec, (256, 256))
                res = boca.detect(mp.Image(image_format=mp.ImageFormat.SRGB,
                                           data=cv2.cvtColor(rec, cv2.COLOR_BGR2RGB)))
                if res.face_blendshapes:
                    for b in res.face_blendshapes[0]:
                        if b.category_name == "jawOpen":
                            jaw = b.score
            # recortes da boca e dos olhos: movimento da boca (descontando o movimento
            # da cabeca, medido nos olhos) indica quem esta falando
            (ox1, oy1, ox2, oy2, _, _, bx1, by1, bx2, by2) = f[4:14]
            lb = max(abs(bx2 - bx1), w * 0.3)
            p_boca = recorte_cinza(cinza, (bx1 + bx2) / 2, (by1 + by2) / 2 + lb * 0.15, lb * 1.5, lb * 0.9)
            p_olhos = recorte_cinza(cinza, (ox1 + ox2) / 2, (oy1 + oy2) / 2, lb * 1.5, lb * 0.9)
            # aparência (cor do rosto, cabelo, boné, faixa): para saber QUEM é quem na cena
            hx0, hx1 = int(max(x - 0.3 * w, 0)), int(min(x + 1.3 * w, aw))
            hy0, hy1 = int(max(y - 0.6 * h, 0)), int(min(y + 1.1 * h, ah))
            hist = None
            if hx1 - hx0 > 4 and hy1 - hy0 > 4:
                hsv = cv2.cvtColor(fr[hy0:hy1, hx0:hx1], cv2.COLOR_BGR2HSV)
                hist = cv2.calcHist([hsv], [0, 1], None, [12, 4], [0, 180, 0, 256]).flatten()
                hist /= hist.sum() + 1e-6
            lst.append({"cx": cx * esc, "cy": cy * esc, "fh": fh, "jaw": jaw,
                        "boca": p_boca, "olhos": p_olhos, "hist": hist})
        rostos.append(lst)
    boca.close()
    cortes.append(len(rostos))
    return rostos, cortes


def envelope_audio(video, inicio, dur, n, fps):
    """Volume (log) do audio por frame, para cruzar com o movimento da boca."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{inicio:.3f}", "-i", video,
                          "-t", f"{dur:.3f}", "-vn", "-ac", "1", "-ar", "16000", "-f", "s16le", "-"],
                         capture_output=True).stdout
    a = np.frombuffer(raw, np.int16).astype(np.float32)
    spf = 16000 / fps
    env = np.array([np.sqrt(np.mean(a[int(i * spf):int((i + 1) * spf)] ** 2) + 1)
                    if int(i * spf) < len(a) else 1.0 for i in range(n)])
    return np.log(env)


def _suave(x, k):
    k = max(1, min(k, len(x)))
    return np.convolve(x, np.ones(k) / k, mode="same")


def _corr_local(x, y, janela):
    """Correlacao entre x e y numa janela deslizante."""
    k = max(3, min(janela, len(x)))
    mx, my = _suave(x, k), _suave(y, k)
    cov = _suave(x * y, k) - mx * my
    vx = _suave(x * x, k) - mx * mx
    vy = _suave(y * y, k) - my * my
    return cov / np.sqrt(np.maximum(vx * vy, 1e-9))


def pessoas_da_cena(rostos, a, b):
    """Agrupa os rostos dos quadros a..b em pessoas (pela posição) e tira bonecos, logos e TV."""
    # agrupa rostos da cena em "pessoas" pela posicao (o mais proximo)
    pessoas = []
    for i in range(a, b):
        for r in rostos[i]:
            melhor, dist = None, r["fh"] * 0.8
            for p in pessoas:
                d = np.hypot(p["x"] - r["cx"], p["y"] - r["cy"])
                if d < dist and i not in p["frames"]:
                    melhor, dist = p, d
            if melhor is None:
                melhor = {"x": r["cx"], "y": r["cy"], "frames": {}}
                pessoas.append(melhor)
            melhor["x"] = 0.8 * melhor["x"] + 0.2 * r["cx"]
            melhor["y"] = 0.8 * melhor["y"] + 0.2 * r["cy"]
            melhor["frames"][i] = r
    pessoas = [p for p in pessoas if len(p["frames"]) > (b - a) * 0.25]
    # descarta "rostos" parados: desenhos do logo, posters, bonecos
    vivas = []
    for p in pessoas:
        fr_ = list(p["frames"].values())
        fh_p = np.median([r["fh"] for r in fr_])
        mov = np.std([r["cx"] for r in fr_]) + np.std([r["cy"] for r in fr_])
        if len(fr_) < 8 or mov > 0.025 * fh_p:  # pessoa parada ~0.035+, boneco/logo <= 0.017
            vivas.append(p)
    if vivas:
        pessoas = vivas
    # rosto DESENHADO (logo do podcast na TV do estudio): o detector acha o rosto, mas o
    # medidor de boca quase nunca consegue ler. Ele reclamou da camera indo para a TV (08/10/2026).
    if len(pessoas) > 1:
        leitura = [np.mean([not np.isnan(r["jaw"]) for r in p["frames"].values()]) for p in pessoas]
        humanos = [p for p, l in zip(pessoas, leitura) if l >= 0.35]
        if humanos and len(humanos) < len(pessoas):
            pessoas = humanos
    # boneco da estante atras de quem esta em close: rosto bem menor que o maior da cena
    # (o Boris mexendo os bracos na frente do boneco fazia ele parecer "vivo")
    if len(pessoas) > 1:
        tam = [np.median([r["fh"] for r in p["frames"].values()]) for p in pessoas]
        # 08/10/2026: 0.45 -> 0.6: no close do Bola um rosto pequeno no fundo virava "segunda pessoa"
        # e a camera ia nele, cortando o Bola
        pessoas = [p for p, t_ in zip(pessoas, tam) if t_ >= 0.6 * max(tam)]
    return pessoas


def aparencia(p):
    hs = [r["hist"] for r in p["frames"].values() if r.get("hist") is not None]
    return np.mean(hs, axis=0) if hs else None


def referencias_de_voz(rostos, cortes, voz):
    """Como cada voz "parece": nas cenas com UMA pessoa só e uma voz dominante, guarda a aparência
    dela. Pega a aparência mais comum de cada voz (cena de quem só está ouvindo fica de fora)."""
    cand = {}
    for s in range(len(cortes) - 1):
        a, b = cortes[s], cortes[s + 1]
        if b - a < 30:
            continue
        ps = pessoas_da_cena(rostos, a, b)
        if len(ps) != 1:
            continue
        rot = [voz[i] for i in range(a, b) if i < len(voz) and voz[i]]
        if not rot:
            continue
        dono = max(set(rot), key=rot.count)
        ap = aparencia(ps[0])
        if ap is not None and rot.count(dono) >= 0.5 * (b - a):
            jaws = [r["jaw"] for r in ps[0]["frames"].values() if not np.isnan(r["jaw"])]
            boca = float(np.std(jaws)) if len(jaws) >= 10 else 0.0   # quem fala mexe a boca; quem ouve, não
            cand.setdefault(dono, []).append((ap, boca, b - a))
    refs = {}
    for dono, lst in cand.items():
        # a cena em que a boca mais mexe (é quem está falando, não quem só ouve com a mão na boca)
        melhor = max(lst, key=lambda x: (x[1], x[2]))
        if melhor[1] >= 0.04:
            refs[dono] = melhor[0]
        print(f"  aparência {dono}: {len(lst)} cenas, boca {[round(x[1], 3) for x in lst]}")
    return refs


def planejar_camera(rostos, cortes, sw, sh_, env=None, forcar=(), voz=None):
    """forcar: [(frame_ini, frame_fim, "esq"|"dir")] - trechos em que o Claude indicou na mao
    para qual pessoa a camera vai (casos em que o automatico erra, ex.: mao na boca)."""
    n = len(rostos)
    alvo = np.zeros((n, 3))  # cx, cy, altura do recorte
    refs = referencias_de_voz(rostos, cortes, voz) if voz is not None else {}
    if refs:
        print(f"  aparência aprendida de: {', '.join(sorted(refs))}")
    for s in range(len(cortes) - 1):
        a, b = cortes[s], cortes[s + 1]
        pessoas = pessoas_da_cena(rostos, a, b)
        if not pessoas:
            alt = sh_
            for i in range(a, b):
                alvo[i] = (sw / 2, sh_ / 2, alt)
            continue

        # atividade da boca (quem esta falando)
        ativ = np.zeros((len(pessoas), b - a))
        for k, p in enumerate(pessoas):
            d = np.zeros(b - a)
            ant = None
            for j, i in enumerate(range(a, b)):
                r = p["frames"].get(i)
                if r is not None and ant is not None:
                    v = 0.0
                    if r["boca"] is not None and ant["boca"] is not None:
                        v = np.mean(np.abs(r["boca"] - ant["boca"]))
                        if r["olhos"] is not None and ant["olhos"] is not None:
                            v -= 0.7 * np.mean(np.abs(r["olhos"] - ant["olhos"]))
                    if not np.isnan(r["jaw"]) and not np.isnan(ant["jaw"]):
                        v += 40 * abs(r["jaw"] - ant["jaw"])
                    d[j] = max(v, 0.0)
                ant = r
            bruto = _suave(d, 21)
            # movimento relativo ao normal da propria pessoa (quem mexe muito a mao/cabeca
            # nao ganha so por isso)
            ref = np.median(bruto[bruto > 0]) if np.any(bruto > 0) else 1.0
            norm = np.clip(bruto / (ref + 1e-6), 0, 3)
            if env is not None and b - a > 30:
                # o que mais pesa: a boca mexer JUNTO com o som da voz
                corr = _corr_local(_suave(d, 9), _suave(env[a:b], 9), 90)
                ativ[k] = 2.0 * np.clip(corr, 0, 1) + 0.25 * norm
            else:
                ativ[k] = norm
        atual = int(np.argmax(ativ[:, :min(90, b - a)].sum(axis=1)))  # quem fala nos primeiros 3 s
        if b - a < 120:
            # cena curta (ate 4 s): uma pessoa so, a que mais fala na cena inteira
            atual = int(np.argmax(ativ.sum(axis=1)))
        desde = 0
        escolha = []
        for j in range(b - a):
            cand = int(np.argmax(ativ[:, j]))
            if b - a >= 120 and cand != atual and desde >= TROCA_MIN_FRAMES and ativ[cand, j] > ativ[atual, j] + 0.25:
                atual, desde = cand, 0
            desde += 1
            escolha.append(atual)

        if voz is not None and len(pessoas) == 2 and np.median([r['fh'] for q in pessoas for r in q['frames'].values()]) >= 0.14 * sh_:
            # QUEM FALA PELA VOZ (vozes.py): na cena dos dois apresentadores a camera vai no
            # dono da voz; onde a voz e do convidado ou nao esta clara, fica como estava
            xs_v = [np.mean([r["cx"] for r in p["frames"].values()]) for p in pessoas]
            idx = {"esq": int(np.argmin(xs_v)), "dir": int(np.argmax(xs_v))}
            # 08/10/2026: nas cenas de 2 pessoas com rosto GRANDE aparecem sempre os dois apresentadores
            # (Bola à esquerda, Carioca à direita); o convidado nunca está nelas. Tentar achar o convidado
            # pela boca ou pela aparência aqui só atrapalhava (mandava a câmera para quem estava quieto).
            alvo_v = [idx.get(voz[i]) if i < len(voz) else None for i in range(a, b)]
            conhecidos = [v for v in alvo_v if v is not None]
            if conhecidos and b - a < 120:
                if len(conhecidos) >= 0.4 * (b - a):   # cena curta: uma pessoa so, a que mais fala
                    escolha = [max(set(conhecidos), key=conhecidos.count)] * (b - a)
            elif conhecidos:
                inicio = [v for v in alvo_v[:90] if v is not None]
                atual = max(set(inicio), key=inicio.count) if inicio else escolha[0]
                pend, pend_n, nova = None, 0, []
                for v in alvo_v:
                    if v is not None and v != atual:
                        pend_n = pend_n + 1 if pend == v else 1
                        pend = v
                        if pend_n >= TROCA_MIN_FRAMES:
                            atual, pend, pend_n = v, None, 0
                    else:
                        pend, pend_n = None, 0
                    nova.append(atual)
                escolha = nova
        fh_cena = np.median([r["fh"] for q in pessoas for r in q["frames"].values()])
        # 08/10/2026: com 1 rosto só (ex.: propaganda do TikTok encolhendo o podcast) a câmera fica nele
        if voz is not None and len(pessoas) >= 2 and fh_cena < 0.14 * sh_:
            # 08/10/2026: CENA ABERTA do Ticaracaticast (rostos pequenos): os LUGARES são fixos —
            # Bola na ponta esquerda, Carioca à esquerda do centro, convidado à direita. A voz manda
            # a câmera para o lugar de quem fala. Se o rosto dessa pessoa não foi achado (de lado,
            # de boné), a câmera vai para o lugar dela mesmo assim (pessoa "virtual").
            xs3 = [np.mean([r["cx"] for r in q["frames"].values()]) / sw for q in pessoas]
            lugar = {}
            for k, x in sorted(enumerate(xs3), key=lambda kx: kx[1]):
                vaga = "esq" if x < 0.22 else ("dir" if x <= 0.5 else "conv")
                lugar.setdefault(vaga, k)
            cy_m = float(np.mean([r["cy"] for q in pessoas for r in q["frames"].values()]))
            fh_m = float(np.median([r["fh"] for q in pessoas for r in q["frames"].values()]))
            for vaga, xv in (("esq", 0.13), ("dir", 0.33), ("conv", 0.72)):
                if vaga not in lugar:
                    pessoas.append({"x": xv * sw, "y": cy_m, "frames": {
                        i: {"cx": xv * sw, "cy": cy_m, "fh": fh_m} for i in range(a, b)}})
                    lugar[vaga] = len(pessoas) - 1
            alvo_3 = [lugar.get(voz[i]) if i < len(voz) else None for i in range(a, b)]
            if sum(v is not None for v in alvo_3) >= 0.2 * (b - a):
                atual = next((v for v in alvo_3 if v is not None), escolha[0])
                pend, pend_n, nova = None, 0, []
                for v in alvo_3:
                    if v is not None and v != atual:
                        pend_n = pend_n + 1 if pend == v else 1
                        pend = v
                        if pend_n >= TROCA_MIN_FRAMES:
                            atual, pend, pend_n = v, None, 0
                    else:
                        pend, pend_n = None, 0
                    nova.append(int(atual))
                escolha = nova
        if forcar and len(pessoas) > 1:
            xs = [np.mean([r["cx"] for r in p["frames"].values()]) for p in pessoas]
            ordem_x = list(np.argsort(xs))
            for fa, fb, lado in forcar:
                alvo_p = int({"esq": ordem_x[0], "dir": ordem_x[-1], "meio": ordem_x[len(ordem_x) // 2]}[lado])
                for j in range(max(fa, a), min(fb, b)):
                    escolha[j - a] = alvo_p
        fh_med = np.median([r["fh"] for p in pessoas for r in p["frames"].values()])
        alt = float(np.clip(fh_med * ZOOM_ROSTO, sh_ * 0.55, sh_))
        ultimo = None
        for j, i in enumerate(range(a, b)):
            p = pessoas[escolha[j]]
            r = p["frames"].get(i)
            if r is None:
                # interpola com o frame mais proximo onde a pessoa aparece
                ks = sorted(p["frames"].keys(), key=lambda k: abs(k - i))
                r = p["frames"][ks[0]]
            alvo[i] = (r["cx"], r["cy"], alt)

        # suaviza o movimento dentro da cena (sem atraso, porque e offline)
        seg = alvo[a:b].copy()
        if b - a > 3:
            raio = int(SUAVIZACAO * 3)
            ker = np.exp(-0.5 * (np.arange(-raio, raio + 1) / SUAVIZACAO) ** 2)
            ker /= ker.sum()
            for c in range(2):
                pad = np.pad(seg[:, c], raio, mode="edge")
                seg[:, c] = np.convolve(pad, ker, mode="valid")
        alvo[a:b] = seg

    # converte para retangulos de recorte
    caixas = []
    prop = W / FAIXA_H
    for cx, cy, alt in alvo:
        cw = alt * prop
        x = np.clip(cx - cw / 2, 0, sw - cw)
        y = np.clip(cy - alt * ALTURA_OLHOS, 0, sh_ - alt)
        caixas.append((x, y, cw, alt))
    return caixas


def recortar(frame, caixa):
    x, y, cw, ch = caixa
    M = np.float32([[W / cw, 0, -x * W / cw], [0, FAIXA_H / ch, -y * FAIXA_H / ch]])
    return cv2.warpAffine(frame, M, (W, FAIXA_H), flags=cv2.INTER_CUBIC,
                          borderMode=cv2.BORDER_REPLICATE)


# ======================================================================
# 3) Imagens (Pinterest/Google) com zoom e transicao shake slide
# ======================================================================
def duracoes_imagens(slots, palavras, dur_total):
    """Cada imagem fica ~3 a 4,5 s: termina no fim da frase (pausa ou pontuacao) depois
    de 3 s, sem encostar na proxima imagem."""
    novos = []
    for k, s in enumerate(slots):
        t = s["t"]
        fim = t + IMG_MIN
        for p in palavras:
            if p["b"] >= t + IMG_MIN:
                fim = p["b"]
                prox = next((q for q in palavras if q["a"] >= p["b"]), None)
                if (re.search(r"[.?!,]$", p["txt"]) or prox is None or prox["a"] - p["b"] > 0.25
                        or fim >= t + IMG_MAX):
                    break
        fim = min(fim, t + IMG_MAX, dur_total - 0.3) + float(s.get("dur_extra", 0))  # ele pediu mais tempo nessa mídia
        fim = min(fim, dur_total - 0.3)
        if k + 1 < len(slots) and slots[k + 1].get("continua"):
            # a proxima midia entra JUNTO com esta (ex.: dois carros lado a lado): esta fica
            # na tela ate a proxima entrar, sem transicao entre elas
            novos.append(dict(s, dur=slots[k + 1]["t"] - t))
            continue
        if k + 1 < len(slots):
            fim = min(fim, slots[k + 1]["t"] - 0.5)
        novos.append(dict(s, dur=max(fim - t, 1.5)))
    return novos


EXT_IMG = (".jpg", ".jpeg", ".png", ".webp", ".avif")
EXT_VID = (".mp4", ".mov", ".webm", ".m4v")


def carregar_imagens(pastas, slots, ignorar=()):
    """Imagens e videos que o usuario baixou, na subpasta "imagens" ou direto na pasta do
    corte, na ordem em que foram salvos (nao precisa renomear).
    - imagem normal: ocupa a faixa (ou aparece inteira com fundo desfocado)
    - PNG sem fundo (recortado): aparece POR CIMA do podcast, como no CapCut
    - video: toca sem som no lugar da faixa"""
    arquivos = []
    for pasta in pastas:
        if os.path.isdir(pasta):
            arquivos += [os.path.join(pasta, f) for f in os.listdir(pasta)
                         if f.lower().endswith(EXT_IMG + EXT_VID) and not f.startswith(".")
                         and os.path.join(pasta, f) not in ignorar]
    arquivos.sort(key=os.path.getmtime)
    if any(s_.get("arquivo") for s_ in slots):
        # o Claude escolheu o arquivo de cada midia olhando o conteudo: usa exatamente esse
        # (itens sem arquivo ficam sem midia)
        pares = [(s_, os.path.join(pastas[-1], s_["arquivo"])) for s_ in slots if s_.get("arquivo")]
        pares = [(s_, a) for s_, a in pares if os.path.exists(a)]
    else:
        pares = list(zip(slots, arquivos))
    out = []
    for slot, arq in pares:
        base = {"t": slot["t"], "dur": slot.get("dur", 3.0), "arquivo": arq,
                "continua": bool(slot.get("continua")), "inicio": float(slot.get("inicio", 0)),
                "lento": float(slot.get("lento", 1.0) or 1.0),  # 09/10/2026: 0.5 = metade da velocidade
                "inteiro": bool(slot.get("inteiro")),
                "recorte": slot.get("recorte")}
        if arq.lower().endswith(EXT_VID):
            out.append(dict(base, tipo="video", proc=None, atual=None))
            continue
        img = cv2.imread(melhorar_resolucao(arq), cv2.IMREAD_UNCHANGED)
        if img is None:
            try:
                img = np.array(Image.open(arq).convert("RGBA"))[..., [2, 1, 0, 3]]
            except Exception:
                continue
        if img.ndim == 2:
            img = cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)
        if base.get("recorte"):
            # 08/10/2026: o Claude olha a foto e recorta só o carro/objeto (sem teto, chão, outras coisas)
            x0, y0, x1, y1 = base["recorte"]
            ih, iw = img.shape[:2]
            img = img[int(y0 * ih):int(y1 * ih), int(x0 * iw):int(x1 * iw)]
        if img.shape[2] == 4 and img[..., 3].min() < 200:
            out.append(dict(base, tipo="png", img=montar_png(img)))
        else:
            if perda_formato(img) <= 0.05:   # quase o formato da faixa: ocupa a faixa toda
                out.append(dict(base, tipo="img", img=montar_imagem(img[..., :3]), orig=img[..., :3]))
            else:                              # 08/10/2026: inteira, POR CIMA do podcast rodando
                out.append(dict(base, tipo="sobre", img=montar_sobre(img[..., :3]), orig=img[..., :3]))
    return out


AMPLIADOR = os.path.join(AQUI, "ampliador", "realesrgan-ncnn-vulkan")
RES_MINIMA = 1000   # imagens com o lado maior abaixo disso sao ampliadas com IA


def melhorar_resolucao(arq):
    """Imagem pequena demais para a tela: amplia 4x com IA (Real-ESRGAN), recuperando
    detalhes. O resultado fica guardado na pasta .hd do corte para nao refazer."""
    try:
        with Image.open(arq) as im:
            w, h = im.size
    except Exception:
        return arq
    if max(w, h) >= RES_MINIMA or not os.path.exists(AMPLIADOR):
        return arq
    pasta_hd = os.path.join(os.path.dirname(arq), ".hd")
    os.makedirs(pasta_hd, exist_ok=True)
    saida = os.path.join(pasta_hd, os.path.basename(arq) + ".png")
    if not os.path.exists(saida) or os.path.getmtime(saida) < os.path.getmtime(arq):
        entrada = arq
        if not arq.lower().endswith((".png", ".jpg", ".jpeg", ".webp")):
            entrada = os.path.join(pasta_hd, "_tmp.png")
            Image.open(arq).save(entrada)
        r = subprocess.run([AMPLIADOR, "-i", entrada, "-o", saida, "-n", "realesrgan-x4plus", "-s", "4"],
                           capture_output=True, cwd=os.path.dirname(AMPLIADOR))
        if r.returncode != 0 or not os.path.exists(saida):
            return arq
        print(f"    imagem pequena ({w}x{h}) ampliada com IA: {os.path.basename(arq)}")
    return saida


def montar_png(rgba):
    """PNG recortado: cabe em ~85% da faixa, um pouco abaixo do centro."""
    ih, iw = rgba.shape[:2]
    # cabe inteira mesmo no fim do zoom (PNG_ZOOM), sem cortar
    # usuario pediu (01/10/2026): um pouco menor e mais para cima, onde a legenda nao pega
    # 07/10/2026: ele achou o PNG pequeno demais ("full elétrico" do corte 3) -> maior
    larg = 0.96 if iw / ih > 2.5 else 0.90   # bem largo (ex.: dois carros lado a lado): quase toda a largura
    esc = min(W * larg / (iw * PNG_ZOOM), FAIXA_H * 0.50 / ih)
    return _redim(rgba, iw * esc, ih * esc)


def _tamanho_video(arq):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                        "stream=width,height:stream_side_data=rotation", "-of", "json", arq],
                       capture_output=True, text=True)
    try:
        st = json.loads(r.stdout)["streams"][0]
        w, h = int(st["width"]), int(st["height"])
        rot = abs(int(next((d.get("rotation", 0) for d in st.get("side_data_list", [])), 0)))
        return (h, w) if rot in (90, 270) else (w, h)
    except Exception:
        return None


def _proximo_quadro_video(item, fps):
    """Le o video baixado quadro a quadro, sem som (curto: para no ultimo quadro, nao repete).
    Padrao: preenche a faixa (ele prefere). "inteiro": true = aparece inteiro com fundo desfocado; "lento" (ex.: 0.5) deixa mais devagar (tambem nao usar sem ele pedir)."""
    cw, ch = int(W * IMG_ZOOM), int(FAIXA_H * IMG_ZOOM)
    if item["proc"] is None:
        tam = _tamanho_video(item["arquivo"])
        # 09/10/2026: ele achou o vídeo em caixinha com fundo desfocado "muito ruim" -> o padrão voltou a ser
        # preencher a faixa. "inteiro": true na mídia só se ele pedir.
        inteiro = bool(item.get("inteiro")) and tam is not None
        if inteiro:  # cabe inteiro dentro da faixa (montar_imagem poe o fundo desfocado)
            esc = min(W / tam[0], FAIXA_H / tam[1])
            ow, oh = int(tam[0] * esc) // 2 * 2, int(tam[1] * esc) // 2 * 2
            filtro = f"scale={ow}:{oh}"
        else:
            ow, oh = cw, ch
            filtro = f"scale={cw}:{ch}:force_original_aspect_ratio=increase,crop={cw}:{ch}"
        lento = max(min(float(item.get("lento", 1.0)), 1.0), 0.1)
        item["fmt"] = (ow, oh, inteiro)
        item["proc"] = subprocess.Popen([
            # "inicio": começa o vídeo baixado a partir desse segundo
            # 09/10/2026: sem "-stream_loop": vídeo curto que repetia aparecia "cortado, duas vezes".
            # Quando o vídeo acaba, fica parado no último quadro até a mídia sair.
            "ffmpeg", "-v", "error", "-ss", f"{float(item.get('inicio', 0)):.2f}", "-i", item["arquivo"],
            "-an", "-vf", f"setpts={1 / lento:.4f}*PTS,fps={fps},{filtro}", "-t", f"{item['dur'] + 1:.2f}",
            "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    ow, oh, inteiro = item["fmt"]
    buf = item["proc"].stdout.read(ow * oh * 3)
    if len(buf) == ow * oh * 3:
        q = np.frombuffer(buf, np.uint8).reshape(oh, ow, 3)
        item["atual"] = montar_imagem(q) if inteiro else q
    return item["atual"]


def quadro_midia(item, t, faixa, fps):
    """Quadro da faixa enquanto a midia esta na tela."""
    if item["tipo"] == "video":
        q = _proximo_quadro_video(item, fps)
        if q is None:
            return faixa
        return quadro_imagem(dict(item, img=q), item["t"])  # video: sem zoom extra
    if item["tipo"] == "png":
        t0, dz = item.get("z_t0", item["t"]), item.get("z_dur", item["dur"])
        prog = min(max((t - t0) / dz, 0), 1)
        z = 1.0 + (PNG_ZOOM - 1.0) * prog   # PNG sem fundo: zoom bem leve, nunca corta
        png = _redim(item["img"], item["img"].shape[1] * z, item["img"].shape[0] * z)
        out = faixa.copy()
        x = (W - png.shape[1]) // 2
        y = int(FAIXA_H * 0.97 - png.shape[0])  # encostado embaixo, deixa o rosto de quem fala a mostra
        colar_rgba(out, png[..., [2, 1, 0, 3]], x, y)
        return out
    return quadro_imagem(item, t)


PNG_BASE = LEGENDA_Y - TAM_FONTE - 12   # onde encosta a base da imagem sem fundo (logo acima da legenda)


def posicao_png(item, t, rng):
    """PNG sem fundo desenhado na tela inteira, por cima da legenda: zoom leve, encostado
    embaixo da faixa, entra deslizando da direita e sai para a esquerda (com tremida)."""
    t0, dz = item.get("z_t0", item["t"]), item.get("z_dur", item["dur"])
    prog = min(max((t - t0) / dz, 0), 1)
    z = 1.0 + (PNG_ZOOM - 1.0) * prog
    png = _redim(item["img"], item["img"].shape[1] * z, item["img"].shape[0] * z)[..., [2, 1, 0, 3]]
    x = (W - png.shape[1]) // 2
    y = PNG_BASE - png.shape[0]   # a base fica logo acima da legenda; o zoom cresce para cima
    ent, sai = t - item["t"], item["t"] + item["dur"] - t
    if ent < TRANSICAO and not item.get("continua"):
        p = ent / TRANSICAO
        x += int((1 - p) ** 2 * W) + int(rng.normal(0, 12 * (1 - p)))
        y += int(rng.normal(0, 8 * (1 - p)))
    elif sai < TRANSICAO and not item.get("sem_saida"):
        p = 1 - sai / TRANSICAO
        x -= int(p ** 2 * W) + int(rng.normal(0, 12 * p))
        y += int(rng.normal(0, 8 * p))
    return png, x, y


def fechar_midias(imagens):
    for item in imagens:
        if item.get("proc"):
            item["proc"].kill()


def _redim(img, w, h):
    ih, iw = img.shape[:2]
    return cv2.resize(img, (int(w), int(h)),
                      interpolation=cv2.INTER_AREA if w < iw else cv2.INTER_CUBIC)


def perda_formato(img):
    """Quanto a imagem perderia se preenchesse a faixa inteira (0 = mesmo formato)."""
    ih, iw = img.shape[:2]
    ar, ar_f = iw / ih, W / FAIXA_H
    return 1 - min(ar / ar_f, ar_f / ar)


def montar_sobre(img, max_w=W, max_h=FAIXA_H):
    """Imagem que aparece inteira POR CIMA do podcast (o podcast continua rodando em volta,
    sem desfoque). Pedido dele em 08/10/2026 vendo os cortes que ele mesmo editou.
    Este tamanho e o do fim do zoom: cabe inteira na faixa (ou no espaco menor quando tem frase em cima)."""
    ih, iw = img.shape[:2]
    esc = min(max_w / iw, max_h / ih)
    return _redim(img, iw * esc, ih * esc)


def topo_sobre(item, t):
    """Y da tela onde esta o topo da imagem "sobre" agora (mesma conta do zoom do quadro_sobre)."""
    t0, dz = item.get("z_t0", item["t"]), item.get("z_dur", item["dur"])
    prog = min(max((t - t0) / dz, 0), 1)
    h = item["img"].shape[0] * (1.0 + (IMG_ZOOM - 1.0) * prog) / IMG_ZOOM
    return FAIXA_Y + (FAIXA_H - h) / 2


def quadro_sobre(item, t, faixa, rng):
    """Imagem inteira por cima do podcast: zoom de 1/IMG_ZOOM ate 100% do tamanho final,
    entra deslizando da direita e sai para a esquerda com tremida (so a imagem se mexe)."""
    t0, dz = item.get("z_t0", item["t"]), item.get("z_dur", item["dur"])
    prog = min(max((t - t0) / dz, 0), 1)
    z = (1.0 + (IMG_ZOOM - 1.0) * prog) / IMG_ZOOM
    img = _redim(item["img"], item["img"].shape[1] * z, item["img"].shape[0] * z)
    h, w = img.shape[:2]
    x, y = (W - w) // 2, (FAIXA_H - h) // 2
    ent, sai = t - item["t"], item["t"] + item["dur"] - t
    if ent < TRANSICAO and not item.get("continua"):
        q = ent / TRANSICAO
        x += int((1 - q) ** 2 * W) + int(rng.normal(0, 12 * (1 - q)))
        y += int(rng.normal(0, 8 * (1 - q)))
    elif sai < TRANSICAO and not item.get("sem_saida"):
        q = 1 - sai / TRANSICAO
        x -= int(q ** 2 * W) + int(rng.normal(0, 12 * q))
        y += int(rng.normal(0, 8 * q))
    out = faixa.copy()
    x0, y0 = max(x, 0), max(y, 0)
    x1, y1 = min(x + w, W), min(y + h, FAIXA_H)
    if x1 > x0 and y1 > y0:
        out[y0:y1, x0:x1] = img[y0 - y:y1 - y, x0 - x:x1 - x]
    return out


def montar_imagem(img):
    """Monta a imagem no tamanho da faixa (com folga para o zoom lento).
    Se o formato da imagem for parecido com o da faixa, ela preenche tudo; se for muito
    diferente (ex.: foto deitada), aparece inteira, sem zoom exagerado, com um fundo
    desfocado dela mesma."""
    cw, ch = int(W * IMG_ZOOM), int(FAIXA_H * IMG_ZOOM)
    ih, iw = img.shape[:2]
    ar, ar_f = iw / ih, W / FAIXA_H
    perda = 1 - min(ar / ar_f, ar_f / ar)  # quanto a imagem perderia se preenchesse tudo

    def cobrir(im):
        esc = max(cw / iw, ch / ih)
        g = _redim(im, iw * esc + 1, ih * esc + 1)
        y0, x0 = (g.shape[0] - ch) // 2, (g.shape[1] - cw) // 2
        return g[y0:y0 + ch, x0:x0 + cw]

    # 07/10/2026: a imagem NUNCA pode sair cortada no zoom. So preenche a faixa
    # quando o formato e quase igual; senao aparece inteira (cabendo na faixa ate no fim do zoom de
    # 130%) com fundo desfocado dela mesma. O zoom continua o mesmo (100% -> 130%).
    if perda <= 0.05:
        return cobrir(img)
    fundo = cobrir(img)
    fundo = cv2.GaussianBlur(cv2.resize(fundo, (cw // 8, ch // 8)), (0, 0), 3)
    fundo = (cv2.resize(fundo, (cw, ch)) * 0.45).astype(np.uint8)
    esc = min(W / iw, FAIXA_H / ih)   # cabe inteira mesmo com o zoom no maximo
    frente = _redim(img, iw * esc, ih * esc)
    y0, x0 = (ch - frente.shape[0]) // 2, (cw - frente.shape[1]) // 2
    fundo[y0:y0 + frente.shape[0], x0:x0 + frente.shape[1]] = frente
    return fundo


def quadro_imagem(item, t):
    img = item["img"]
    prog = min(max((t - item["t"]) / item["dur"], 0), 1)
    z = 1.0 + (IMG_ZOOM - 1.0) * prog  # zoom lento e suave
    ch_, cw_ = img.shape[:2]
    cw, ch = cw_ / z, ch_ / z
    x, y = (cw_ - cw) / 2, (ch_ - ch) / 2
    M = np.float32([[W / cw, 0, -x * W / cw], [0, FAIXA_H / ch, -y * FAIXA_H / ch]])
    return cv2.warpAffine(img, M, (W, FAIXA_H), flags=cv2.INTER_LINEAR)


def shake_slide(sai, entra, p, rng):
    """Transicao 'shake slide': o quadro novo empurra o antigo para a esquerda,
    com desfoque de movimento e tremida da camera."""
    e = p * p * (3 - 2 * p)                      # suaviza inicio e fim
    desl = int(round(e * W))
    tela = np.empty_like(sai)
    tela[:, :W - desl] = sai[:, desl:]
    tela[:, W - desl:] = entra[:, :desl]
    vel = 6 * p * (1 - p)                          # 0 -> 1.5 -> 0
    k = int(vel * 45)
    if k > 2:
        ker = np.ones((1, k), np.float32) / k
        tela = cv2.filter2D(tela, -1, ker)
    forca = np.sin(np.pi * p) * 22
    dx, dy = rng.uniform(-forca, forca, 2)
    ang = rng.uniform(-1.2, 1.2) * np.sin(np.pi * p)
    M = cv2.getRotationMatrix2D((W / 2, FAIXA_H / 2), ang, 1.0 + 0.06 * np.sin(np.pi * p))
    M[:, 2] += (dx, dy)
    return cv2.warpAffine(tela, M, (W, FAIXA_H), borderMode=cv2.BORDER_REFLECT)


# ======================================================================
# Render
# ======================================================================
def lados_da_voz(plano, corte, n, fps):
    """Para cada quadro do corte: "esq"/"dir" (apresentador falando, pela voz), "conv" ou None.
    Vem de vozes.json (gerado por vozes.py) na pasta do plano; sem ele, devolve None.
    08/10/2026: o vozes.py e os lugares fixos (Bola esq, Carioca dir, convidado à direita no aberto) são
    do Ticaracaticast. Só usar com "lugares": "ticaracaticast" no plano; outro podcast = câmera pela boca
    junto com o som (genérico) + "camera" forçada onde errar."""
    if plano.get("lugares") != "ticaracaticast":
        print("  voz: desligada (podcast sem lugares conhecidos), câmera pela boca + som")
        return None
    arq = os.path.join(plano.get("_dir", ""), "vozes.json")
    if not os.path.exists(arq):
        return None
    v = json.load(open(arq))
    t0, passo = v["t"][0], v["passo"]
    vel = float(corte.get("velocidade", 1.0))
    trechos = trechos_do_corte(corte)
    out = []
    for j in range(n):
        tc, acc, ts = j / fps * vel, 0.0, None
        for a, b in trechos:
            if tc <= acc + (b - a):
                ts = a + (tc - acc)
                break
            acc += b - a
        k = int(round((ts - t0) / passo)) if ts is not None else -1
        out.append(v["lado"][k] if 0 <= k < len(v["lado"]) else None)
    print(f"  voz: {sum(1 for x in out if x in ('esq', 'dir'))}/{n} quadros com apresentador identificado")
    return out


def juntar_trechos(video, trechos, destino, velocidade=1.0):
    """Junta varios trechos do video longo (para tirar partes do meio do corte) e, se
    pedido, acelera tudo (a voz mantem o tom, como no CapCut)."""
    partes, filtros = [], []
    for k, (a, b) in enumerate(trechos):
        partes += ["-ss", f"{a:.3f}", "-t", f"{b - a:.3f}", "-i", video]
        filtros.append(f"[{k}:v][{k}:a]")
    fc = "".join(filtros) + f"concat=n={len(trechos)}:v=1:a=1[v0][a0]"
    if abs(velocidade - 1.0) > 1e-3:
        _, _, _, fps_str = info_video(video)
        fc += f";[v0]setpts=PTS/{velocidade},fps={fps_str}[v];[a0]atempo={velocidade}[a]"
    else:
        fc += ";[v0]null[v];[a0]anull[a]"
    sh(["ffmpeg", "-v", "error", "-y", *partes, "-filter_complex", fc, "-map", "[v]", "-map", "[a]",
        "-c:v", "h264_videotoolbox", "-b:v", "30M", "-c:a", "pcm_s16le", destino])


def pasta_do_corte(plano, corte):
    nome = re.sub(r'[\\/:*?"<>|]', "", f'{corte["id"]} - {corte.get("titulo", "corte")}')[:80]
    pasta = os.path.join(plano["saida"], nome)
    os.makedirs(os.path.join(pasta, "imagens"), exist_ok=True)
    return pasta, nome


def trechos_do_corte(corte):
    trechos = corte.get("trechos") or [[corte["inicio"], corte["fim"]]]
    return [(float(a), float(b)) for a, b in trechos]


def gerar_legenda(plano, corte):
    """Transcreve palavra por palavra e salva legenda.json (uma palavra por linha, para
    corrigir erros antes de renderizar)."""
    pasta, _ = pasta_do_corte(plano, corte)
    with tempfile.TemporaryDirectory() as tmp:
        palavras = transcrever_palavras(plano["video"], trechos_do_corte(corte), tmp)
    with open(os.path.join(pasta, "legenda.json"), "w", encoding="utf-8") as f:
        f.write("[\n" + ",\n".join(json.dumps(p, ensure_ascii=False) for p in palavras) + "\n]\n")
    print(f"legenda: {os.path.join(pasta, 'legenda.json')}")


def renderizar(plano, corte):
    video = plano["video"]
    trechos = trechos_do_corte(corte)
    tmp_fonte = None
    vel = float(corte.get("velocidade", 1.0))
    if len(trechos) > 1 or abs(vel - 1.0) > 1e-3:
        tmp_fonte = tempfile.NamedTemporaryFile(suffix=".mov", delete=False).name
        print("  juntando trechos" + (f" e acelerando {vel}x..." if abs(vel - 1.0) > 1e-3 else "..."))
        juntar_trechos(video, trechos, tmp_fonte, vel)
        video, inicio = tmp_fonte, 0.0
        dur = sum(b - a for a, b in trechos) / vel
    else:
        inicio, dur = trechos[0][0], trechos[0][1] - trechos[0][0]
    try:
        return _renderizar(video, inicio, dur, plano, corte)
    finally:
        if tmp_fonte:
            os.remove(tmp_fonte)


def _renderizar(video, inicio, dur, plano, corte):
    sw, sh_, fps, fps_str = info_video(video)
    pasta, nome = pasta_do_corte(plano, corte)
    final = os.path.join(pasta, nome + ".mp4")
    print(f"\n=== Corte {corte['id']}: {corte.get('titulo','')} ({dur:.1f}s) ===")

    arq_legenda = os.path.join(pasta, "legenda.json")
    if not os.path.exists(arq_legenda):
        print("  transcrevendo palavras...")
        gerar_legenda(plano, corte)
    with open(arq_legenda, encoding="utf-8") as f:
        palavras = json.load(f)
    vel = float(corte.get("velocidade", 1.0))
    if abs(vel - 1.0) > 1e-3:  # a legenda esta no tempo normal; o video foi acelerado
        palavras = [dict(p, a=p["a"] / vel, b=p["b"] / vel) for p in palavras]
    legendas = Legendas(agrupar_legendas([dict(p) for p in palavras]))
    # camera pulando: risadas + momentos fortes (palavra forte, expressao do rosto); tempo final do corte, igual a "camera"
    risadas = [(float(a), float(b)) for a, b in corte.get("risadas", []) + corte.get("pulos", [])]

    print("  analisando rostos (rastreio)...")
    rostos, cortes = analisar_rostos(video, inicio, dur, sw, sh_, fps)
    env = envelope_audio(video, inicio, dur, len(rostos), fps)
    # camera forcada pelo Claude: [[inicio_s, fim_s, "esq"|"dir"]] no tempo final do corte
    forcar = [(int(a * fps), int(b * fps), lado) for a, b, lado in corte.get("camera", [])]
    voz = lados_da_voz(plano, corte, len(rostos), fps)
    caixas = planejar_camera(rostos, cortes, sw, sh_, env, forcar, voz)

    slots = []
    for s_ in corte.get("imagens", []):
        # a midia entra exatamente na palavra marcada no plano ("idx" = posicao na legenda)
        if "idx" in s_ and s_["idx"] < len(palavras):
            s_ = dict(s_, t=round(palavras[s_["idx"]]["a"], 2))
        slots.append(s_)
    if any(s_.get("arquivo") for s_ in slots):
        slots = [s_ for s_ in slots if s_.get("arquivo")]  # sem arquivo = sem midia
    slots = duracoes_imagens(slots, [p for p in palavras if p["txt"].strip()], dur)
    imagens = carregar_imagens([os.path.join(pasta, "imagens"), pasta], slots, ignorar=(final,))
    print(f"  imagens encontradas: {len(imagens)}/{len(corte.get('imagens', []))}")
    # textos grandes (15/10/2026): entram na palavra "idx", como as midias, mas nunca em cima de uma midia
    textos = Textos(encaixar_textos(
        [dict(x, t=palavras[x["idx"]]["a"] if "idx" in x and x["idx"] < len(palavras) else float(x.get("t", 0)),
              dur=float(x.get("dur", TEXTO_DUR)))
         for x in corte.get("textos", []) if x.get("texto")],
        imagens))
    # midias "continua": formam um grupo com a anterior (zoom unico, sem transicao no meio)
    for k, item in enumerate(imagens):
        item["sem_saida"] = k + 1 < len(imagens) and imagens[k + 1].get("continua")
    k = 0
    while k < len(imagens):
        j = k
        while j + 1 < len(imagens) and imagens[j + 1].get("continua"):
            j += 1
        if j > k:
            t0, t1 = imagens[k]["t"], imagens[j]["t"] + imagens[j]["dur"]
            for item in imagens[k:j + 1]:
                item["z_t0"], item["z_dur"] = t0, t1 - t0
        k = j + 1

    # efeitos sonoros na entrada de cada imagem, alternando clique / woosh (igual no CapCut)
    ent_sons, filtro = [], ["[1:a]aresample=48000[a0]"]
    for k, item in enumerate(imagens):
        ent_sons += ["-i", SONS[k % len(SONS)]]
        ms = int(item["t"] * 1000)
        filtro.append(f"[{k + 2}:a]aresample=48000,volume={VOLUME_SOM},adelay={ms}:all=1[s{k}]")
    mix = "[a0]" + "".join(f"[s{k}]" for k in range(len(imagens)))
    filtro.append(f"{mix}amix=inputs={len(imagens) + 1}:normalize=0:duration=first[aout]")

    print("  renderizando...")
    enc = subprocess.Popen([
        "ffmpeg", "-v", "error", "-y",
        "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", fps_str, "-i", "-",
        "-ss", f"{inicio:.3f}", "-t", f"{dur:.3f}", "-i", video, *ent_sons,
        "-filter_complex", ";".join(filtro), "-map", "0:v", "-map", "[aout]",
        "-c:v", "h264_videotoolbox", "-b:v", "14M", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", final],
        stdin=subprocess.PIPE)
    rng = np.random.default_rng(1)
    tela = np.zeros((H, W, 3), np.uint8)
    for i, fr in enumerate(ler_frames(video, inicio, dur, sw, sh_)):
        t = i / fps
        if i >= len(caixas):
            break
        faixa = recortar(fr, caixas[i])
        faixa = efeito_risada(faixa, t, risadas)  # 15/10/2026: camera pulando na risada (as midias ficam por cima)
        png_cima = None
        for item in imagens:
            if item["tipo"] == "png" and item["t"] <= t < item["t"] + item["dur"]:
                png_cima = posicao_png(item, t, rng)
                break
        for item in imagens:
            if item["tipo"] == "png":
                continue
            if item["t"] <= t < item["t"] + item["dur"]:
                if item["tipo"] == "sobre":
                    faixa = quadro_sobre(item, t, faixa, rng)   # podcast rodando em volta
                    break
                img = quadro_midia(item, t, faixa, fps)
                ent = t - item["t"]
                sai = item["t"] + item["dur"] - t
                if ent < TRANSICAO and not item.get("continua"):
                    faixa = shake_slide(faixa, img, ent / TRANSICAO, rng)
                elif sai < TRANSICAO and not item.get("sem_saida"):
                    faixa = shake_slide(img, faixa, 1 - sai / TRANSICAO, rng)
                else:
                    faixa = img
                break
        tela[:] = 0
        tela[FAIXA_Y:FAIXA_Y + FAIXA_H] = faixa
        if png_cima is not None:
            # imagem sem fundo por cima do video, acima da legenda (pode tampar o rosto)
            colar_rgba(tela, png_cima[0], png_cima[1], png_cima[2])
        textos.desenhar(tela, t)     # textos grandes (15/10/2026), embaixo so da legenda
        legendas.desenhar(tela, t)   # a legenda sempre aparece, por cima de tudo
        enc.stdin.write(tela.tobytes())
        if i % 300 == 0:
            print(f"    {t:5.1f}s / {dur:.1f}s")
    enc.stdin.close()
    fechar_midias(imagens)
    enc.wait()
    print(f"  pronto: {final}")
    return final


def main():
    plano_path = sys.argv[1]
    with open(plano_path) as f:
        plano = json.load(f)
    plano["_dir"] = os.path.dirname(os.path.abspath(plano_path))
    args = sys.argv[2:]
    so_legenda = "--legendas" in args
    ids = {a for a in args if not a.startswith("--")}
    for c in plano["cortes"]:
        if ids and str(c["id"]) not in ids:
            continue
        if so_legenda:
            gerar_legenda(plano, c)
        else:
            renderizar(plano, c)


if __name__ == "__main__":
    main()
