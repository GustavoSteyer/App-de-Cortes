"""srt_ver.py <ep> <t0> <t1> [<t0> <t1> ...]: mostra as falas do .srt do episódio entre t0 e t1 (segundos do vídeo longo),
em linhas compactas com as pausas marcadas /fim|começo/ (--linhas = uma fala por linha com início e fim) (para escolher os trechos do plano). Feito em 03/12/2026 (ep. Market Makers)."""
import sys
from pathlib import Path

ep = Path(__file__).parent / "Episodios" / sys.argv[1]
srt = next((ep / "transcricao").glob("*.srt"))


def ts(x):
    h, m, r = x.split(":")
    return int(h) * 3600 + int(m) * 60 + float(r.replace(",", "."))


blocos = []
for b in srt.read_text(encoding="utf-8").strip().split("\n\n"):
    l = b.split("\n")
    if len(l) >= 3 and "-->" in l[1]:
        a, z = l[1].split(" --> ")
        blocos.append((ts(a), ts(z), " ".join(l[2:]).strip()))
args = [float(x) for x in sys.argv[2:] if not x.startswith("--")]
compacto = "--linhas" not in sys.argv
for t0, t1 in zip(args[::2], args[1::2]):
    print(f"===== {t0:.0f}-{t1:.0f}")
    linha, fim_ant, ini = "", None, None
    for a, z, t in blocos:
        if not (a >= t0 - 0.01 and a < t1):
            continue
        if not compacto:
            print(f"{a:7.2f}-{z:7.2f} {t}"); continue
        if fim_ant is not None and a - fim_ant >= 0.4:
            linha += f" /{fim_ant:.1f}|{a:.1f}/"   # pausa: fim da fala anterior | começo da próxima
        if ini is None:
            ini = a
        linha += " " + t
        fim_ant = z
        if len(linha) > 170:
            print(f"[{ini:.1f}]{linha}"); linha, ini = "", None
    if linha:
        print(f"[{ini:.1f}]{linha}")
