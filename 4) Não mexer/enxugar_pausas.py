"""
Tira as pausas longas de dentro dos trechos de um corte (silencio de PAUSA_MIN ou mais
vira so MARGEM de cada lado), e diz quanto precisa acelerar para o corte ficar com a
duracao alvo. Nao corta nenhuma fala.

Uso: python enxugar_pausas.py <plano.json> <id> [<id> ...]
Mostra os trechos novos e a velocidade sugerida (use ajustar_trechos.py para aplicar).
"""
import json
import subprocess
import sys

import numpy as np

PAUSA_MIN = 0.5     # s de silencio para considerar pausa
MARGEM = 0.15       # s de silencio que fica de cada lado
ALVO = 64.0         # duracao alvo (s) - o usuario deixa os cortes com 1:03 a 1:05
VEL_MAX = 1.1       # aceleracao maxima (a mesma que ele usa no CapCut)


def energia(video, a, b):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{a:.3f}", "-i", video, "-t", f"{b - a:.3f}",
                          "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True).stdout
    x = np.frombuffer(raw, np.float32)
    return np.array([np.sqrt(np.mean(x[i:i + 160] ** 2)) for i in range(0, len(x) - 160, 160)])


def enxugar(video, trechos):
    novos = []
    for a, b in trechos:
        e = energia(video, a, b)
        if len(e) == 0:
            novos.append([a, b])
            continue
        lim = max(np.percentile(e, 90) * 0.08, 0.004)
        sil = np.convolve(e, np.ones(5) / 5, "same") < lim
        ini = a
        i = 0
        while i < len(sil):
            if sil[i]:
                j = i
                while j < len(sil) and sil[j]:
                    j += 1
                if (j - i) * 0.01 >= PAUSA_MIN and i > 0 and j < len(sil):
                    fim_fala = a + i * 0.01 + MARGEM
                    volta = a + j * 0.01 - MARGEM
                    novos.append([round(ini, 2), round(fim_fala, 2)])
                    ini = volta
                i = j
            else:
                i += 1
        novos.append([round(ini, 2), round(b, 2)])
    return novos


def main():
    plano = json.load(open(sys.argv[1]))
    for cid in map(int, sys.argv[2:]):
        c = next(x for x in plano["cortes"] if x["id"] == cid)
        antes = sum(b - a for a, b in c["trechos"])
        novos = enxugar(plano["video"], c["trechos"])
        dur = sum(b - a for a, b in novos)
        vel = round(min(max(dur / ALVO, 1.0), VEL_MAX), 3)
        print(json.dumps({"id": cid, "antes": round(antes, 1), "sem_pausas": round(dur, 1),
                          "velocidade": vel, "final": round(dur / vel, 1), "trechos": novos}))


if __name__ == "__main__":
    main()
