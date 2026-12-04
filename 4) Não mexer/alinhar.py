"""
Alinhamento forcado da legenda: pega o texto ja corrigido do legenda.json e acha no
audio o momento exato de cada palavra (modelo MMS de alinhamento, torchaudio). Deixa a
legenda sincronizada com a fala. O texto e a posicao (idx) das palavras nao mudam, entao as
imagens continuam presas nas mesmas palavras.

Uso: python alinhar.py <plano.json> <id> [<id> ...]
"""
import json
import os
import re
import subprocess
import sys
import tempfile
import unicodedata

# o modelo de alinhamento fica em "modelos/torch" (dentro da pasta Nao mexer)
os.environ.setdefault("TORCH_HOME", os.path.join(os.path.dirname(os.path.abspath(__file__)), "modelos", "torch"))
import torch  # noqa: E402
import torchaudio  # noqa: E402

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import editar  # noqa: E402

NUM = {"0": "zero", "1": "um", "2": "dois", "3": "tres", "4": "quatro", "5": "cinco", "6": "seis",
       "7": "sete", "8": "oito", "9": "nove"}


def normalizar(txt):
    t = unicodedata.normalize("NFKD", txt.lower())
    t = "".join(c for c in t if not unicodedata.combining(c))
    t = re.sub(r"\d", lambda m: NUM[m.group(0)], t)   # numeros: aproximacao so para alinhar
    t = t.replace("%", "porcento")
    return re.sub(r"[^a-z']", "", t)


def audio_do_corte(plano, corte, destino):
    trechos = editar.trechos_do_corte(corte)
    partes, filtros = [], []
    for k, (a, b) in enumerate(trechos):
        partes += ["-ss", f"{a:.3f}", "-t", f"{b - a:.3f}", "-i", plano["video"]]
        filtros.append(f"[{k}:a]")
    fc = "".join(filtros) + f"concat=n={len(trechos)}:v=0:a=1[a]"
    subprocess.run(["ffmpeg", "-v", "error", "-y", *partes, "-filter_complex", fc, "-map", "[a]",
                    "-ac", "1", "-ar", "16000", destino], check=True)


def alinhar(plano, corte, modelo, tokenizer, aligner, sr):
    pasta, _ = editar.pasta_do_corte(plano, corte)
    arq = os.path.join(pasta, "legenda.json")
    palavras = json.load(open(arq, encoding="utf-8"))
    uteis = [(i, normalizar(p["txt"])) for i, p in enumerate(palavras) if p["txt"].strip()]
    uteis = [(i, n) for i, n in uteis if n]
    with tempfile.TemporaryDirectory() as tmp:
        wav = os.path.join(tmp, "a.wav")
        audio_do_corte(plano, corte, wav)
        import wave
        import numpy as np
        with wave.open(wav) as w:
            taxa = w.getframerate()
            x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
        onda = torch.from_numpy(x.copy()).unsqueeze(0)
    with torch.inference_mode():
        emissao, _ = modelo(onda)
        # "*" entre as palavras deixa o alinhador pular falas que nao estao na legenda
        # (ex.: duas pessoas falando juntas e o transcritor pegou so uma)
        seq = ["*"]
        for _, n in uteis:
            seq += [n, "*"]
        spans_todos = aligner(emissao[0], tokenizer(seq))
        spans = spans_todos[1::2]
    razao = onda.size(1) / emissao.size(1) / taxa
    antes = []
    for (i, _), sp in zip(uteis, spans):
        a, b = sp[0].start * razao, sp[-1].end * razao
        antes.append(abs(palavras[i]["a"] - a))
        palavras[i]["a"], palavras[i]["b"] = round(a, 3), round(max(b, a + 0.05), 3)
    # palavras sem letras (vazias) ficam entre as vizinhas
    for i, p in enumerate(palavras):
        if i not in dict(uteis):
            ant = next((palavras[j]["b"] for j in range(i - 1, -1, -1) if j in dict(uteis)), 0.0)
            p["a"], p["b"] = round(ant, 3), round(ant + 0.05, 3)
    with open(arq, "w", encoding="utf-8") as f:
        f.write("[\n" + ",\n".join(json.dumps(p, ensure_ascii=False) for p in palavras) + "\n]\n")
    antes.sort()
    return len(uteis), sum(antes) / len(antes), antes[len(antes) // 2], antes[int(len(antes) * 0.9)]


def main():
    plano = json.load(open(sys.argv[1]))
    bundle = torchaudio.pipelines.MMS_FA
    modelo = bundle.get_model(with_star=True)
    tokenizer, aligner = bundle.get_tokenizer(), bundle.get_aligner()
    for cid in map(int, sys.argv[2:]):
        corte = next(c for c in plano["cortes"] if c["id"] == cid)
        n, media, mediana, p90 = alinhar(plano, corte, modelo, tokenizer, aligner, bundle.sample_rate)
        print(f"corte {cid}: {n} palavras | diferenca antiga: media {media:.2f}s, mediana {mediana:.2f}s, 10% piores > {p90:.2f}s")


if __name__ == "__main__":
    main()
