"""Conferência automática de um corte ANTES de gerar (25/11/2026, revisão completa pedida por ele).

Junta num lugar só os erros que já aconteceram e que ele reclamou:
  - foto repetida no mesmo corte; foto entrando numa palavra solta ("que", "é", "de") em vez do nome do carro/peça;
  - gancho fraco ("Que...", "E...", "Então...", "eu acho que...", repetição) e palavrão nos 4 primeiros segundos;
  - duração fora de 61–75 s (alvo 63–65 s);
  - efeito curto demais (foto < 2,5 s, último item da lista < 4 s) e buraco de mais de 11 s só de podcast;
  - efeito com palavra fora da legenda; fotos que se encostam sem estar no mesmo grupo (uma corta a outra).

ERRO = regra fixa do manual: o app NÃO gera o corte até arrumar. AVISO = o Claude olha e decide.

Uso (Claude):  .venv/bin/python conferir_corte.py <episodio> [id ...]     (sem id = todos os que não foram aprovados)
No app: roda sozinho no passo "Preparando o corte N" antes do render.
"""
import json
import re
import sys
import unicodedata
from pathlib import Path

PALAVRAS_SOLTAS = {
    "que", "e", "é", "de", "da", "do", "das", "dos", "o", "a", "os", "as", "um", "uma", "uns", "umas", "no", "na", "nos",
    "nas", "em", "pra", "para", "por", "com", "se", "eu", "ele", "ela", "você", "tu", "aí", "né", "então", "mas", "isso",
    "esse", "essa", "isto", "ai", "tipo", "assim", "lá", "ali", "aqui", "já", "não", "sim", "foi", "era", "tem", "tá", "ta",
    "vai", "me", "te", "lhe", "seu", "sua", "meu", "minha", "mais", "muito", "bem", "ou", "também", "quando", "como",
}
INICIO_FRACO = {"que", "e", "então", "entao", "ah", "aí", "ai", "né", "tipo", "mas", "porque", "pois", "é", "eh", "hum", "bom"}
INICIO_FRACO_FRASE = ("eu acho que", "eu acho", "assim ", "tipo assim", "olha só", "deixa eu", "como eu falei", "então assim")
PALAVROES = {
    "porra", "caralho", "puta", "puto", "merda", "foda", "fodido", "foder", "fodeu", "cacete", "buceta", "piroca", "viado",
    "arrombado", "bosta", "cu", "desgraçado", "filhodaputa", "pqp", "vsf", "fdp", "caralhos", "porras",
}
DUR_MIN, DUR_MAX, DUR_ALVO = 61.0, 75.0, (63.0, 65.0)
FOTO_MIN, ULTIMO_ITEM_MIN, BURACO_MAX = 2.5, 3.0, 11.0
# 26/11/2026: regras que viraram TRAVA FIXA — erro com 🔒 não se libera nem com
# "conferencia_aceita". Foto: no máximo 3,5 s (no ep. 1 do Flow 64 de 148 fotos passaram de 4 s, a maior 8,2 s).
FIXO = "🔒 "
FOTO_MAX, GRUPO_MAX = 3.6, 4.5
EFEITOS_PROIBIDOS = {"impacto", "placa", "carimbo", "pressao", "chave", "multidao", "painel", "mandato"}
SONS_PROIBIDOS = {"pop1", "pop2", "pop3", "servo", "faisca", "carro_passa"}
MESMO_TIPO_MAX = 2  # o mesmo efeito motion no máximo 2 vezes por corte, e nunca dois seguidos
TIPOS_FOTO = ("midia", "foto")


def _norm(txt):
    return _sem_acento(re.sub(r"[^\w]", "", (txt or "").lower()))


def _sons(e):
    """Todo texto do efeito que é nome de som proibido (o som pode vir em qualquer campo: som, sons, ...)."""
    achados = []
    def andar(v):
        if isinstance(v, str) and v.lower().removesuffix(".mp3").removesuffix(".wav") in SONS_PROIBIDOS:
            achados.append(v)
        elif isinstance(v, dict):
            for x in v.values():
                andar(x)
        elif isinstance(v, list):
            for x in v:
                andar(x)
    andar(e)
    return achados


def _limpo(txt):
    return re.sub(r"[^\w*]", "", (txt or "").lower())


def _sem_acento(txt):
    return unicodedata.normalize("NFD", txt).encode("ascii", "ignore").decode()


def _e_palavrao(txt):
    t = _limpo(txt)
    if "*" in t:  # já está com * (p*ta): a regra pede assim no meio do vídeo, mas no gancho continua proibido
        return True
    return t in PALAVROES or _sem_acento(t) in {_sem_acento(p) for p in PALAVROES}


def conferir(palavras, efeitos, dur=None):
    """palavras: [{"txt","a","b"}] na linha do tempo do vídeo final. efeitos: lista do efeitos.json.
    Devolve (erros, avisos, mapa) — mapa = linhas "foto -> palavra" para o Claude conferir o sentido."""
    erros, avisos, mapa = [], [], []
    n = len(palavras)
    if not n:
        return ["legenda vazia"], [], []
    dur = dur or palavras[-1]["b"]

    def t(i, fim=False):
        i = max(0, min(n - 1, int(i)))
        return palavras[i]["b" if fim else "a"]

    def trecho(i, k=4):
        return " ".join(p["txt"] for p in palavras[max(0, i - 1): i + k])

    # --- duração ---
    if dur < DUR_MIN or dur > DUR_MAX:
        erros.append(f"duração {dur:.1f} s (tem que ficar entre {DUR_MIN:.0f} e {DUR_MAX:.0f} s; alvo 63–65 s)")
    elif dur > 72:
        avisos.append(f"duração {dur:.1f} s (só passa de 1:12 se o assunto for muito bom)")

    # --- gancho (4 primeiros segundos) ---
    gancho = [p for p in palavras if p["a"] < 4.0]
    primeira = _limpo(palavras[0]["txt"])
    frase = " ".join(_limpo(p["txt"]) for p in palavras[:4])
    if primeira in INICIO_FRACO or frase.startswith(INICIO_FRACO_FRASE):
        avisos.append(f"gancho começa fraco: “{trecho(0, 8)}” (gancho bom = frase com imagem ou desfecho)")
    if palavras[0]["a"] > 0.6:
        avisos.append(f"o corte demora {palavras[0]['a']:.1f} s para alguém falar (gancho tem que começar já falando)")
    ditas = [_limpo(p["txt"]) for p in gancho]
    for k in (1, 2, 3):  # repetição colada: "parece uma lama, parece uma lama", "eu instalei, eu instalei"
        if any(ditas[i:i + k] == ditas[i + k:i + 2 * k] and not set(ditas[i:i + k]) <= PALAVRAS_SOLTAS
               for i in range(len(ditas) - 2 * k + 1)):
            avisos.append(f"gancho repete palavras: “{' '.join(p['txt'] for p in gancho)}”")
            break
    for p in gancho:
        if _e_palavrao(p["txt"]):
            erros.append(f"palavrão no gancho ({p['a']:.1f} s): “{p['txt']}” — cortar no áudio ou começar depois")
    for i, p in enumerate(palavras):
        if p["a"] >= 4.0 and _limpo(p["txt"]) in PALAVROES:
            avisos.append(f"palavrão sem * em {p['a']:.1f} s: “{trecho(i)}”")

    # --- efeitos ---
    usadas = {}
    janelas = []  # (inicio, fim, tipo, grupo, descrição)
    for k, e in enumerate(efeitos):
        tipo = e.get("tipo")
        idx, fim_idx = e.get("idx"), e.get("fim_idx", e.get("idx"))
        if idx is None or not (0 <= int(idx) < n) or not (0 <= int(fim_idx) < n):
            erros.append(f"efeito {k + 1} ({tipo}) aponta para palavra fora da legenda (idx {idx}, fim {fim_idx})")
            continue
        ini, fim = t(idx), t(fim_idx, fim=True)
        nome = e.get("foto") or e.get("video") or e.get("titulo") or e.get("texto") or tipo
        if tipo in ("midia", "foto"):
            arq = (e.get("foto") or e.get("video") or "").lower()
            base = re.sub(r"(_\d+|\(\d+\)|-\d+)?\.(png|jpe?g|webp|mp4|mov)$", "", arq)
            if base:
                # 3 vezes ou mais = ERRO;
                # 2 vezes = aviso (só se o carro é dito de novo bem longe; senão trocar por outra foto/ângulo)
                usadas.setdefault(base, []).append(ini)
                vezes = usadas[base]
                if len(vezes) == 3:
                    erros.append(f"foto “{arq}” aparece 3 vezes ou mais ({', '.join(f'{v:.1f}' for v in vezes)} s): trocar por outra foto/ângulo")
                elif len(vezes) == 2:
                    avisos.append(f"foto “{arq}” repetida ({vezes[0]:.1f} s e {vezes[1]:.1f} s): só se o carro é dito de novo; melhor outro ângulo")
            palavra = _limpo(palavras[int(idx)]["txt"])
            mapa.append(f"{ini:5.1f}–{fim:4.1f} s  {arq or '?':28s} na palavra “{palavras[int(idx)]['txt']}”  ({trecho(int(idx), 6)})")
            seguinte = _limpo(palavras[int(idx) + 1]["txt"]) if int(idx) + 1 < n else ""
            if palavra in PALAVRAS_SOLTAS and seguinte in PALAVRAS_SOLTAS:  # "uma bateria" tudo bem; "que é de" não
                avisos.append(f"foto “{arq}” entra na palavra solta “{palavras[int(idx)]['txt']}” ({ini:.1f} s: “{trecho(int(idx), 6)}”)"
                              " — foto de carro só na palavra do nome do carro")
            if fim - ini < FOTO_MIN and not e.get("grupo"):
                avisos.append(f"foto “{arq}” fica só {fim - ini:.1f} s (mínimo {FOTO_MIN} s) em {ini:.1f} s")
            # 🔒 tempo máximo na tela (corte 26: "ficou muito tempo aparecendo")
            junto = e.get("grupo") is not None or e.get("lado_idx") is not None or e.get("lado") == "dir"
            if junto:
                membros = [x for x in efeitos if x is e or (e.get("grupo") is not None and x.get("grupo") == e.get("grupo"))]
                ultimo_entra = max(t(x["idx"]) for x in membros if isinstance(x.get("idx"), (int, float)))
                if e.get("lado_idx") is not None:
                    ultimo_entra = max(ultimo_entra, t(e["lado_idx"]))
                if fim - ultimo_entra > GRUPO_MAX:
                    erros.append(f"{FIXO}fotos juntas “{arq}” ficam {fim - ultimo_entra:.1f} s na tela depois da última entrar "
                                 f"(máximo {GRUPO_MAX:.1f} s): adiantar o fim_idx")
            elif fim - ini > FOTO_MAX:
                erros.append(f"{FIXO}foto “{arq}” fica {fim - ini:.1f} s na tela em {ini:.1f} s (máximo 3,5 s): adiantar o fim_idx "
                             "e, se ficar buraco, pôr outro efeito ligado à fala")
            # 🔒 toda foto diz O QUE mostra e QUAL palavra falada ela mostra, e essa palavra tem que estar ali na fala
            # (fotos sem sentido do ep. 1: navio para "mandaram o carro", estátua para "Alemanha"...)
            dito, mostra = (e.get("dito") or "").strip(), (e.get("mostra") or "").strip()
            if not dito or not mostra:
                erros.append(f"{FIXO}foto “{arq}” ({ini:.1f} s) sem \"dito\" (a palavra falada que ela mostra) ou sem \"mostra\" "
                             "(o que aparece na foto)")
            else:
                janela = {_norm(p["txt"]) for p in palavras[max(0, int(idx) - 3): int(idx) + 5]}
                fortes = [w for w in (_norm(x) for x in dito.split()) if w and w not in {_norm(s) for s in PALAVRAS_SOLTAS}]
                if not fortes:
                    erros.append(f"{FIXO}foto “{arq}”: o \"dito\" “{dito}” só tem palavra solta — foto é do NOME do carro/peça/pessoa")
                faltam = [w for w in fortes if w not in janela]
                if faltam:
                    erros.append(f"{FIXO}foto “{arq}” ({ini:.1f} s): “{dito}” não é falado perto da palavra em que ela entra "
                                 f"(“{trecho(int(idx), 6)}”)")
                mapa[-1] += f"   mostra: {mostra}"
        if tipo == "lista":
            itens = e.get("itens") or []
            if itens:
                ultimo = t(itens[-1]["idx"])
                if fim - ultimo < ULTIMO_ITEM_MIN:
                    avisos.append(f"último item da lista “{itens[-1].get('rotulo')}” fica só {fim - ultimo:.1f} s (mínimo 3 s)")
        grupo = e.get("grupo")
        if e.get("lado_idx") is not None or e.get("lado") == "dir":  # par lado a lado: as duas ficam juntas de propósito
            grupo = "par"
        janelas.append((ini, fim, tipo, grupo, str(nome)))

    # --- 🔒 efeitos proibidos, sons proibidos e efeito repetido (26/11/2026) ---
    fala_toda = " ".join(_norm(p["txt"]) for p in palavras)
    motion = []
    for k, e in enumerate(efeitos):
        tipo = e.get("tipo")
        if tipo in EFEITOS_PROIBIDOS:
            erros.append(f"{FIXO}efeito proibido “{tipo}” (efeito {k + 1}): ele não gosta (manual §8)")
        if tipo == "rebobinar" and "laatras" not in fala_toda.replace(" ", ""):
            erros.append(f"{FIXO}“rebobinar” só quando dizem “voltando lá atrás”")
        for som in _sons(e):
            erros.append(f"{FIXO}som proibido “{som}” no efeito {k + 1} ({tipo})")
        if tipo not in TIPOS_FOTO and isinstance(e.get("idx"), int) and 0 <= e["idx"] < n:
            motion.append((t(e["idx"]), tipo))
    motion.sort()
    for (a1, t1), (a2, t2) in zip(motion, motion[1:]):
        if t1 == t2:
            erros.append(f"{FIXO}dois “{t1}” seguidos ({a1:.1f} s e {a2:.1f} s): trocar um deles por outro tipo de efeito")
    from collections import Counter
    for tipo, vezes in Counter(tp for _, tp in motion).items():
        if vezes > MESMO_TIPO_MAX:
            erros.append(f"{FIXO}“{tipo}” aparece {vezes} vezes no corte (máximo {MESMO_TIPO_MAX}): variar os efeitos")

    janelas.sort()
    for (a1, b1, t1, g1, n1), (a2, b2, t2, g2, n2) in zip(janelas, janelas[1:]):
        if a2 < b1 - 0.05 and not (g1 and g1 == g2):
            avisos.append(f"“{n1}” e “{n2}” ficam na tela ao mesmo tempo ({a2:.1f} s) sem ser do mesmo grupo: um corta o outro")
    marcos = [0.0] + [x for j in janelas for x in (j[0], j[1])] + [dur]
    cobertos = sorted((j[0], j[1]) for j in janelas)
    livre_ini = 0.0
    for a, b in cobertos + [(dur, dur)]:
        if a - livre_ini > BURACO_MAX:
            i = next((k for k, p in enumerate(palavras) if p["a"] >= livre_ini), 0)
            avisos.append(f"buraco de {a - livre_ini:.0f} s só de podcast ({livre_ini:.0f}–{a:.0f} s: “{trecho(i, 8)}...”)")
        livre_ini = max(livre_ini, b)
    del marcos
    return erros, avisos, mapa


def conferir_corte(ep, corte, com_selo=True):
    """Usa os arquivos do corte no episódio. Devolve (erros, avisos, mapa)."""
    leg = ep.legenda(corte) or []
    trava_camera = []
    # 26/11/2026: SELOS (selos.py). Antes era um "camera_ok": true posto à mão, sem prova, que valia mesmo depois de
    # mudar o corte (ep. 1 do Flow: 15 cortes com a câmera em quem não falava). Agora só o selo.py põe, e mudou = vale nada.
    if com_selo and getattr(ep, "motion", False):
        import selos
        for x in selos.faltando(ep, corte):
            trava_camera.append(f"{FIXO}sem selo de {x}: rodar  .venv/bin/python selo.py {ep.nome} {corte['id']}")
    # 25/11/2026: a legenda.json fica no tempo ANTES da aceleração do corte; o vídeo final é dividido pela velocidade
    # (antes a conferência via 74 s num corte que fica com 67 s e acusava buraco/duração errados).
    vel = float(corte.get("velocidade") or 1.0)
    if vel and abs(vel - 1.0) > 1e-6:
        leg = [dict(w, a=w["a"] / vel, b=w["b"] / vel) if "a" in w else w for w in leg]
    pm = ep.pasta_motion(corte)
    arq_ef = pm / "efeitos.json"
    efeitos = json.loads(arq_ef.read_text(encoding="utf-8")).get("efeitos", []) if arq_ef.exists() else []
    dur = None
    props = pm / "props.json"
    if props.exists():
        try:
            dur = json.loads(props.read_text(encoding="utf-8"))["dados"]["dur"]
        except (ValueError, KeyError):
            pass
    erros, avisos, mapa = conferir(leg, efeitos, dur)
    return trava_camera + erros, avisos, mapa


def main():
    sys.path.insert(0, str(Path(__file__).parent))
    from episodios import Episodio
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    ep = Episodio(sys.argv[1])
    ids = [int(x) for x in sys.argv[2:]]
    total_erros = 0
    for c in ep.cortes():
        if ids and int(c["id"]) not in ids:
            continue
        if not ids and ep.etapa(c) in ("aprovado", "entregue", "fora"):
            continue
        # 01/12/2026: corte aprovado não se abre nem se confere
        if c.get("ok_revisao") or c.get("entregue"):
            print(f"\n=== corte {c['id']}: pulado, APROVADO por ele (não se confere) ===")
            continue
        erros, avisos, mapa = conferir_corte(ep, c)
        total_erros += len(erros)
        print(f"\n=== corte {c['id']} — {c.get('titulo', '')} ===")
        for x in erros:
            print("  ERRO :", x)
        for x in avisos:
            print("  aviso:", x)
        if not erros and not avisos:
            print("  tudo certo")
        for x in mapa:
            print("    foto:", x)
    # 26/11/2026: quanto cada efeito motion
    # aparece no episódio inteiro. Ep. 1 do Flow: 104 de 120 efeitos eram só lista, número, versus e barras.
    from collections import Counter
    tipos, com = Counter(), 0
    for c in ep.cortes():
        arq = ep.pasta_motion(c) / "efeitos.json"
        if c.get("aprovado") is False or not arq.exists():
            continue
        com += 1
        tipos.update(e.get("tipo") for e in json.loads(arq.read_text(encoding="utf-8")).get("efeitos", [])
                     if e.get("tipo") not in TIPOS_FOTO)
    if tipos:
        total = sum(tipos.values())
        print(f"\n=== efeitos motion no episódio ({com} cortes, {total} efeitos, {len(tipos)} tipos) ===")
        for tipo, v in tipos.most_common():
            alerta = "   ⚠️ DEMAIS: usar outro / criar um novo" if v / total > 0.2 and total >= 10 else ""
            print(f"  {tipo:14s} {v:3d}  ({v / total:.0%}){alerta}")
    return 1 if total_erros else 0


if __name__ == "__main__":
    sys.exit(main())
