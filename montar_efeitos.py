"""montar_efeitos.py <ep> <roteiro.py> (03/12/2026): grava motion/efeitos.json a partir de FRASES da legenda.
O roteiro define  R = {id: [item, ...]}  (e BANCO = pasta com fotos/creditos.json):
  ("nome_foto", "frase dita", "o que a foto mostra")           -> foto "midia" cheia de ~3 s na palavra
  {"tipo": ..., "idx": "@frase", ..., "_fim": "@frase"?}         -> efeito motion; todo texto "@frase" vira o idx
A frase é procurada em ordem (a partir do item anterior). Cada efeito termina antes do próximo começar.
Copia as fotos para Cortes/<corte>/imagens (com créditos) e avisa fotos curtas/buracos."""
import json, re, runpy, shutil, sys, unicodedata
from pathlib import Path
from episodios import Episodio


def limpa(t):
    t = unicodedata.normalize("NFD", t.lower())
    return re.sub(r"[^a-z0-9*]", "", t)


ep = Episodio(sys.argv[1])
d = runpy.run_path(sys.argv[2])
banco = Path(d["BANCO"])
cred = json.loads((banco / "creditos.json").read_text(encoding="utf-8"))

for cid, itens in d["R"].items():
    if len(sys.argv) > 3 and str(cid) not in sys.argv[3:]:
        continue
    c = ep.corte(cid)
    L = ep.legenda(c)
    vel = float(c.get("velocidade", 1.0))
    A = [p["a"] / vel for p in L]
    B = [p["b"] / vel for p in L]
    P = [limpa(p["txt"]) for p in L]
    n = len(L)

    def achar(frase, de=0):
        alvo = [limpa(x) for x in frase.split() if limpa(x)]
        for ini in (de, 0):
            for i in range(ini, n - len(alvo) + 1):
                if P[i:i + len(alvo)] == alvo:
                    return i
        raise SystemExit(f"corte {cid}: não achei a frase '{frase}'")

    def resolver(x, cursor):
        if isinstance(x, str) and x.startswith("@"):
            i = achar(x[1:], cursor[0])
            cursor[0] = i
            return i
        if isinstance(x, dict):
            return {k: resolver(v, cursor) for k, v in x.items()}
        if isinstance(x, list):
            return [resolver(v, cursor) for v in x]
        return x

    efs, cursor = [], [0]
    for it in itens:
        if isinstance(it, tuple):
            nome, frase, mostra = it
            i = achar(frase, cursor[0])
            cursor[0] = i
            pal = " ".join(L[k]["txt"] for k in range(i, min(n, i + len(frase.split()))))
            efs.append({"tipo": "midia", "modo": "cheia", "foto": f"{nome}.jpg", "idx": i, "dito": pal, "mostra": mostra})
        else:
            e = resolver(dict(it), cursor)
            efs.append(e)
    efs.sort(key=lambda e: e["idx"])

    def todos_idx(x):
        if isinstance(x, dict):
            for k, v in x.items():
                if (k == "idx" or k.endswith("_idx")) and k != "fim_idx" and isinstance(v, int):
                    yield v
                elif isinstance(v, (dict, list)):
                    yield from todos_idx(v)
        elif isinstance(x, list):
            for v in x:
                yield from todos_idx(v)

    avisos, saida = [], []
    for k, e in enumerate(efs):
        i = e["idx"]
        prox = efs[k + 1]["idx"] if k + 1 < len(efs) else n
        teto = min(n - 1, prox - 1)
        if e["tipo"] == "midia":
            alvo = A[i] + 2.9
        else:
            fixo = e.pop("_fim", None)
            ultimo = max(todos_idx(e))
            alvo = A[fixo] if isinstance(fixo, int) else max(A[ultimo] + 3.3, A[i] + 4.0)
        f = i
        while f < teto and A[f] < alvo:
            f += 1
        if e["tipo"] == "midia":
            while f > i + 1 and B[f] - A[i] > 3.45:
                f -= 1
            if A[f] - A[i] < 2.5:
                avisos.append(f"foto {e['foto']} curta ({A[f] - A[i]:.1f} s)")
        else:
            ultimo = max(todos_idx(e))
            if B[f] - A[ultimo] < 2.5:
                avisos.append(f"{e['tipo']}: último item fica {B[f] - A[ultimo]:.1f} s")
        e["fim_idx"] = f
        saida.append(e)

    pontos = [0.0] + [x for e in saida for x in (A[e["idx"]], A[e["fim_idx"]])] + [B[-1]]
    for a, b in zip(pontos[0::2], pontos[1::2]):
        if b - a > 11:
            avisos.append(f"buraco {a:.0f}–{b:.0f} s")

    pasta = ep.pasta_corte(c)
    (pasta / "imagens").mkdir(parents=True, exist_ok=True)
    (pasta / "motion").mkdir(parents=True, exist_ok=True)
    cred_c = pasta / "imagens" / "creditos.json"
    cc = json.loads(cred_c.read_text(encoding="utf-8")) if cred_c.exists() else {}
    for e in saida:
        if e["tipo"] == "midia":
            shutil.copy(banco / e["foto"], pasta / "imagens" / e["foto"])
            cc[e["foto"]] = cred.get(e["foto"], {})
    cred_c.write_text(json.dumps(cc, ensure_ascii=False, indent=1), encoding="utf-8")
    (pasta / "motion" / "efeitos.json").write_text(
        json.dumps({"pulos": [], "efeitos": saida}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"corte {cid}: {sum(e['tipo'] == 'midia' for e in saida)} fotos, "
          f"{sum(e['tipo'] != 'midia' for e in saida)} motion", "| " + "; ".join(avisos) if avisos else "")
