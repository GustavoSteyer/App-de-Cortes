"""
QUEM ESTÁ FALANDO, PELA VOZ (20/10/2026). Usado pelo preparar_motion.py (Python do editor).

Pedido dele: "a câmera em vez de ficar na pessoa que está falando fica na pessoa errada, por exemplo a pessoa vai
tomar alguma coisa ou mexer no celular... arrume isso de um jeito definitivo". O rastreio do editar.py escolhe quem
fala pelo MOVIMENTO da boca naquele instante, então quem bebe um refri, mexe no celular ou ri com a mão no rosto
"ganhava" a câmera.

Agora:
  1. a voz do corte é separada em pessoas (modelo de voz ECAPA do editor, `4) Não mexer/modelos/voz`), em janelas
     de 1,5 s só onde tem palavra na legenda;
  2. em cada cena com 2 ou mais pessoas, cada VOZ vira um ROSTO olhando a cena INTEIRA: o rosto cuja boca mexe
     junto com aquela voz (e fica parada quando é a outra voz). Beber/mexer no celular por alguns segundos não
     muda a soma da cena toda;
  3. a câmera vai no dono da voz que está falando (trocas curtas, "é", "sim", "hum", não mexem a câmera).
  4. CENA ABERTA (mesa, 3+ pessoas ou rosto pequeno): não chuta. O Claude olha (conferir_camera.py) e põe
     "centro": [[t0, t1, x]] no corte.
Sai {quadro: (cx, cy)} = onde fica o rosto de quem fala; a "camera"/"centro" escritos à mão valem por cima.
"""
import os
import subprocess

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
MODELO_VOZ = os.path.join(AQUI, "4) Não mexer", "modelos", "voz")
JANELA, PASSO = 1.5, 0.25          # segundos
MESMA_VOZ = 0.50                   # parecença (cosseno) mínima para duas janelas serem da mesma pessoa
FALA_MIN_CENA = 1.2                # segundos de fala de uma voz na cena para saber de quem ela é
TROCA_MIN = 0.8                    # fala mais curta que isso não leva a câmera (resposta curta, risada)
ABERTA_FH = 0.2                    # rosto menor que 20% da altura = cena aberta (o Claude confere à mão)
SUAVE_S = None                     # 18/11/2026: o preparar_motion põe 0,15 s no jeito CapCut (None = 2,5 quadros, como antes)


def _audio(video):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", video, "-vn", "-ac", "1", "-ar", "16000", "-f", "s16le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768


def _assinaturas(x, centros):
    import torch
    try:
        torch.backends.nnpack.set_flags(False)  # NNPACK deixa o torch ~40x mais lento neste Mac (CLAUDE.md)
    except Exception:
        pass
    from speechbrain.inference.speaker import EncoderClassifier
    m = EncoderClassifier.from_hparams(source=MODELO_VOZ, savedir=MODELO_VOZ, run_opts={"device": "cpu"})
    win = int(JANELA * 16000)
    blocos = []
    for c in centros:
        s = int(max(0, min(len(x) - win, c * 16000 - win / 2)))
        blocos.append(np.pad(x[s:s + win], (0, max(0, win - len(x[s:s + win])))))
    Z = []
    with torch.inference_mode():
        for i in range(0, len(blocos), 32):
            Z.append(m.encode_batch(torch.from_numpy(np.stack(blocos[i:i + 32]))).squeeze(1).numpy())
    Z = np.concatenate(Z)
    return Z / np.linalg.norm(Z, axis=1, keepdims=True)


def _agrupar(Z, maximo):
    """Agrupamento por média (cosseno): junta os grupos mais parecidos até a parecença cair de MESMA_VOZ."""
    grupos = [[i] for i in range(len(Z))]
    C = Z.copy()
    while len(grupos) > 1:
        S = C @ C.T
        np.fill_diagonal(S, -2)
        a, b = np.unravel_index(np.argmax(S), S.shape)
        if S[a, b] < MESMA_VOZ and len(grupos) <= maximo:
            break
        a, b = min(a, b), max(a, b)
        grupos[a] += grupos.pop(b)
        c = Z[grupos[a]].mean(0)
        C[a] = c / np.linalg.norm(c)
        C = np.delete(C, b, 0)
    lab = np.zeros(len(Z), int)
    for k, g in enumerate(grupos):
        lab[g] = k
    # grupo minúsculo (tosse, risada, ruído): vai para o grupo mais parecido
    tam = np.bincount(lab, minlength=len(grupos))
    for k in np.where(tam < 3)[0]:
        if len(grupos) > 1:
            outros = [j for j in range(len(grupos)) if j != k and tam[j] >= 3]
            if outros:
                alvo = max(outros, key=lambda j: float(C[k] @ C[j]))
                lab[lab == k] = alvo
    _, lab = np.unique(lab, return_inverse=True)
    return lab


def voz_por_quadro(video, palavras, n_quadros, fps, maximo=4):
    """Para cada quadro: o número da voz que está falando (ou -1 = ninguém)."""
    x = _audio(video)
    dur = len(x) / 16000
    fala = np.zeros(int(dur / PASSO) + 1, bool)
    for p in palavras:
        fala[int(p["a"] / PASSO):int(p["b"] / PASSO) + 1] = True
    centros = [k * PASSO for k in np.where(fala)[0] if k * PASSO <= dur]
    if len(centros) < 6:
        return np.full(n_quadros, -1)
    Z = _assinaturas(x, centros)
    lab = _agrupar(Z, maximo)
    # suaviza (mediana de 5 janelas = 1,25 s): uma janela trocada no meio da fala é erro
    lab_s = lab.copy()
    for i in range(len(lab)):
        viz = lab[max(0, i - 2):i + 3]
        lab_s[i] = np.bincount(viz).argmax()
    voz = np.full(n_quadros, -1)
    cent = np.array(centros)
    for p in palavras:
        for f in range(int(p["a"] * fps), min(n_quadros, int(p["b"] * fps) + 1)):
            voz[f] = lab_s[int(np.argmin(np.abs(cent - f / fps)))]
    # preenche os buraquinhos entre palavras da MESMA voz (até 0,6 s)
    ult, ult_f = -1, -10**9
    for f in range(n_quadros):
        if voz[f] >= 0:
            if voz[f] == ult and 0 < f - ult_f <= 0.6 * fps:
                voz[ult_f:f] = ult
            ult, ult_f = voz[f], f
    return voz


def _mexe_boca(p, a, b):
    """Quanto a boca da pessoa mexe em cada quadro da cena (mesma conta do editar.py)."""
    d = np.zeros(b - a)
    ant = None
    for j, i in enumerate(range(a, b)):
        r = p["frames"].get(i)
        if r is not None and ant is not None:
            v = 0.0
            if r.get("boca") is not None and ant.get("boca") is not None:
                v = np.mean(np.abs(r["boca"] - ant["boca"]))
                if r.get("olhos") is not None and ant.get("olhos") is not None:
                    v -= 0.7 * np.mean(np.abs(r["olhos"] - ant["olhos"]))
            if not np.isnan(r.get("jaw", np.nan)) and not np.isnan(ant.get("jaw", np.nan)):
                v += 40 * abs(r["jaw"] - ant["jaw"])
            d[j] = max(v, 0.0)
        ant = r
    ref = np.median(d[d > 0]) if np.any(d > 0) else 1.0
    return np.clip(d / (ref + 1e-6), 0, 4)


def _suave(x, k):
    k = max(1, min(k, len(x)))
    return np.convolve(x, np.ones(k) / k, mode="same")


def _pessoas(rostos, a, b):
    """As pessoas da cena pela posição do rosto. Mais solto que o pessoas_da_cena do editar.py: na cena ABERTA da
    mesa ele ficava só com o rosto maior (quem está mais perto da câmera) e a câmera ia nele, mesmo calado
    (corte 8 do episódio 3: o Igor bebendo refri enquanto o Alemão falava)."""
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
    pessoas = [p for p in pessoas if len(p["frames"]) >= 0.3 * (b - a)]
    if not pessoas:
        return []
    # rosto desenhado (TV, logo) quase nunca tem a boca lida; boneco da estante é bem menor que as pessoas
    pessoas = [p for p in pessoas if np.mean([not np.isnan(r["jaw"]) for r in p["frames"].values()]) >= 0.35] or pessoas
    tam = [np.median([r["fh"] for r in p["frames"].values()]) for p in pessoas]
    return [p for p, t in zip(pessoas, tam) if t >= 0.5 * max(tam)]


def _todas(rostos, a, b):
    """Todas as pessoas da cena (sem tirar quem tem o rosto menor: na mesa, quem está mais longe da câmera)."""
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
    pessoas = [p for p in pessoas if len(p["frames"]) >= 0.3 * (b - a)]
    # parado demais = boneco/logo/quadro na parede (pessoa de verdade sempre mexe um pouco)
    vivas = []
    for p in pessoas:
        fr = list(p["frames"].values())
        fh = np.median([r["fh"] for r in fr])
        if np.std([r["cx"] for r in fr]) + np.std([r["cy"] for r in fr]) > 0.02 * fh:
            vivas.append(p)
    return vivas or pessoas


def _aparencia(p):
    hs = [r["hist"] for r in p["frames"].values() if r.get("hist") is not None]
    if not hs:
        return None
    h = np.mean(hs, axis=0)
    return h / (h.sum() + 1e-9)


def _parecido(h1, h2):
    return float(np.sum(np.sqrt(np.clip(h1, 0, None) * np.clip(h2, 0, None))))  # 1 = igual


def aparencias_das_vozes(rostos, cenas, voz, env, fps, log):
    """18/11/2026 (solução definitiva de quem fala): como cada VOZ "parece" (cor do rosto, cabelo, barba, roupa),
    aprendido nas cenas de CLOSE de uma pessoa só em que a boca dela mexe junto com aquela voz. Na cena aberta da
    mesa o rosto é pequeno demais para ler a boca, mas a aparência continua a mesma: a câmera vai em quem parece com
    o dono da voz (no teste do câmbio do C4 a câmera ia nos dois da esquerda, um bebendo, enquanto o especialista de
    cabelo comprido falava à direita)."""
    ref = {}
    for a, b in zip(cenas[:-1], cenas[1:]):
        if b - a < fps:
            continue
        ps = _todas(rostos, a, b)
        if len(ps) != 1:
            continue
        p = ps[0]
        v = voz[a:b]
        falas = v[v >= 0]
        if len(falas) < 0.8 * fps:
            continue
        c = int(np.bincount(falas).argmax())
        if np.mean(falas == c) < 0.75:
            continue
        boca = _suave(_mexe_boca(p, a, b), 5)
        som = _suave(env[a:b] - np.median(env[a:b]), 5)
        com = np.array([i in p["frames"] for i in range(a, b)]) & (v == c)
        if com.sum() < 0.8 * fps:
            continue
        x, y = boca[com], som[com]
        corr = float(np.corrcoef(x, y)[0, 1]) if x.std() > 1e-6 and y.std() > 1e-6 else 0.0
        h = _aparencia(p)
        if h is None or corr < 0.1:  # a boca não acompanha a voz: é close de quem OUVE (não serve de modelo)
            continue
        ref.setdefault(c, []).append((h, int(com.sum()), corr))
    saida = {}
    for c, lst in ref.items():
        peso = np.array([n * max(cr, 0.05) for _, n, cr in lst])
        saida[c] = np.average([h for h, _, _ in lst], axis=0, weights=peso)
        log.append(f"aparência da voz {c}: aprendida em {len(lst)} close(s)")
    return saida


def _posicoes(alvos, pessoas, escolha, a, b, fps):
    """Grava em alvos[quadro] = (cx, cy, fh) o rosto escolhido (onde não foi achado, o quadro mais perto),
    suavizado sem atraso em cada trecho da mesma pessoa (na troca de pessoa a câmera corta seco)."""
    pos = np.zeros((b - a, 3))
    for j, i in enumerate(range(a, b)):
        p = pessoas[escolha[j]]
        r = p["frames"].get(i) or p["frames"][min(p["frames"], key=lambda f: abs(f - i))]
        pos[j] = (r["cx"], r["cy"], r["fh"])
    j = 0
    while j < len(pos):
        m = j
        while m < len(pos) and escolha[m] == escolha[j]:
            m += 1
        # 18/11/2026: suavização igual à dos cortes do CapCut dele (SUAVE_S segundos; antes 2,5 quadros fixos)
        sig = SUAVE_S * fps if SUAVE_S else 2.5
        raio = max(1, int(round(sig * 2.5)))
        for col in range(2):
            pad = np.pad(pos[j:m, col], raio, mode="edge")
            ker = np.exp(-0.5 * (np.arange(-raio, raio + 1) / sig) ** 2)
            pos[j:m, col] = np.convolve(pad, ker / ker.sum(), mode="valid")
        pos[j:m, 2] = np.median(pos[j:m, 2])  # tamanho do rosto fixo no trecho (o zoom não fica "respirando")
        j = m
    for j, i in enumerate(range(a, b)):
        alvos[i] = (float(pos[j, 0]), float(pos[j, 1]), float(pos[j, 2]))


def alvos_da_camera(rostos, cenas, voz, env, fps, sh, log):
    """{quadro: (cx, cy, fh)}: nas cenas com 2 ou mais pessoas, o rosto de quem está falando (pela voz).
    Cada voz vira o rosto cuja boca mexe junto com o SOM daquela voz na cena inteira (sílaba por sílaba): beber,
    mexer no celular ou rir com a mão no rosto não acompanha a fala e não ganha a câmera. Na cena ABERTA (rosto
    pequeno, 3+ pessoas) vale a APARÊNCIA aprendida nos closes de cada voz (18/11/2026)."""
    from itertools import permutations
    alvos = {}
    refs = aparencias_das_vozes(rostos, cenas, voz, env, fps, log)
    for a, b in zip(cenas[:-1], cenas[1:]):
        if b - a < 8:
            continue
        pessoas = _pessoas(rostos, a, b)
        todas = _todas(rostos, a, b)
        if len(todas) < 2:
            continue
        fh = max(np.median([r["fh"] for r in p["frames"].values()]) for p in todas)
        aberta = len(pessoas) >= 3 or len(todas) >= 3 or fh < ABERTA_FH * sh or len(todas) > len(pessoas)
        if aberta:
            # cena ABERTA: pela aparência de quem fala (aprendida nos closes)
            v = voz[a:b]
            mapa_ap, notas_txt = {}, []
            aps = [_aparencia(p) for p in todas]
            for c in [int(c) for c in np.unique(v) if c >= 0 and np.sum(v == c) >= FALA_MIN_CENA * fps]:
                if c not in refs:
                    continue
                sims = [(_parecido(h, refs[c]) if h is not None else 0.0) for h in aps]
                ordem = np.argsort(sims)[::-1]
                s1, s2 = sims[ordem[0]], (sims[ordem[1]] if len(ordem) > 1 else 0.0)
                notas_txt.append(f"voz {c}: x={todas[ordem[0]]['x']:.0f} ({s1:.2f} x {s2:.2f})")
                if s1 >= 0.55 and s1 - s2 >= 0.05:
                    mapa_ap[c] = int(ordem[0])
            if not mapa_ap:
                log.append(f"cena aberta {a / fps:.1f}-{b / fps:.1f} s ({len(todas)} pessoas): aparência sem certeza "
                           f"[{'; '.join(notas_txt)}]: precisa do \"centro\" (conferir_falante.py)")
                continue
            log.append(f"cena aberta {a / fps:.1f}-{b / fps:.1f} s ({len(todas)} pessoas), pela aparência: {'; '.join(notas_txt)}")
            quem = [mapa_ap.get(int(c)) for c in v]
            atual = next((q for q in quem if q is not None), None)
            escolha, k = [], 0
            while k < len(quem):
                m = k
                while m < len(quem) and quem[m] == quem[k]:
                    m += 1
                if quem[k] is not None and quem[k] != atual and (m - k) >= TROCA_MIN * fps:
                    atual = quem[k]
                escolha += [atual] * (m - k)
                k = m
            _posicoes(alvos, todas, escolha, a, b, fps)
            continue
        if len(pessoas) < 2:
            continue
        if False:
            # cena ABERTA (mesa): rosto pequeno demais para saber pela boca quem fala; o Claude olha e põe
            # "centro" no corte (conferir_camera.py). Chutar aqui foi o que pôs a câmera no Igor bebendo.
            log.append(f"cena aberta {a / fps:.1f}-{b / fps:.1f} s ({len(pessoas)} pessoas): precisa do \"centro\" (conferir_camera.py)")
            continue
        v = voz[a:b]
        vozes = [c for c in np.unique(v) if c >= 0 and np.sum(v == c) >= FALA_MIN_CENA * fps]
        if not vozes:
            continue
        som = _suave(env[a:b] - np.median(env[a:b]), 5)
        nota = np.zeros((len(pessoas), len(vozes)))
        for k, p in enumerate(pessoas):
            boca = _suave(_mexe_boca(p, a, b), 5)
            visto = np.array([i in p["frames"] for i in range(a, b)])
            for j, c in enumerate(vozes):
                com = visto & (v == c)
                if com.sum() < 0.6 * fps:
                    nota[k, j] = -1
                    continue
                x, y = boca[com], som[com]
                corr = float(np.corrcoef(x, y)[0, 1]) if x.std() > 1e-6 and y.std() > 1e-6 else 0.0
                sem = visto & (v != c)
                contraste = x.mean() - (boca[sem].mean() if sem.sum() >= 0.6 * fps else x.mean())
                nota[k, j] = corr + 0.15 * np.clip(contraste, -2, 2)
        melhor, dono = -1e9, None
        for perm in permutations(range(len(pessoas)), min(len(pessoas), len(vozes))):
            s_ = sum(nota[perm[j], j] for j in range(len(perm)))
            if s_ > melhor:
                melhor, dono = s_, perm
        mapa = {}
        for j, c in enumerate(vozes[:len(dono)]):
            if nota[dono[j], j] > 0.05:
                mapa[int(c)] = dono[j]
        if not mapa:
            continue
        log.append(f"cena {a / fps:.1f}-{b / fps:.1f} s ({len(pessoas)} pessoas): " +
                   ", ".join(f"voz {c} = rosto em x={pessoas[k]['x']:.0f} (nota {nota[k, vozes.index(c)]:.2f})"
                             for c, k in mapa.items()))
        # quem fala em cada quadro; fala curta de outra voz (até TROCA_MIN) não troca a câmera
        quem = [mapa.get(int(c)) for c in v]
        # 18/11/2026: além da voz da cena inteira, confere CADA FALA (trecho seguido da mesma voz, ≥ 1 s): se outra
        # boca acompanha o som dessa fala bem melhor que a do dono da voz, a câmera vai nela só nessa fala (o agrupamento
        # de vozes às vezes junta duas pessoas parecidas, e aí a voz sozinha manda a câmera para o rosto errado).
        bocas = [_suave(_mexe_boca(p, a, b), 5) for p in pessoas]
        vistos = [np.array([i in p["frames"] for i in range(a, b)]) for p in pessoas]
        k0 = 0
        while k0 < len(v):
            k1 = k0
            while k1 < len(v) and v[k1] == v[k0]:
                k1 += 1
            c = int(v[k0])
            if c >= 0 and (k1 - k0) >= 1.0 * fps:
                notas = []
                for k in range(len(pessoas)):
                    vis = vistos[k][k0:k1]
                    if vis.sum() < 0.6 * (k1 - k0):
                        notas.append(-9.0)
                        continue
                    x, y = bocas[k][k0:k1][vis], som[k0:k1][vis]
                    corr = float(np.corrcoef(x, y)[0, 1]) if x.std() > 1e-6 and y.std() > 1e-6 else 0.0
                    fora = np.concatenate([bocas[k][:k0], bocas[k][k1:]])
                    notas.append(corr + 0.15 * np.clip(x.mean() - (fora.mean() if len(fora) else x.mean()), -2, 2))
                melhor = int(np.argmax(notas))
                dono = mapa.get(c)
                if dono is not None and melhor != dono and notas[melhor] > 0.2 and notas[melhor] - notas[dono] > 0.25:
                    log.append(f"  fala {(a + k0) / fps:.1f}-{(a + k1) / fps:.1f} s: a voz {c} era do rosto x={pessoas[dono]['x']:.0f}, "
                               f"mas a boca que acompanha é a do x={pessoas[melhor]['x']:.0f} ({notas[dono]:.2f} x {notas[melhor]:.2f}): câmera nele")
                    for j in range(k0, k1):
                        quem[j] = melhor
            k0 = k1
        atual = next((q for q in quem if q is not None), None)
        escolha, k = [], 0
        while k < len(quem):
            m = k
            while m < len(quem) and quem[m] == quem[k]:
                m += 1
            if quem[k] is not None and quem[k] != atual and (m - k) >= TROCA_MIN * fps:
                atual = quem[k]
            escolha += [atual] * (m - k)
            k = m
        _posicoes(alvos, pessoas, escolha, a, b, fps)
    return alvos
