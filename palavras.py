"""PALAVRAS DE UM CORTE com o índice (idx) e o tempo no vídeo final (01/12/2026; antes ficava em Episodios/1/.trabalho_claude
e se perdeu quando o episódio foi apagado). É pelo idx que o efeitos.json diz em que palavra cada foto/efeito entra.

Uso (na pasta do app):
  .venv/bin/python palavras.py <ep> <id>                     todas as palavras
  .venv/bin/python palavras.py <ep> <id> <de> <ate>          só do idx <de> ao <ate>
  .venv/bin/python palavras.py <ep> <id> --procurar <texto>  onde aparece uma palavra (ex.: o nome do carro)
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from episodios import Episodio  # noqa: E402


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        return 2
    ep = Episodio(sys.argv[1])
    corte = ep.corte(int(sys.argv[2]))
    legenda = ep.legenda(corte) or []
    vel = float(corte.get("velocidade", 1.0))
    resto = sys.argv[3:]
    if resto[:1] == ["--procurar"]:
        alvo = " ".join(resto[1:]).lower()
        achou = [i for i, p in enumerate(legenda) if alvo in p["txt"].lower()]
        for i in achou:
            frase = " ".join(p["txt"] for p in legenda[max(0, i - 6):i + 7])
            print(f"{i:4d}  {legenda[i]['a'] / vel:6.2f} s  {legenda[i]['txt']:<15}  ...{frase}...")
        if not achou:
            print(f'"{alvo}" não aparece na legenda deste corte')
        return 0
    de = int(resto[0]) if resto else 0
    ate = int(resto[1]) if len(resto) > 1 else len(legenda) - 1
    for i in range(max(0, de), min(ate, len(legenda) - 1) + 1):
        p = legenda[i]
        print(f"{i:4d}  {p['a'] / vel:6.2f}-{p['b'] / vel:6.2f} s  {p['txt']}")
    print(f"({len(legenda)} palavras, velocidade {vel}, tempos do vídeo final)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
