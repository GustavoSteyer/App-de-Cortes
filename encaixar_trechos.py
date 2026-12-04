"""encaixar_trechos.py <ep> <rascunho.py>  (03/12/2026, ep. Market Makers)
O rascunho define C = {nome: [(ini, fim), ...]} com tempos aproximados do vídeo longo. Para cada trecho:
encaixa o começo no início da fala do .srt mais perto (até 1,5 s) e o fim no fim da fala mais perto, depois procura um
silêncio (ffmpeg silencedetect) a até 0,35 s e corta no meio dele. Mostra a 1ª e a última fala de cada trecho, a soma
dos segundos brutos e grava <rascunho>_encaixado.json ({nome: [[ini, fim], ...]}) para montar o plano."""
import json, re, runpy, subprocess, sys
from pathlib import Path

ep = Path(__file__).parent / "Episodios" / sys.argv[1]
srt = next((ep / "transcricao").glob("*.srt"))
video = next(ep.glob("*.mp4"))


def ts(x):
    h, m, r = x.split(":")
    return int(h) * 3600 + int(m) * 60 + float(r.replace(",", "."))


B = []
for b in srt.read_text(encoding="utf-8").strip().split("\n\n"):
    l = b.split("\n")
    if len(l) >= 3 and "-->" in l[1]:
        a, z = l[1].split(" --> ")
        B.append((ts(a), ts(z), " ".join(l[2:]).strip()))


def silencios(t, jan=0.6):
    ini = max(0.0, t - jan)
    r = subprocess.run(["ffmpeg", "-hide_banner", "-ss", f"{ini:.2f}", "-t", f"{2 * jan:.2f}", "-i", str(video), "-vn",
                        "-af", "silencedetect=noise=-32dB:d=0.08", "-f", "null", "-"], capture_output=True, text=True)
    c = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", r.stderr)]
    f = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", r.stderr)]
    f += [2 * jan] * (len(c) - len(f))
    return [(ini + max(a, 0), ini + b) for a, b in zip(c, f)]


def no_silencio(t, lado):
    s = [x for x in silencios(t) if abs((x[0] + x[1]) / 2 - t) <= 0.35 or x[0] - 0.05 <= t <= x[1] + 0.05]
    if not s:
        return t, False
    a, b = min(s, key=lambda x: abs((x[0] + x[1]) / 2 - t))
    # começo: perto do fim do silêncio (sem pegar respiração longa); fim: perto do começo do silêncio
    return (max(a, b - 0.15) if lado == "ini" else min(b, a + 0.15)), True


d = runpy.run_path(sys.argv[2])
saida = {}
for nome, trechos in d["C"].items():
    tot, res = 0.0, []
    print(f"===== {nome}")
    for t0, t1 in trechos:
        bi = min(B, key=lambda b: abs(b[0] - t0))
        bf = min(B, key=lambda b: abs(b[1] - t1))
        a = bi[0] if abs(bi[0] - t0) <= 1.5 else t0
        z = bf[1] if abs(bf[1] - t1) <= 1.5 else t1
        a2, oka = no_silencio(a, "ini")
        z2, okz = no_silencio(z, "fim")
        res.append([round(a2, 2), round(z2, 2)])
        tot += z2 - a2
        print(f"  {a2:8.2f}{'' if oka else '?'} - {z2:8.2f}{'' if okz else '?'}  «{bi[2]}» ... «{bf[2]}»")
    print(f"  bruto: {tot:.1f} s")
    saida[nome] = res
Path(sys.argv[2]).with_suffix("").with_name(Path(sys.argv[2]).stem + "_encaixado.json").write_text(json.dumps(saida, indent=1))
