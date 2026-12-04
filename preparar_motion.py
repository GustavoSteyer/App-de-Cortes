"""
Jeito novo (efeitos motion, 16/10/2026): prepara UM corte para o Remotion (projeto em ./motion).
Roda com o Python do editor (4) Não mexer) e NÃO muda nada lá: só usa as funções do editar.py.

Uso:  <python do editor> preparar_motion.py <plano.json> <id do corte>

Lê o corte do plano (trechos, velocidade, "camera"), a legenda.json já corrigida e sincronizada (o app fez) e o
que o Claude escreveu em Cortes/<id - título>/motion/ (efeitos.json, capa.json) e grava em .../motion/:
  public/base.mp4      os trechos juntos, já na velocidade do corte
  public/fotos/        as fotos do corte (imagens/*.jpg)
  public/sons/, grao.png   (copiados do projeto motion)
  props.json           {dados, efeitos, capa}: o que o Remotion usa para montar o vídeo
  pulos.txt            onde a câmera pula ("a-b,a-b"), para a conferência do queixo

Câmera: o rastreio do editar.py + "camera" forçada no corte + "esconder" (marca d'água do podcast, no plano) +
"recorte" manual no corte + AUTOMÁTICO: em cada cena, se o queixo de quem fala cairia em cima da legenda (y=1175),
a câmera aproxima e sobe o rosto (o que eu fiz à mão no corte 3, 16/10/2026).
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

APP = Path(__file__).resolve().parent
EDITOR = APP / "4) Não mexer"
MOTION = APP / "motion"
sys.path.insert(0, str(EDITOR))
sys.path.insert(0, str(APP))
os.environ.setdefault("TORCH_HOME", str(EDITOR / "modelos" / "torch"))

import editar  # noqa: E402
from episodios import Episodio  # noqa: E402

# tela 1080x1920, faixa do podcast de y=352 a y=1600 (layout "faixa", aprovado no teste 14)
FAIXA_Y, FAIXA_H = 352, 1248
SEGUIR_S = 0.05  # 18/11/2026: suavização da câmera no jeito CapCut (segundos)
# legenda em y=1175 (letras a partir de ~1148): o queixo tem que ficar até ~1110
QUEIXO_MAX = 1110
LEGENDA_PADRAO, LEGENDA_MAX = 1175, 1545  # centro da legenda (motion/src/tempo.ts) e o mais baixo possível (faixa até 1600)


def ffmpeg(*args):
    subprocess.run(["ffmpeg", "-v", "error", "-y", *args], check=True)


def fps_do_video(video):
    try:
        out = subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                                       "stream=avg_frame_rate", "-of", "csv=p=0", video], text=True).strip()
        n, d = (out.split("/") + ["1"])[:2]
        return float(n) / float(d or 1)
    except Exception:
        return 30.0


def montar_base(video, trechos, vel, destino):
    """Junta os trechos do vídeo longo e aplica a velocidade do corte (até 1,1x, como no CapCut)."""
    partes, filtros = [], []
    for k, (a, b) in enumerate(trechos):
        partes += ["-ss", f"{float(a):.3f}", "-t", f"{float(b) - float(a):.3f}", "-i", video]
        filtros.append(f"[{k}:v][{k}:a]")
    fc = "".join(filtros) + f"concat=n={len(trechos)}:v=1:a=1[v0][a0]"
    # 23/11/2026: o podcast do Edson Castro é 60 quadros/s e
    # cada corte levava ~9-10 min (rastreio e Remotion trabalham quadro a quadro). Base sempre em no máximo 30
    # quadros/s, igual aos outros podcasts: metade do trabalho, sem diferença visível no TikTok.
    reduz = ",fps=30" if fps_do_video(video) > 31 else ""
    if abs(vel - 1.0) > 1e-3:
        fc += f";[v0]setpts=PTS/{vel}{reduz}[v];[a0]atempo={vel}[a]"
    else:
        fc += f";[v0]null{reduz}[v];[a0]anull[a]"
    ffmpeg(*partes, "-filter_complex", fc, "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-crf", "14",
           "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", destino)


def duracao(video):
    out = subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video])
    return float(out)


def marcas_fixas(areas):
    """Só as marcas que ficam o vídeo inteiro ([x0, y0, x1, y1]); as com hora ([x0, y0, x1, y1, t0, t1]) ficam de fora."""
    return [list(a[:4]) for a in areas if len(a) == 4]


def esconder_com_hora(caixas, areas, trechos, vel, fps, sw, sh=1080):
    """02/12/2026 (ep. 2 de finanças, Os Sócios): a faixa LARGA de patrocinador ("Viver de Renda", x 380-1545, embaixo)
    aparece só 5 vezes, ~54 s cada. Ela não dá para esconder o tempo todo (a câmera ficaria aproximada no vídeo inteiro),
    então vai no "esconder" do plano COM HORA: [x0, y0, x1, y1, t0, t1] em segundos do VÍDEO LONGO. Só nos quadros
    desse tempo (com 0,5 s de folga) a câmera foge dela: sobe ou aproxima com o fim acima da faixa."""
    com_hora = [a for a in areas if len(a) >= 6]
    if not com_hora:
        return caixas
    fixas = marcas_fixas(areas)
    limites, acum = [], 0.0
    for a, b in trechos:
        limites.append((acum, float(a)))
        acum += float(b) - float(a)
    saida = list(caixas)
    for i in range(len(saida)):
        bruto = i / fps * vel
        ini, a0 = max((l for l in limites if l[0] <= bruto), default=limites[0])
        t = a0 + (bruto - ini)
        agora = [list(a[:4]) for a in com_hora if float(a[4]) - 0.5 <= t <= float(a[5]) + 0.5]
        if agora:
            saida[i] = esconder_marcas([saida[i]], fixas + agora, sw, sh, subir=True)[0]
    return saida


def esconder_marcas(caixas, areas, sw, sh=1080, subir=False):
    """Áreas do vídeo original que nunca podem aparecer (marca d'água/arroba/QR do podcast, em qualquer canto): o
    recorte escolhe o jeito que muda menos a câmera: escorregar para o lado (mesmo tamanho) ou aproximar com o topo
    abaixo da marca / o fim acima dela (mantendo o centro). (19/10/2026: marcas no canto esquerdo e embaixo, Flow.)
    subir=True (faixa larga com hora): também pode SUBIR a câmera inteira ou aproximar a partir do alto do vídeo."""
    areas = marcas_fixas(areas) if not subir else [list(a[:4]) for a in areas]

    def bate(c, a):
        x, y, w, h = c
        x0, y0, x1, y1 = a
        return x < x1 and x + w > x0 and y < y1 and y + h > y0

    saida = []
    for caixa in caixas:
        x, y, w, h = caixa
        for a in areas:
            if not bate((x, y, w, h), a):
                continue
            x0, y0, x1, y1 = a
            cx = x + w / 2
            opcoes = []
            if x1 + 4 + w <= sw:  # escorrega para a direita
                opcoes.append((x1 + 4, y, w, h))
            if x0 - 4 - w >= 0:  # escorrega para a esquerda
                opcoes.append((x0 - 4 - w, y, w, h))
            ny = y1 + 4  # topo abaixo da marca
            if (y + h) - ny > h * 0.55:
                nh = (y + h) - ny
                nw = nh * w / h
                opcoes.append((min(max(cx - nw / 2, 0), sw - nw), ny, nw, nh))
            nh = (y0 - 4) - y  # fim acima da marca
            if nh > h * 0.55:
                nw = nh * w / h
                opcoes.append((min(max(cx - nw / 2, 0), sw - nw), y, nw, nh))
            if subir:
                if y0 - 4 - h >= 0:  # sobe a câmera inteira (mesmo tamanho)
                    opcoes.append((x, y0 - 4 - h, w, h))
                nh = y0 - 4  # aproxima do alto do vídeo até acima da faixa
                if nh > h * 0.45:
                    nw = nh * w / h
                    opcoes.append((min(max(cx - nw / 2, 0), sw - nw), 0.0, nw, nh))
            boas = [o for o in opcoes if not any(bate(o, b) for b in areas)] or opcoes
            if boas:
                x, y, w, h = min(boas, key=lambda o: abs(o[0] - x) + abs(o[1] - y) + 2 * abs(o[2] - w))
        saida.append((x, y, w, h))
    return saida


def trocas_de_cena(video, fps):
    """Quadros onde a cena muda de verdade (corte seco do próprio podcast), pelo ffmpeg."""
    r = subprocess.run(["ffmpeg", "-v", "info", "-i", video, "-vf", "select='gt(scene,0.25)',showinfo", "-f", "null", "-"],
                       capture_output=True, text=True)
    quadros = []
    for linha in r.stderr.splitlines():
        if "showinfo" in linha and "pts_time:" in linha:
            t = float(linha.split("pts_time:")[1].split()[0])
            quadros.append(int(round(t * fps)))
    return quadros


def alinhar_com_as_cenas(caixas, trocas, log):
    """O rastreio do editar.py muda a câmera uns quadros DEPOIS (ou antes) da troca de cena: nesses quadros a cena nova
    aparecia com o recorte da cena velha (ex.: o rosto gigante por um instante no corte 3, 63,9 s). Aqui a câmera
    muda exatamente no quadro da troca."""
    saida = list(caixas)

    def mudou(i):
        (x0, y0, w0, _), (x1, y1, w1, _) = saida[i - 1], saida[i]
        return abs(x1 - x0) > 60 or abs(y1 - y0) > 40 or abs(w1 - w0) > 30

    for c in trocas:
        if c <= 0 or c >= len(saida):
            continue
        perto = [i for i in range(max(1, c - 8), min(len(saida), c + 9)) if mudou(i)]
        if not perto:
            continue
        m = min(perto, key=lambda i: abs(i - c))
        if m == c:
            continue
        if m > c:  # a câmera mudou atrasada: a cena nova já usa o recorte novo desde o quadro c
            for i in range(c, m):
                saida[i] = saida[m]
        else:  # mudou adiantada: a cena velha fica com o recorte velho até o quadro c
            for i in range(m, c):
                saida[i] = saida[m - 1]
        log.append(f"troca de cena no quadro {c}: a câmera mudava no {m} (corrigido)")
    return saida


def queixos(video, caixas, fps, sw, sh):
    """Queixo e alto da cabeça de quem está DENTRO do recorte, 6 vezes por segundo: {quadro: (queixo, topo)} em pixels
    do vídeo (pelo tempo de cada quadro, ponto 152 do FaceLandmarker = ponta do queixo)."""
    import cv2
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision
    modelos = EDITOR / "modelos"
    W, H = 960, int(round(960 * sh / sw))
    k = sw / W
    yunet = cv2.FaceDetectorYN.create(str(modelos / "face_detection_yunet.onnx"), "", (W, H), 0.7)
    marc = vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=str(modelos / "face_landmarker.task"), delegate=BaseOptions.Delegate.CPU),
        running_mode=vision.RunningMode.IMAGE, num_faces=1))
    amostras = 6.0
    proc = subprocess.Popen(["ffmpeg", "-v", "error", "-i", video, "-vf", f"fps={amostras},scale={W}:{H}",
                             "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], stdout=subprocess.PIPE)
    tam = W * H * 3
    achados, n = {}, 0
    while True:
        bruto = proc.stdout.read(tam)
        if len(bruto) < tam:
            break
        f = int(round(n / amostras * fps))
        n += 1
        if f >= len(caixas):
            continue
        fr = np.frombuffer(bruto, np.uint8).reshape(H, W, 3)
        _, faces = yunet.detect(fr)
        if faces is None or not len(faces):
            continue
        cx0, cy0, cw, ch = caixas[f]
        dentro = []
        for fc in faces:
            x, y, w, h = (v * k for v in fc[:4])
            mx, my = x + w / 2, y + h / 2
            # o rosto de quem a câmera segue: dentro do recorte e não minúsculo (estátua, quadro na parede...)
            if cx0 <= mx <= cx0 + cw and cy0 <= my <= cy0 + ch and h >= 0.12 * ch:
                dentro.append((abs(mx - (cx0 + cw / 2)), fc))
        if not dentro:
            continue
        fc = min(dentro, key=lambda d: d[0])[1]  # o mais perto do meio do recorte
        x, y, w, h = fc[:4]
        lado = int(max(w, h) * 2)
        x0, y0 = int(max(x + w / 2 - lado / 2, 0)), int(max(y + h / 2 - lado / 2, 0))
        rec = fr[y0:y0 + lado, x0:x0 + lado]
        if not rec.size:
            continue
        res = marc.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(cv2.resize(rec, (256, 256)), cv2.COLOR_BGR2RGB)))
        if not res.face_landmarks:
            continue
        pts = res.face_landmarks[0]
        queixo = (y0 + pts[152].y * rec.shape[0]) * k
        topo = (y0 + min(p.y for p in pts) * rec.shape[0]) * k  # testa (o ponto mais alto do rosto)
        achados[f] = (queixo, topo)
    proc.wait()
    return achados


def proteger_legenda(caixas, cenas, achados, sw, sh, log):
    """Em cada cena: se o queixo de quem fala cai em cima da legenda (em boa parte da cena, não num quadro só),
    aproxima e sobe o rosto (a cena inteira igual, sem a câmera "respirar"). O recorte encosta no fim do vídeo, então a
    faixa continua inteira. Se para isso a testa sairia da faixa, não mexe (a conferência avisa)."""
    saida = list(caixas)
    for a, b in zip(cenas[:-1], cenas[1:]):
        # longe das trocas de cena (3 quadros de cada lado)
        medidas = [(f, q, topo) for f, (q, topo) in achados.items() if a + 3 <= f < b - 3]
        if len(medidas) < 3:
            continue
        telas = [FAIXA_Y + (q - caixas[f][1]) * 1080 / caixas[f][2] for f, q, _ in medidas]
        # 2 medidas ou mais passando do limite (uma só pode ser erro do detector)
        if sum(1 for v in telas if v > QUEIXO_MAX + 8) < 2:
            continue
        queixo = sorted(q for _, q, _ in medidas)[-2]  # o 2º mais baixo (ignora uma medida errada)
        topo = min(t for _, _, t in medidas)
        s = (FAIXA_H - (QUEIXO_MAX - FAIXA_Y)) / max(sh - queixo, 1)
        s = min(s, 1.8)  # não aproxima demais (a imagem estoura)
        novos = {}
        for f in range(a, b):
            x, y, w, h = saida[f]
            nw = min(w, 1080 / s)
            ny = max(0.0, sh - FAIXA_H * nw / 1080)
            cx = x + w / 2
            novos[f] = (min(max(cx - nw / 2, 0), sw - nw), ny, nw, nw * h / w)
        if any(topo < novos[f][1] - 0.04 * novos[f][3] for f, _, _ in medidas):
            log.append(f"cena {a}-{b}: queixo perto da legenda, mas subir o rosto cortaria a testa (não mexi)")
            continue
        for f, caixa in novos.items():
            saida[f] = caixa
        log.append(f"cena {a}-{b}: queixo ia até y={max(telas):.0f}; câmera aproximou ({1080 / novos[a][2]:.2f}x) e subiu o rosto")
    return saida


def cenas_menores(caixas, cenas, achados, log):
    """29/10/2026: na câmera FECHADA o rosto enche a imagem e o queixo fica
    tão embaixo que nem aproximando/subindo dá para tirar a legenda de cima da boca. Nessas cenas o podcast aparece
    INTEIRO e menor (Podcast.tsx), acima da legenda. Só liga com "video_menor": true no plano.json.
    Devolve [[quadro inicial, quadro final], ...] das cenas em que o queixo continua passando do limite."""
    saida = []
    for a, b in zip(cenas[:-1], cenas[1:]):
        medidas = [(f, q) for f, (q, _) in achados.items() if a + 3 <= f < b - 3]
        telas = [FAIXA_Y + (q - caixas[f][1]) * 1080 / caixas[f][2] for f, q in medidas]
        if sum(1 for v in telas if v > QUEIXO_MAX + 8) >= 2:
            saida.append([a, b])
            log.append(f"cena {a}-{b}: câmera fechada, queixo em y={max(telas):.0f}: vídeo menor (inteiro, acima da legenda)")
    return saida


def faixa_sem_marcas(areas, sw):
    """[x0, x1] do vídeo original que aparece no "vídeo menor": a imagem inteira menos as laterais com marca
    d'água/QR do "esconder" (o vídeo inteiro mostraria a marca que a câmera normal esconde)."""
    x0, x1 = 0.0, float(sw)
    for ax0, _, ax1, _ in marcas_fixas(areas):
        if (ax0 + ax1) / 2 < sw / 2:
            x0 = max(x0, ax1 + 12)
        else:
            x1 = min(x1, ax0 - 12)
    return [round(x0, 1), round(x1, 1)]


def centrar_manual(caixas, ajustes, fps, sw, rostos=None, sh=1080, seguir_s=0.0):
    """ "centro": [[t0, t1, cx]] no corte (segundos do vídeo final; cx = x do vídeo original): põe o centro da câmera nesse x.
    Para cena ABERTA em que o rosto de quem fala é pequeno e o editar.py não o achou (17/10/2026, Bruno na mesa).
    18/11/2026 (jeito CapCut, "o rastreio era bem mais rápido"): com `rostos`, o x só diz QUEM é a pessoa; a câmera
    SEGUE a cabeça dela quadro a quadro (antes ficava parada no x escrito: no teste do C4, 60% do vídeo sem rastreio)."""
    saida = list(caixas)
    for t0, t1, cx, *zoom in ajustes:
        f0, f1 = max(0, int(t0 * fps)), min(len(saida), int(t1 * fps) + 1)
        alvo_x = np.full(f1 - f0, float(cx))
        alvo_y = np.full(f1 - f0, np.nan)
        if rostos is not None and seguir_s:
            ref = float(cx)
            for j, i in enumerate(range(f0, f1)):
                perto = [r for r in (rostos[i] if i < len(rostos) else []) if abs(r["cx"] - ref) < max(1.2 * r["fh"], 90)]
                if perto:
                    r = min(perto, key=lambda r: abs(r["cx"] - ref))
                    ref = 0.7 * ref + 0.3 * r["cx"]  # acompanha a pessoa sem pular para o vizinho
                    alvo_x[j], alvo_y[j] = r["cx"], r["cy"]
                else:
                    alvo_x[j] = ref
            # buracos (rosto não achado): o valor mais perto; depois o mesmo filtro do resto da câmera
            ok = ~np.isnan(alvo_y)
            if ok.any():
                idx = np.arange(len(alvo_y))
                alvo_y = np.interp(idx, idx[ok], alvo_y[ok])
            alvo_x = _filtro_capcut(alvo_x, fps, seguir_s)
            if ok.any():
                alvo_y = _filtro_capcut(alvo_y, fps, seguir_s)
        for j, i in enumerate(range(f0, f1)):
            x, y, w, h = saida[i]
            # 22/10/2026 (Flow com Rubinho): [t0, t1, cx, largura, topo] também aproxima ANTES de esconder as marcas.
            # Na mesa aberta o Ricardinho senta do lado do logo do Flow e o esconder empurrava a câmera para o Rubinho.
            if len(zoom) == 2:
                w, y = zoom
                h = w * saida[i][3] / saida[i][2]
                if not np.isnan(alvo_y[j]):
                    y = float(np.clip(alvo_y[j] - h * editar.ALTURA_OLHOS, 0, sh - h))
            saida[i] = (min(max(alvo_x[j] - w / 2, 0), sw - w), y, w, h)
    return saida


def seguir_quadro_a_quadro(caixas, rostos, limites, fps, sw, sh, log):
    """18/11/2026, 3º pedido ("pelo amor de Deus, deixe mais rápido"): no CapCut a câmera segue a cabeça em TUDO,
    quadro a quadro: para os lados, para cima/baixo (2x mais que a nossa, medido) e aproxima/afasta quando a pessoa
    chega para a frente ou para trás (~20 "saltos" de enquadramento por minuto). Aqui, em cada cena, a pessoa que a câmera
    já escolheu (quem fala) é seguida quadro a quadro: posição com SEGUIR_S e zoom (tamanho do rosto) com 0,2 s."""
    saida = list(caixas)
    prop = caixas[0][2] / caixas[0][3] if caixas else 1080 / 1216
    for a, b in zip(limites[:-1], limites[1:]):
        if b - a < 4:
            continue
        cx = np.full(b - a, np.nan)
        cy = np.full(b - a, np.nan)
        fh = np.full(b - a, np.nan)
        for j, i in enumerate(range(a, min(b, len(saida)))):
            x, y, w, h = saida[i]
            mx, my = x + w / 2, y + h * editar.ALTURA_OLHOS
            perto = [r for r in (rostos[i] if i < len(rostos) else [])
                     if abs(r["cx"] - mx) < 0.35 * w and abs(r["cy"] - my) < 0.35 * h]
            if perto:
                r = min(perto, key=lambda r: abs(r["cx"] - mx) + abs(r["cy"] - my))
                cx[j], cy[j], fh[j] = r["cx"], r["cy"], r["fh"]
        ok = ~np.isnan(cx)
        if ok.sum() < max(3, 0.3 * (b - a)):
            continue
        idx = np.arange(b - a)
        cx, cy, fh = (np.interp(idx, idx[ok], v[ok]) for v in (cx, cy, fh))
        cx = _filtro_capcut(cx, fps, SEGUIR_S)
        cy = _filtro_capcut(cy, fps, SEGUIR_S)
        fh = _filtro_capcut(fh, fps, 0.2)
        for j, i in enumerate(range(a, min(b, len(saida)))):
            # até 88% da altura do vídeo: sobra espaço para a câmera subir e descer junto com a cabeça (no close bem
            # fechado ela usava a altura inteira e ficava parada na vertical)
            alt = float(np.clip(fh[j] * editar.ZOOM_ROSTO, sh * 0.55, sh * 0.88))
            w = alt * prop
            saida[i] = (float(np.clip(cx[j] - w / 2, 0, sw - w)), float(np.clip(cy[j] - alt * editar.ALTURA_OLHOS, 0, sh - alt)), w, alt)
    log.append("câmera do jeito CapCut: seguindo a cabeça quadro a quadro (lados, cima/baixo e zoom)")
    return saida


def _filtro_capcut(v, fps, seg):
    """Tira só a tremedeira do detector (mediana de 3 quadros) e suaviza bem pouco (seg segundos): a câmera segue a
    cabeça rápido, como o rastreio do CapCut."""
    v = np.asarray(v, float)
    if len(v) >= 3:
        m = v.copy()
        m[1:-1] = np.median(np.stack([v[:-2], v[1:-1], v[2:]]), axis=0)
        v = m
    sig = max(0.3, seg * fps)
    raio = max(1, int(round(sig * 2.5)))
    ker = np.exp(-0.5 * (np.arange(-raio, raio + 1) / sig) ** 2)
    return np.convolve(np.pad(v, raio, mode="edge"), ker / ker.sum(), mode="valid")


def so_cena_aberta(quadros, rostos, limites, sh):
    """26/11/2026 (cortes 9 e 10 do ep. 1 Flow: o "recorte" da mesa passou do fim da cena aberta e pegou um close, a câmera
    ficou na PAREDE): o recorte com x fixo só vale nos quadros de CENA ABERTA (rostos pequenos). Cena de close (rosto grande)
    ou sem rosto fica com a câmera automática, mesmo que o t0/t1 escrito passe um pouco do limite da cena."""
    if rostos is None or not limites:
        return set(quadros), []
    ok, pulados = set(), []
    for a, b in zip(limites, limites[1:]):
        dentro = [i for i in quadros if a <= i < b]
        if not dentro:
            continue
        maiores = [max(r["fh"] for r in rostos[i]) for i in range(a, min(b, len(rostos)), 3) if rostos[i]]
        amostras = len(range(a, min(b, len(rostos)), 3))
        # 26/11/2026: cena SEM rosto quase nenhum (telão/arte do programa com a foto do carro) também aceita o recorte
        # com x fixo (antes era pulada e a câmera ficava no quadradinho das pessoas, ep. 1 corte 15)
        if (maiores and float(np.median(maiores)) < 0.25 * sh) or len(maiores) < 0.4 * max(1, amostras):
            ok.update(dentro)
        else:
            pulados.append((a, b))
    return ok, pulados


def recorte_manual(caixas, ajustes, fps, sw, rostos=None, limites=None, sh=1080, log=None):
    """ "recorte": [[t0, t1, largura, topo]] no corte (segundos do vídeo final): aproxima/sobe à mão.
    24/11/2026 (ep. 3, corte 39: "eles mostram o carro no telão, mas a câmera fica na pessoa"): 5º número opcional = centro x
    FIXO (x do vídeo original). Vale por cima de tudo (rastreio, "esconder"): escolher largura/topo que não peguem a marca.
    26/11/2026: com x fixo, só nos quadros de cena aberta (so_cena_aberta)."""
    saida = list(caixas)
    for t0, t1, larg, topo, *fixo in ajustes:
        quadros = range(max(0, int(t0 * fps)), min(len(saida), int(t1 * fps) + 1))
        if fixo:
            vale, pulados = so_cena_aberta(list(quadros), rostos, limites, sh)
            for a, b in pulados:
                if log is not None:
                    log.append(f"recorte {t0}-{t1} s: pulei {a / fps:.1f}-{b / fps:.1f} s (é close, não cena aberta)")
            quadros = [i for i in quadros if i in vale]
        for i in quadros:
            x, y, w, h = saida[i]
            cx = float(fixo[0]) if fixo else x + w / 2
            saida[i] = (min(max(cx - larg / 2, 0), sw - larg), topo, larg, larg * h / w)
    return saida


PROIBIDOS = {"impacto", "placa", "carimbo"}  # 20/10/2026: ele não gosta (o Remotion também ignora, motion/src/tempo.ts)
SAIDA = 0.35   # quanto tempo o efeito leva para sumir depois da palavra "fim_idx"
FOLGA = 0.2    # tela limpa entre um efeito e o próximo


def um_por_vez(lista, palavras, dur):
    """20/10/2026: UM efeito na tela por vez. Se um efeito ainda está na tela quando o próximo entra, o
    de antes sai mais cedo (o "fim_idx" volta para a última palavra que dá tempo de ele sumir); se assim ele ficaria
    menos de 1,2 s na tela, sai inteiro. O log diz o que mudou (o Claude acerta o efeitos.json no próximo ajuste)."""
    def a(i):
        return dur + 1 if i is None or i < 0 else palavras[min(int(i), len(palavras) - 1)]["a"]

    def comeco(e):
        idxs = [e.get("idx"), (e.get("esq") or {}).get("idx"), (e.get("dir") or {}).get("idx")]
        idxs += [x.get("idx") for x in (e.get("itens") or [])[:1]]
        idxs = [i for i in idxs if isinstance(i, (int, float)) and i >= 0]
        extra = 0.4 if e.get("tipo") == "cartoes" else 0.05
        return (min(a(i) for i in idxs) - extra) if idxs else 0.0, (min(idxs) if idxs else 0)

    def fim(e):
        # 18/11/2026: foto/vídeo do jeito CapCut ("midia") sai num corte seco, sem animação de saída
        return a(e.get("fim_idx", -1)) + (0.0 if e.get("tipo") == "midia" else SAIDA)

    lista = [e for e in lista if e.get("tipo") not in PROIBIDOS]
    # 20/10/2026: número sempre redondo, sem "~"
    for e in lista:
        for campo in ("prefixo", "sufixo", "texto", "valor", "rotulo"):
            if isinstance(e.get(campo), str) and "~" in e[campo]:
                e[campo] = e[campo].replace("~", "").strip() if campo != "sufixo" else e[campo].replace("~", "")
    lista.sort(key=lambda e: comeco(e)[0])
    saida = []
    for k, e in enumerate(lista):
        prox = next((comeco(x)[0] for x in lista[k + 1:]), None)
        ini, i0 = comeco(e)
        # 18/11/2026: no CapCut ele punha uma foto atrás da outra (2-3 seguidas no gancho): mídia seguida de mídia pode
        # encostar (a próxima entra no lugar da anterior, corte seco), só não pode passar por cima
        seguida = e.get("tipo") == "midia" and k + 1 < len(lista) and lista[k + 1].get("tipo") == "midia"
        # 18/11/2026: par LADO A LADO (a 1ª tem "lado_idx", a 2ª "lado": "dir"): as duas ficam juntas na tela
        par = seguida and e.get("lado_idx") is not None and lista[k + 1].get("lado") == "dir"
        # 24/11/2026: GRUPO de fotos que vão se somando na tela (Audi, depois BMW, depois Mercedes, todas juntas)
        par = par or (seguida and e.get("grupo") is not None and lista[k + 1].get("grupo") == e.get("grupo"))
        if par or (seguida and prox is not None and fim(e) <= prox + 0.05):
            saida.append(e)
            continue
        if prox is not None and fim(e) > prox - FOLGA:
            limite = prox - FOLGA - SAIDA
            j = max((j for j in range(i0 + 1, len(palavras)) if palavras[j]["a"] <= limite), default=None)
            if j is None or palavras[j]["a"] - ini < 1.2:
                print(f"  um por vez: tirei o '{e['tipo']}' ({ini:.1f} s), não cabia antes do próximo efeito", flush=True)
                continue
            print(f"  um por vez: '{e['tipo']}' ({ini:.1f} s) sai mais cedo (fim_idx {e.get('fim_idx')} -> {j}) "
                  f"para não ficar em cima do próximo ({prox:.1f} s)", flush=True)
            e = dict(e, fim_idx=j)
        saida.append(e)
    return saida


def chave_camera(plano, corte, pasta):
    """Tudo o que muda a câmera/base.mp4: se nada disso mudou, o rastreio guardado vale (01/12/2026)."""
    import hashlib
    import selos
    codigo = [APP / "preparar_motion.py", APP / "quem_fala.py", APP / "telao.py", EDITOR / "editar.py"]
    fotos_tela = [pasta / "imagens" / f for f in corte.get("telao_fotos", [])]
    partes = [selos.hash_camera(pasta, corte, plano), plano.get("telao"), corte.get("telao_fotos"),
              [(str(f), f.stat().st_size, f.stat().st_mtime) for f in codigo + fotos_tela if f.exists()]]
    return hashlib.sha1(json.dumps(partes, sort_keys=True, ensure_ascii=False, default=str).encode()).hexdigest()[:16]


def preparar_camera(plano, corte, ep, pasta, pm, pub, vel, palavras):
    """A parte DEMORADA (~2 min): junta os trechos (base.mp4), segue o rosto, acha quem fala e monta a câmera.
    Devolve os "dados" do Remotion e anota as cenas abertas (camera_info.json, usado pelo selo)."""
    print("juntando os trechos (base.mp4) ...", flush=True)
    base = pub / "base.mp4"
    montar_base(plano["video"], corte["trechos"], vel, str(base))
    dur = duracao(str(base))
    print("rastreio do rosto ...", flush=True)
    sw, sh, fps, _ = editar.info_video(str(base))
    # 18/11/2026: ele APROVOU o jeito CapCut ("pode aplicar"): é o PADRÃO de todo corte novo. Só sai com "capcut": false
    # no plano.json ou no corte.
    capcut = plano.get("capcut", True) is not False and corte.get("capcut", True) is not False
    if capcut:
        # 18/11/2026. Medido nos 82
        # cortes dele (256-337, .analise_capcut/): rosto no meio (x 0,48-0,52), centro do rosto a ~31% do alto da faixa,
        # rosto = ~34% da altura da faixa, a câmera segue quase sem atraso mas "pela metade" (ganho ~0,5, tau ~0,4 s).
        # Aqui: rosto a 33% (um pouco mais de espaço em cima: nunca cortar a cabeça), zoom 2,95 e suavização de 0,15 s.
        editar.ZOOM_ROSTO = 2.95
        editar.ALTURA_OLHOS = 0.33
        # 18/11/2026, 2º pedido ("o rastreio era bem mais rápido, nesses dois está mais lento"): medido com a mesma régua,
        # 0,15 s deixava a câmera com ~40% da velocidade do CapCut; agora 0,05 s (+ filtro que só tira a tremedeira)
        editar.SUAVIZACAO = SEGUIR_S * fps
        import quem_fala as _qf
        _qf.SUAVE_S = SEGUIR_S
        print(f"  câmera do jeito CapCut: zoom {editar.ZOOM_ROSTO}, rosto a {editar.ALTURA_OLHOS:.0%} do alto, "
              f"suavização {editar.SUAVIZACAO:.1f} quadros", flush=True)
    # 30/11/2026: tela de foto do podcast (telao.py): a foto aparece inteira, sem a moldura/logo deles
    tela = set()
    if plano.get("telao"):
        import telao
        tela = telao.aplicar(str(base), plano["telao"], ep.pasta, fps, sw, sh,
                             [pasta / "imagens" / f for f in corte.get("telao_fotos", [])])
        if tela:
            print(f"  tela de foto do podcast: {len(tela) / fps:.1f} s mostrados com a foto inteira", flush=True)
    rostos, cenas = editar.analisar_rostos(str(base), 0.0, dur, sw, sh, fps)
    env = editar.envelope_audio(str(base), 0.0, dur, len(rostos), fps)
    forcar = [(int(a * fps), int(b * fps), lado) for a, b, lado in corte.get("camera", [])]
    caixas = editar.planejar_camera(rostos, cenas, sw, sh, env, forcar, None)
    # 20/10/2026: nas cenas com 2+ pessoas a câmera vai no rosto de quem fala pela VOZ
    # (quem_fala.py), não pelo movimento da boca naquele instante. A "camera" escrita à mão no corte vale por cima.
    print("quem está falando (pela voz) ...", flush=True)
    log_voz = []
    try:
        import quem_fala
        voz = quem_fala.voz_por_quadro(str(base), palavras, len(rostos), fps, maximo=int(plano.get("pessoas", 3)) + 1)
        alvos = quem_fala.alvos_da_camera(rostos, cenas, voz, env, fps, sh, log_voz)
        mao = set()
        for fa, fb, _ in forcar:
            mao.update(range(fa, fb + 1))
        for i, (cx, cy, fh) in alvos.items():
            if i in mao or i >= len(caixas):
                continue
            _, _, cw, ch = caixas[i]
            if capcut and fh > 0:
                # 18/11/2026: o zoom vem do rosto de QUEM FALA (na mesa, quem está longe ficava pequeno demais)
                novo = float(np.clip(fh * editar.ZOOM_ROSTO, sh * 0.55, sh))
                cw, ch = cw * novo / ch, novo
            caixas[i] = (float(np.clip(cx - cw / 2, 0, sw - cw)), float(np.clip(cy - ch * editar.ALTURA_OLHOS, 0, sh - ch)), cw, ch)
    except Exception as e:  # sem a voz fica o rastreio de antes (nunca para a geração)
        log_voz.append(f"não consegui separar as vozes ({e}): câmera pelo rastreio da boca")
    for linha in log_voz:
        print("  " + linha, flush=True)
    caixas = centrar_manual(caixas, corte.get("centro", []), fps, sw, rostos if capcut else None, sh, SEGUIR_S if capcut else 0.0)
    caixas = esconder_marcas(caixas, plano.get("esconder", []), sw)
    log = []
    trocas = trocas_de_cena(str(base), fps)
    caixas = alinhar_com_as_cenas(caixas, trocas, log)
    print("conferindo o queixo x legenda ...", flush=True)
    # cenas = as trocas de verdade; uma troca do rastreio que não está perto de nenhuma delas também conta
    extras = [int(c) for c in cenas if all(abs(int(c) - t) > 8 for t in trocas)]
    limites = sorted(set([0, *trocas, *extras, len(caixas)]))
    if capcut:
        # trocas de pessoa dentro da cena (a câmera pula de um para o outro) também separam os trechos
        pulos_cam = [i for i in range(1, len(caixas)) if abs((caixas[i][0] + caixas[i][2] / 2) - (caixas[i - 1][0] + caixas[i - 1][2] / 2)) > 0.15 * caixas[i][2]]
        caixas = seguir_quadro_a_quadro(caixas, rostos, sorted(set(limites + pulos_cam)), fps, sw, sh, log)
        caixas = esconder_marcas(caixas, plano.get("esconder", []), sw)
    achados = queixos(str(base), caixas, fps, sw, sh)
    caixas = proteger_legenda(caixas, limites, achados, sw, sh, log)
    # depois do proteger_legenda (ele encosta a câmera no fim do vídeo, onde fica a faixa de patrocinador)
    caixas = esconder_com_hora(caixas, plano.get("esconder", []), corte["trechos"], vel, fps, sw, sh)
    log_rec = []
    caixas = recorte_manual(caixas, corte.get("recorte", []), fps, sw, rostos, limites, sh, log_rec)
    for linha in log_rec:
        print("  " + linha, flush=True)
    menor = cenas_menores(caixas, limites, achados, log) if plano.get("video_menor") or plano.get("fechada_inteira") else []
    legenda_y = []
    if plano.get("fechada_inteira"):
        # 29/10/2026: na câmera
        # fechada mostra a ALTURA INTEIRA do vídeo (o mais afastado que a faixa permite), centrado no rosto
        largura = 1080 * sh / FAIXA_H
        # e a LEGENDA desce para baixo do pescoço nessas cenas: queixo da cena (2º mais baixo) na faixa com a altura inteira + ~120 px de pescoço
        for a0, b0 in menor:
            qs = sorted(q for f, (q, _) in achados.items() if a0 <= f < b0)
            if qs:
                queixo = FAIXA_Y + (qs[-2] if len(qs) > 1 else qs[-1]) * FAIXA_H / sh
                legenda_y.append([a0, b0, round(min(LEGENDA_MAX, max(LEGENDA_PADRAO, queixo + 120)))])
                log.append(f"cena {a0}-{b0}: legenda desce para y={legenda_y[-1][2]} (queixo em {queixo:.0f})")
        for a0, b0 in menor:
            for f in range(a0, min(b0, len(caixas))):
                x, y, w, h = caixas[f]
                cx = min(max(x + w / 2, largura / 2), sw - largura / 2)
                caixas[f] = (cx - largura / 2, 0.0, largura, float(sh))
        caixas = esconder_marcas(caixas, plano.get("esconder", []), sw)
        caixas = esconder_com_hora(caixas, plano.get("esconder", []), corte["trechos"], vel, fps, sw, sh)
        menor = []
    for linha in log:
        print("  " + linha, flush=True)
    for f in tela:  # por cima de tudo: câmera parada mostrando a foto inteira
        if f < len(caixas):
            import telao
            caixas[f] = (float((sw - telao.LARG_CAMERA) // 2), 0.0, float(telao.LARG_CAMERA), float(sh))

    grupos = editar.agrupar_legendas([dict(p) for p in palavras])
    # 27/10/2026: o agrupar_legendas do editar.py tira toda vírgula, até a do número ("0,25" virava "025",
    # "R$ 2,50" virava "R$ 250"). Devolve a vírgula decimal pela palavra original (mesmo início "a").
    decimais = {round(p["a"], 3): p["txt"] for p in palavras if re.search(r"\d,\d", p["txt"])}
    # 24/11/2026: o mesmo com o palavrão escondido ("p*ta" virava "PTA" na tela): devolve o asterisco.
    censurados = {round(p["a"], 3): p["txt"] for p in palavras if "*" in p["txt"]}
    for g in grupos:
        for x in g:
            orig = decimais.get(round(x["a"], 3))
            if orig:
                x["txt"] = re.sub(r"[^\w\-/.,%$ ]", "", orig).strip(".,; ").upper()
            orig = censurados.get(round(x["a"], 3))
            if orig:
                x["txt"] = re.sub(r"[^\w\-/.*%$ ]", "", orig).strip(".,; ").upper()
    dados = {
        "fps": fps, "dur": dur, "w": sw, "h": sh,
        "palavras": palavras,
        "grupos": [[{"txt": x["txt"], "a": round(x["a"], 3), "b": round(x["b"], 3), "fim": round(x["grupo_fim"], 3)}
                    for x in g] for g in grupos],
        "camera": [[round(float(v), 1) for v in c] for c in caixas],
        "menor": menor,
        "legenda_y": legenda_y,
        "menor_x": faixa_sem_marcas(plano.get("esconder", []), sw),
    }

    # 26/11/2026 (SELO da câmera, selo.py): cenas abertas do corte e quanto de cada uma tem "recorte" com x fixo.
    # O automático erra nessas cenas (pela aparência, criança no colo, parede): o selo só sai com todas cobertas.
    try:
        import selos
        cobertos = set(tela)
        for t0, t1, _l, _t, *fixo in corte.get("recorte", []):
            if fixo:
                cobertos.update(range(max(0, int(t0 * fps)), int(t1 * fps) + 1))
        if not plano.get("esconder"):  # o "centro" só vale sem "esconder" (manual §6)
            for t0, t1, *_ in corte.get("centro", []):
                cobertos.update(range(max(0, int(t0 * fps)), int(t1 * fps) + 1))
        abertas = []
        for a0, b0 in zip(limites, limites[1:]):
            if b0 - a0 < fps:  # cena de menos de 1 s
                continue
            maiores = [max(r["fh"] for r in rostos[i]) for i in range(a0, min(b0, len(rostos)), 3) if rostos[i]]
            amostras = len(range(a0, min(b0, len(rostos)), 3))
            aberta = len(maiores) and ((float(np.median(maiores)) < 0.25 * sh and
                sum(1 for i in range(a0, min(b0, len(rostos)), 3) if len(rostos[i]) >= 2) >= 0.3 * len(maiores))
                or float(np.median(maiores)) < 0.15 * sh)  # rosto minúsculo = mesa de longe ou quadradinho da arte
            # 26/11/2026 (furo achado no corte 15): telão/arte do programa (quase sem rosto ou só rostinhos no canto)
            # também precisa de "recorte" — o automático punha a câmera no quadradinho das pessoas
            sem_rosto = len(maiores) < 0.4 * max(1, amostras)
            if aberta or sem_rosto:
                tem = sum(1 for i in range(a0, b0) if i in cobertos) / (b0 - a0)
                abertas.append([round(a0 / fps, 2), round(b0 / fps, 2), round(tem, 2)])
        duvidas = [x for x in log_voz if "sem certeza" in x or "precisa do" in x or "pela aparência" in x]
        (pm / "camera_info.json").write_text(json.dumps({
            "hash": selos.hash_camera(pasta, corte, plano), "abertas": abertas, "duvidas": duvidas,
        }, ensure_ascii=False, indent=1), encoding="utf-8")
        for a0, b0, tem in abertas:
            if tem < 0.85:
                print(f"  CENA ABERTA sem recorte: {a0:.1f}-{b0:.1f} s (coberto {tem:.0%}) — o selo não sai sem \"recorte\"", flush=True)
    except Exception as e:  # nunca para a geração por causa da anotação
        print(f"  (não consegui anotar as cenas abertas: {e})", flush=True)
    return dados


def main():
    plano_arq, cid = sys.argv[1], int(sys.argv[2])
    plano = json.loads(Path(plano_arq).read_text(encoding="utf-8"))
    ep = Episodio(Path(plano_arq).parent.name)
    corte = ep.corte(cid, plano)
    pasta = ep.pasta_corte(corte)
    pm = ep.pasta_motion(corte)
    pub = pm / "public"
    (pub / "fotos").mkdir(parents=True, exist_ok=True)
    vel = float(corte.get("velocidade", 1.0))

    # as palavras: a legenda.json do app (corrigida pelo Claude e sincronizada) no tempo do vídeo acelerado.
    # Mesma ordem e mesmos índices da legenda.json: é por eles que o efeitos.json diz em que palavra cada efeito entra.
    legenda = json.loads((pasta / "legenda.json").read_text(encoding="utf-8"))
    palavras = [{"txt": p["txt"], "a": round(float(p["a"]) / vel, 3), "b": round(float(p["b"]) / vel, 3)} for p in legenda]

    # 01/12/2026: a câmera era rastreada 2 vezes por corte
    # (no selo.py --preparar e de novo na geração do app), ~2 min cada. Agora fica guardada em camera_cache.json e só é
    # feita de novo se mudar algo que mexe na câmera (trechos, velocidade, recorte, centro, camera, legenda, esconder,
    # telão, o próprio código) ou se o base.mp4 mudar.
    base = pub / "base.mp4"
    cache_arq = pm / "camera_cache.json"
    chave = chave_camera(plano, corte, pasta)
    dados = None
    try:
        guardado = json.loads(cache_arq.read_text(encoding="utf-8"))
        if guardado.get("chave") == chave and base.is_file() and base.stat().st_size == guardado.get("base_tam"):
            dados = guardado["dados"]
            print("câmera já preparada com o corte como está agora: reaproveitando (sem rastrear de novo)", flush=True)
            info = json.loads((pm / "camera_info.json").read_text(encoding="utf-8"))
            for a0, b0, tem in info.get("abertas", []):
                if tem < 0.85:
                    print(f"  CENA ABERTA sem recorte: {a0:.1f}-{b0:.1f} s (coberto {tem:.0%}) — o selo não sai sem \"recorte\"", flush=True)
    except (OSError, ValueError, KeyError):
        dados = dados if isinstance(dados, dict) else None
    if dados is None:
        cache_arq.unlink(missing_ok=True)
        dados = preparar_camera(plano, corte, ep, pasta, pm, pub, vel, palavras)
        cache_arq.write_text(json.dumps({"chave": chave, "base_tam": base.stat().st_size, "dados": dados},
                                        ensure_ascii=False), encoding="utf-8")
    dur = dados["dur"]


    # efeitos e capa (o Claude escreve); o layout é sempre "faixa" (aprovado no teste 14) e a cor vem do perfil
    efeitos = json.loads((pm / "efeitos.json").read_text(encoding="utf-8"))
    efeitos.setdefault("layout", "faixa")
    efeitos.setdefault("zoom_cortes", [])
    efeitos.setdefault("pulos", [])
    efeitos.setdefault("efeitos", [])
    efeitos["tema"] = ep.perfil
    capa_arq = pm / "capa.json"
    capa = json.loads(capa_arq.read_text(encoding="utf-8")) if capa_arq.exists() else None

    # fotos, sons e o granulado que os efeitos usam
    for foto in (pasta / "imagens").glob("*"):
        if foto.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp", ".mp4"):  # .mp4: vídeo baixado (22/10/2026)
            shutil.copy2(foto, pub / "fotos" / foto.name)
    if (pub / "sons").exists():
        shutil.rmtree(pub / "sons")
    shutil.copytree(MOTION / "public" / "sons", pub / "sons")
    shutil.copy2(MOTION / "public" / "grao.png", pub / "grao.png")

    # 20/10/2026: o formato do quadro ("prop") vem SEMPRE da própria
    # foto, nunca de um número escrito à mão (se estivesse errado, o carro saía cortado)
    from PIL import Image
    for e in efeitos["efeitos"]:
        foto = pub / "fotos" / str(e.get("foto") or "")
        if e.get("tipo") in ("foto", "midia") and e.get("foto") and foto.is_file():
            with Image.open(foto) as im:
                e["prop"] = round(im.width / im.height, 3)
        # 22/10/2026: vídeo baixado (Pixabay) no mesmo quadro da foto: formato pelo próprio vídeo, e o "inicio" nunca
        # deixa o vídeo acabar antes do efeito sair (regra: nunca repete, nunca passa do fim)
        video = pub / "fotos" / str(e.get("video") or "")
        if e.get("tipo") in ("foto", "midia") and e.get("video") and video.is_file():
            r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                                "stream=width,height:format=duration", "-of", "json", str(video)],
                               capture_output=True, text=True)
            info = json.loads(r.stdout or "{}")
            st = (info.get("streams") or [{}])[0]
            if st.get("width") and st.get("height"):
                e["prop"] = round(st["width"] / st["height"], 3)
            dur_v = float((info.get("format") or {}).get("duration") or 0)
            na_tela = palavras[min(int(e.get("fim_idx", 0)), len(palavras) - 1)]["a"] - palavras[min(int(e["idx"]), len(palavras) - 1)]["a"]
            if dur_v:
                e["inicio"] = round(max(0.0, min(float(e.get("inicio", 0)), dur_v - na_tela - 0.3)), 2)

    efeitos["efeitos"] = um_por_vez(efeitos["efeitos"], palavras, dur)

    props = {"dados": dados, "efeitos": efeitos}
    if capa:
        props["capa"] = capa
    (pm / "props.json").write_text(json.dumps(props, ensure_ascii=False), encoding="utf-8")
    # pulos da câmera (a conferência do queixo olha também esses momentos): 2 pulos de 0,42 s cada
    pulos = [palavras[i]["a"] for i in efeitos["pulos"] if i < len(palavras)]
    (pm / "pulos.txt").write_text(",".join(f"{t:.2f}-{t + 0.84:.2f}" for t in pulos), encoding="utf-8")
    print(f"pronto: {len(palavras)} palavras, {len(dados['grupos'])} legendas, {len(dados['camera'])} quadros, "
          f"{len(efeitos['efeitos'])} efeitos, {dur:.1f} s", flush=True)


if __name__ == "__main__":
    main()
