"""Lista as palavras de um corte em linhas curtas: [idx tempo] palavra idx:palavra ... (para escolher onde entram os efeitos)."""
import json, sys
from episodios import Episodio
ep = Episodio(sys.argv[1]); c = ep.corte(int(sys.argv[2]))
L = json.loads((ep.pasta_corte(c) / "legenda.json").read_text(encoding="utf-8"))
linha, ini = [], 0
for i, p in enumerate(L):
    if not linha: ini = p["a"]
    linha.append(f"{i}:{p['txt']}")
    fim = p["txt"].rstrip()[-1:] in ".?!" or len(linha) >= 14
    if fim:
        print(f"[{ini:5.1f}s] " + " ".join(linha)); linha = []
if linha: print(f"[{ini:5.1f}s] " + " ".join(linha))
print(f"({len(L)} palavras, última termina em {L[-1]['b']:.1f}s)")
