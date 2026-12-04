"""ultimo_item.py <ep> <id...>: garante que o último item de cada efeito fique ~3 s na tela (estica o fim_idx até o próximo
efeito ou adianta o item que entra tarde). Feito em 03/12/2026 (ep. Market Makers). Rodar ANTES do selo."""
import json, sys
from episodios import Episodio

ep = Episodio(sys.argv[1])
for cid in map(int, sys.argv[2:]):
    d = ep.pasta_corte(ep.corte(cid))
    L = json.load(open(d / "legenda.json"))
    n = len(L)
    p = d / "motion" / "efeitos.json"
    J = json.load(open(p))
    E = J["efeitos"]
    inicios = sorted(e["idx"] for e in E)
    mudou = []
    for e in E:
        if e["tipo"] in ("midia", "estrada", "aviao"):
            continue

        def filhos(x, topo):
            if isinstance(x, dict):
                for k, v in x.items():
                    if (k == "idx" or k.endswith("_idx")) and isinstance(v, int):
                        if not (topo and k in ("idx", "fim_idx")):
                            yield x, k, v
                    else:
                        yield from filhos(v, False)
            elif isinstance(x, list):
                for v in x:
                    yield from filhos(v, False)

        itens = list(filhos(e, True))
        if not itens:
            continue
        ultimo = max(v for _, _, v in itens)
        fim = min(e["fim_idx"], n - 1)
        if L[fim]["b"] - L[ultimo]["a"] >= 3.0:
            continue
        prox = next((i for i in inicios if i > e["idx"]), n)
        limite = min(prox - 1, n - 1)
        novo = fim
        while novo < limite and L[novo]["b"] - L[ultimo]["a"] < 3.1:
            novo += 1
        e["fim_idx"] = novo
        if L[novo]["b"] - L[ultimo]["a"] < 3.0:
            alvo = max([i for i in range(e["idx"], n) if L[i]["a"] <= L[novo]["b"] - 3.0] or [e["idx"]])
            tarde = sorted([(x, k, v) for x, k, v in itens if v > alvo], key=lambda z: z[2])
            for j, (x, k, v) in enumerate(tarde):
                x[k] = max(e["idx"], alvo - (len(tarde) - 1 - j))
        mudou.append(e["tipo"])
    p.write_text(json.dumps(J, ensure_ascii=False, indent=1))
    print(cid, mudou)
