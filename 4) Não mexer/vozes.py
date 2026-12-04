"""
Reconhece QUEM esta falando pela VOZ (modelo SpeechBrain ECAPA em modelos/voz) para a camera
acertar a pessoa nas cenas de duas pessoas (Bola a esquerda, Carioca a direita).

Por que: no podcast os dois apresentadores aparecem sempre juntos na mesma camera, e o Bola
fica com a mao na boca/queixo; so pela boca o rastreio errava (usuario reclamou varias vezes).

Como funciona (uma vez por video longo, ~5 min):
  1. separa a voz em grupos (um por pessoa) a cada 0,5 s;
  2. o grupo que quase nao aparece nas cenas de duas pessoas e o convidado (ex.: Boris);
  3. dos outros dois, o que fala quando a boca da DIREITA mexe mais vira "dir", o outro "esq"
     (somando o episodio inteiro, entao a mao na boca de um deles nao atrapalha).
Gera <pasta do plano>/vozes.json, que o editar.py usa sozinho se existir.

Uso: python vozes.py <plano.json> [numero de pessoas, padrao 3]
"""
import json
import os
import subprocess
import sys
import tempfile
import wave

import cv2
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
MODELO_VOZ = os.path.join(AQUI, "modelos", "voz")
MODELO_YUNET = os.path.join(AQUI, "modelos", "face_detection_yunet.onnx")
JANELA, PASSO = 1.5, 0.5   # segundos


def audio(video):
    with tempfile.TemporaryDirectory() as tmp:
        arq = os.path.join(tmp, "a.wav")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", video, "-ac", "1", "-ar", "16000", arq], check=True)
        with wave.open(arq) as w:
            return np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768


def assinaturas_de_voz(x):
    import torch
    from speechbrain.inference.speaker import EncoderClassifier
    m = EncoderClassifier.from_hparams(source=MODELO_VOZ, savedir=MODELO_VOZ, run_opts={"device": "cpu"})
    win, hop = int(JANELA * 16000), int(PASSO * 16000)
    ini = list(range(0, max(1, len(x) - win), hop))
    T = np.array([(s + win / 2) / 16000 for s in ini])
    E = np.array([np.sqrt(np.mean(x[s:s + win] ** 2)) for s in ini])
    Z = []
    with torch.inference_mode():
        for i in range(0, len(ini), 32):
            b = torch.from_numpy(np.stack([x[s:s + win] for s in ini[i:i + 32]]))
            Z.append(m.encode_batch(b).squeeze(1).numpy())
    Z = np.concatenate(Z)
    Z /= np.linalg.norm(Z, axis=1, keepdims=True)
    return T, E, Z


def agrupar(Z, k, seed=0):
    rng = np.random.default_rng(seed)
    melhor = None
    with np.errstate(all="ignore"):
        for _ in range(20):
            C = Z[rng.choice(len(Z), k, replace=False)]
            for _ in range(100):
                lab = np.argmax(Z @ C.T, 1)
                C = np.array([Z[lab == j].mean(0) if np.any(lab == j) else C[j] for j in range(k)])
                C /= np.linalg.norm(C, axis=1, keepdims=True)
            sc = np.sum(np.max(Z @ C.T, 1))
            if melhor is None or sc > melhor[0]:
                melhor = (sc, C)
    return melhor[1]


def bocas_na_dupla(video):
    """Para cada ~0,1 s: se a cena tem exatamente duas pessoas, quanto mexe a boca de cada uma."""
    y = cv2.FaceDetectorYN.create(MODELO_YUNET, "", (960, 540), 0.7)
    cap = cv2.VideoCapture(video)
    fps = cap.get(cv2.CAP_PROP_FPS)
    passo = max(1, int(round(fps / 10)))
    ant, reg, i = {}, [], 0
    while cap.grab():
        if i % passo == 0:
            ok, f = cap.retrieve()
            f = cv2.resize(f, (960, 540))
            g = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY).astype(np.float32)
            _, d = y.detect(f)
            rostos = [] if d is None else [r for r in d if r[3] > 60]
            # so rostos grandes e parecidos (dupla); boneco/TV ficam de fora
            if len(rostos) >= 2:
                hmax = max(r[3] for r in rostos)
                rostos = [r for r in rostos if r[3] >= 0.6 * hmax]
            linha = {"t": i / fps, "dupla": len(rostos) == 2}
            if len(rostos) == 2:
                for r in rostos:
                    lado = "esq" if r[0] + r[2] / 2 < 480 else "dir"
                    cx, cy = (r[10] + r[12]) / 2, (r[11] + r[13]) / 2
                    mw, mh = max(12, abs(r[12] - r[10]) * 1.6), r[3] * 0.32
                    p = g[max(0, int(cy - mh * 0.45)):int(cy + mh * 0.75), max(0, int(cx - mw / 2)):int(cx + mw / 2)]
                    if p.size == 0:
                        continue
                    p = cv2.resize(p, (24, 16))
                    if lado in ant and ant[lado][0] == i - passo:
                        linha[lado] = float(np.mean(np.abs(p - ant[lado][1])) / (np.mean(p) + 1))
                    ant[lado] = (i, p)
            reg.append(linha)
        i += 1
    return reg


def main():
    plano_arq = sys.argv[1]
    k = int(sys.argv[2]) if len(sys.argv) > 2 else 3
    plano = json.load(open(plano_arq))
    video = plano["video"]
    print("ouvindo as vozes...")
    T, E, Z = assinaturas_de_voz(audio(video))
    fala = E > np.percentile(E, 20)
    C = agrupar(Z[fala], k)
    S = Z @ C.T
    lab = np.argmax(S, 1)
    ordenado = np.sort(S, 1)
    margem = ordenado[:, -1] - ordenado[:, -2]
    print("olhando as bocas nas cenas de duas pessoas...")
    B = bocas_na_dupla(video)
    bt = np.array([b["t"] for b in B])
    dupla = np.array([b["dupla"] for b in B])
    esq = np.array([b.get("esq", np.nan) for b in B])
    dir_ = np.array([b.get("dir", np.nan) for b in B])
    ok = ~np.isnan(esq) & ~np.isnan(dir_)
    esqn, dirn = esq / np.nanmedian(esq), dir_ / np.nanmedian(dir_)
    grupos = []
    for j in range(k):
        ts = T[fala & (lab == j)]
        em_dupla = np.mean([dupla[np.argmin(abs(bt - t))] for t in ts]) if len(ts) else 0
        vals = []
        for t in ts:
            sel = ok & (abs(bt - t) <= JANELA / 2)
            if sel.sum() >= 8:
                vals.append(np.mean(dirn[sel]) - np.mean(esqn[sel]))
        grupos.append({"grupo": j, "janelas": int(len(ts)), "em_dupla": float(em_dupla),
                       "dir_menos_esq": float(np.mean(vals)) if vals else 0.0})
    # convidado = quem menos fala durante as cenas de duas pessoas; os dois que sobram sao
    # os apresentadores (o mais "direita" vira dir)
    por_dupla = sorted(grupos, key=lambda g: g["em_dupla"])
    lado = {g["grupo"]: "conv" for g in por_dupla[:k - 2]}
    apres = sorted(por_dupla[k - 2:], key=lambda g: g["dir_menos_esq"])
    lado[apres[0]["grupo"]], lado[apres[-1]["grupo"]] = "esq", "dir"
    for g in grupos:
        g["lado"] = lado[g["grupo"]]
        print(f"  voz {g['grupo']}: {g['lado']:4s} janelas={g['janelas']:4d} em cena dupla={g['em_dupla']*100:3.0f}% "
              f"boca dir-esq={g['dir_menos_esq']:+.2f}")
    # suaviza (rotulo da maioria em 3 janelas) e marca as incertas
    rot = [lado[l] if (f and m > 0.05) else None for l, f, m in zip(lab, fala, margem)]
    suave = []
    for i in range(len(rot)):
        viz = [r for r in rot[max(0, i - 1):i + 2] if r]
        suave.append(max(set(viz), key=viz.count) if viz else None)
    out = {"passo": PASSO, "janela": JANELA, "t": [round(float(t), 3) for t in T], "lado": suave,
           "grupos": grupos}
    destino = os.path.join(os.path.dirname(os.path.abspath(plano_arq)), "vozes.json")
    json.dump(out, open(destino, "w"))
    print(f"pronto: {destino}")


if __name__ == "__main__":
    main()
