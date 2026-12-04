"""
Muda os trechos de um corte (ex.: tirar silencio/pausa do comeco) sem perder a legenda
ja corrigida nem o encaixe das imagens: os tempos das palavras sao recalculados para a
nova montagem, e palavras que ficaram de fora viram vazias (o indice de cada palavra nao
muda, entao as midias continuam presas as mesmas palavras).

Uso: python ajustar_trechos.py <plano.json> <id do corte> '[[ini, fim], [ini, fim], ...]'
Depois atualize os trechos tambem no plano_fonte.py.
"""
import json
import re
import sys


def para_fonte(trechos, t):
    acc = 0.0
    for a, b in trechos:
        if t <= acc + (b - a) + 1e-6:
            return a + (t - acc)
        acc += b - a
    return None


def para_corte(trechos, s, desde=0):
    """09/10/2026: procura a partir do trecho `desde`. O gancho repete uma frase que também está
    no meio (mesmo pedaço do vídeo em dois trechos); sem isso as palavras do meio iam para o gancho."""
    acc = 0.0
    for k, (a, b) in enumerate(trechos):
        if k >= desde and a - 1e-6 <= s <= b + 1e-6:
            return acc + (s - a)
        acc += b - a
    return None


def trecho_do_tempo(trechos, t):
    acc = 0.0
    for k, (a, b) in enumerate(trechos):
        if t < acc + (b - a):
            return k
        acc += b - a
    return len(trechos) - 1


def main():
    plano_arq, cid, novos = sys.argv[1], int(sys.argv[2]), json.loads(sys.argv[3])
    plano = json.load(open(plano_arq))
    corte = next(c for c in plano["cortes"] if c["id"] == cid)
    velhos = corte["trechos"]
    nome = re.sub(r'[\\/:*?"<>|]', "", f'{cid} - {corte.get("titulo", "corte")}')[:80]
    arq = f'{plano["saida"]}/{nome}/legenda.json'
    palavras = json.load(open(arq))
    fora = 0
    cursor = 0  # as palavras vêm em ordem: nunca voltar para um trecho anterior
    for p in palavras:
        sa, sb = para_fonte(velhos, p["a"]), para_fonte(velhos, p["b"])
        na = para_corte(novos, sa, cursor) if sa is not None else None
        nb = para_corte(novos, sb, cursor) if sb is not None else None
        if na is None and sa is not None and any(a - 0.8 <= sa <= b + 0.8 for a, b in novos):
            # palavra caiu numa pausa que foi tirada (o tempo dela e que estava impreciso):
            # encosta no ponto de corte mais proximo em vez de apagar
            bordas = [(abs(sa - x), x) for a, b in novos[cursor:] for x in (a, b)]
            na = para_corte(novos, min(bordas)[1], cursor) if bordas else None
            nb = na + 0.1 if na is not None else None
        if na is None:
            if p["txt"].strip():
                fora += 1
            p["txt"] = ""
            continue
        p["a"] = round(na, 3)
        p["b"] = round(nb if nb is not None and nb > na else na + 0.1, 3)
        cursor = trecho_do_tempo(novos, na)
    with open(arq, "w", encoding="utf-8") as f:
        f.write("[\n" + ",\n".join(json.dumps(p, ensure_ascii=False) for p in palavras) + "\n]\n")
    corte["trechos"] = novos
    json.dump(plano, open(plano_arq, "w"), ensure_ascii=False, indent=1)
    dur = sum(b - a for a, b in novos)
    print(f"corte {cid}: {dur:.1f}s, {fora} palavras ficaram de fora")


if __name__ == "__main__":
    main()
