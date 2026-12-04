"""ONDE CORTAR SEM ENGOLIR PALAVRA (01/12/2026; antes ficava em Episodios/1/.trabalho_claude e se perdeu).
O .srt tem tempos redondos: medir o som e cortar no meio de um silêncio perto do tempo escolhido.

Uso:  python3 silencio.py <ep> <segundo do vídeo longo> [janela em s, padrão 3]
Mostra os silêncios de 3 s antes até 3 s depois e sugere o ponto de corte (o meio do silêncio mais perto).
"""
import re
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from episodios import Episodio  # noqa: E402


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        return 2
    ep = Episodio(sys.argv[1])
    t = float(sys.argv[2])
    jan = float(sys.argv[3]) if len(sys.argv) > 3 else 3.0
    ini = max(0.0, t - jan)
    r = subprocess.run(["ffmpeg", "-hide_banner", "-ss", f"{ini:.2f}", "-t", f"{2 * jan:.2f}", "-i", str(ep.video() or (ep.plano() or {}).get('video')),
                        "-vn", "-af", "silencedetect=noise=-32dB:d=0.12", "-f", "null", "-"],
                       capture_output=True, text=True)
    comecos = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", r.stderr)]
    fins = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", r.stderr)]
    silencios = [(ini + a, ini + b) for a, b in zip(comecos, fins + [2 * jan] * (len(comecos) - len(fins)))]
    if not silencios:
        print(f"nenhum silêncio entre {ini:.2f} e {t + jan:.2f} s: aumentar a janela ou escolher outra frase")
        return 1
    for a, b in silencios:
        print(f"silêncio {a:8.2f} - {b:8.2f} s  ({b - a:.2f} s)")
    a, b = min(silencios, key=lambda s: abs((s[0] + s[1]) / 2 - t))
    print(f"cortar em {(a + b) / 2:.2f} s")
    return 0


if __name__ == "__main__":
    sys.exit(main())
