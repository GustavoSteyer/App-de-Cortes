"""CORRIGIR A LEGENDA de um corte (01/12/2026; antes ficava em Episodios/1/.trabalho_claude e se perdeu).

Troca só o TEXTO ("txt") das palavras, nunca os tempos ("a"/"b") e nunca apaga palavra real. A troca é sempre de uma
FRASE (2 ou mais palavras), palavra por palavra, com o mesmo número de palavras: trocar uma palavra solta ("que")
trocaria todas iguais no corte (erro antigo). Compara sem pontuação e sem maiúsculas.

Uso (na pasta do app):
  .venv/bin/python corrigir.py <ep> <id> "frase como está" "frase certa"        troca TODAS as vezes que aparece
  .venv/bin/python corrigir.py <ep> <id> "frase como está" "frase certa" --uma  só a primeira
  .venv/bin/python corrigir.py <ep> <id> --idx <n> "palavra certa"              troca UMA palavra pelo índice
Nunca mexe em corte aprovado. Depois de corrigir, conferir a 1ª palavra do corte e pôr "legenda_ok".
"""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from episodios import Episodio  # noqa: E402


def limpa(t):
    return re.sub(r"[^\w*]", "", t.lower())


def main():
    args = [a for a in sys.argv[1:] if a != "--uma"]
    if len(args) < 4:
        print(__doc__)
        return 2
    ep = Episodio(args[0])
    corte = ep.corte(int(args[1]))
    if corte.get("ok_revisao") or corte.get("entregue"):
        print("corte APROVADO por ele: não se mexe")
        return 1
    arq = ep.pasta_corte(corte) / "legenda.json"
    legenda = json.loads(arq.read_text(encoding="utf-8"))
    if args[2] == "--idx":
        i = int(args[3])
        print(f"{i}: {legenda[i]['txt']!r} -> {args[4]!r}")
        legenda[i]["txt"] = args[4]
        trocas = 1
    else:
        velho, novo = args[2].split(), args[3].split()
        if len(velho) < 2:
            print("use uma frase de 2+ palavras (ou --idx para uma palavra só)")
            return 1
        if len(velho) != len(novo):
            print(f"a frase nova tem que ter o mesmo número de palavras ({len(velho)}); "
                  "para juntar/separar palavras use --idx em cada uma")
            return 1
        alvo = [limpa(x) for x in velho]
        trocas, i = 0, 0
        while i <= len(legenda) - len(alvo):
            if [limpa(legenda[i + k]["txt"]) for k in range(len(alvo))] == alvo:
                antes = " ".join(legenda[i + k]["txt"] for k in range(len(alvo)))
                for k, palavra in enumerate(novo):
                    legenda[i + k]["txt"] = palavra
                print(f"{i}: {antes!r} -> {' '.join(novo)!r}")
                trocas += 1
                if "--uma" in sys.argv:
                    break
                i += len(alvo)
            else:
                i += 1
        if not trocas:
            print("não achei essa frase na legenda (confira com palavras.py)")
            return 1
    arq.write_text(json.dumps(legenda, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{trocas} troca(s) gravada(s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
