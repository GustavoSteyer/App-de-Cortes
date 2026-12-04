"""SELO: o ÚNICO jeito de liberar um corte para gerar. Substitui o "camera_ok"/"efeitos_ok" postos à mão. Ver selos.py.

Uso (na pasta do app):
  .venv/bin/python selo.py <ep> <id> [id ...] --preparar   prepara a câmera e faz as 2 pranchas para OLHAR:
                                                           motion/falantes.jpg (quem fala) e motion/fotos.jpg (fotos)
  .venv/bin/python selo.py <ep> <id> [id ...]              confere tudo e, se estiver certo, põe o selo (o app gera)

O selo só sai se:
  1. a câmera foi preparada com o corte como está AGORA e a prancha de quem fala foi feita depois;
  2. TODA cena aberta (mesa, plano geral) tem "recorte" com o x de quem fala (o automático erra nelas);
  3. a prancha das fotos foi feita depois do último efeitos.json (e das imagens);
  4. a conferência (conferir_corte.py) não acha nenhum ERRO.
Qualquer mudança depois do selo (trechos, recorte, legenda, efeitos, fotos) desfaz o selo sozinha.

Travas de ordem para corte NOVO (01/12/2026, ver selos.travas_de_ordem): em ordem 1, 2, 3...; nenhum corte novo com ajuste
dele em aberto; do 6º em diante só depois que ele aprovar os 5 primeiros.
  .venv/bin/python selo.py <ep> <id> --pular "motivo"   corte que não tem como sair (AVISAR ele)
  .venv/bin/python selo.py <ep> --liberar-resto          ele aprovou os 5 primeiros / mandou fazer o resto
"""
import json
import subprocess
import sys
from pathlib import Path

APP = Path(__file__).resolve().parent
sys.path.insert(0, str(APP))
import conferir_corte  # noqa: E402
import selos  # noqa: E402
from episodios import Episodio  # noqa: E402

PY_EDITOR = str(APP / "4) Não mexer" / ".venv" / "bin" / "python")


def preparar(ep, cid):
    plano = str(ep.arquivo_plano)
    for prog in (["preparar_motion.py", plano, str(cid)], ["conferir_falante.py", plano, str(cid)],
                 ["prancha_fotos.py", ep.nome, str(cid)]):
        r = subprocess.run([PY_EDITOR, *prog], cwd=APP, capture_output=True, text=True)
        saida = (r.stdout + r.stderr).strip().splitlines()
        uteis = [x for x in saida if any(k in x for k in ("CENA ABERTA", "cena aberta", "recorte", "um por vez", "pronto",
                                                          ".jpg", "Error", "Traceback", "ERRO"))]
        for x in uteis[-15:]:
            print("   ", x)
        if r.returncode != 0:
            print(f"   ✗ {prog[0]} deu erro:\n   " + "\n   ".join(saida[-8:]))
            return False
    pm = ep.pasta_motion(ep.corte(cid))
    print(f"   OLHAR AGORA: {pm / 'falantes.jpg'}\n                {pm / 'fotos.jpg'}")
    return True


def conferir(ep, cid):
    """Lista de motivos para NÃO pôr o selo (vazia = pode)."""
    plano = ep.plano()
    corte = ep.corte(cid, plano)
    pc, pm = ep.pasta_corte(corte), ep.pasta_motion(corte)
    motivos = []
    if corte.get("ok_revisao") or corte.get("entregue"):
        return ["corte APROVADO por ele: não se mexe"]
    motivos += selos.travas_de_ordem(ep, corte, plano)  # 01/12/2026: em ordem, ajuste primeiro, 5 primeiros
    if not corte.get("legenda_ok") or not corte.get("duracao_ok"):
        motivos.append("legenda ainda não corrigida/sincronizada (legenda_ok + duracao_ok)")
    if not (pm / "efeitos.json").exists():
        return motivos + ["falta o motion/efeitos.json"]
    # 1. câmera preparada com o corte de AGORA + prancha depois
    info_arq = pm / "camera_info.json"
    info = json.loads(info_arq.read_text(encoding="utf-8")) if info_arq.exists() else None
    if not info or info.get("hash") != selos.hash_camera(pc, corte, plano):
        motivos.append("a câmera não foi preparada com o corte como está agora: rodar com --preparar")
    else:
        fal = pm / "falantes.jpg"
        if not fal.exists() or fal.stat().st_mtime < info_arq.stat().st_mtime:
            motivos.append("a prancha de quem fala (falantes.jpg) é mais velha que a câmera: rodar com --preparar e OLHAR")
        # 2. toda cena aberta com recorte
        for a, b, tem in info.get("abertas", []):
            if tem < 0.85:
                motivos.append(f"cena aberta {a:.1f}-{b:.1f} s sem \"recorte\" (coberto {tem:.0%}): olhar quem fala e pôr "
                               f"[{a}, {b}, largura, topo, cx]")
        for x in info.get("duvidas", []):
            print(f"   (dúvida do automático: {x.strip()})")
    # 3. prancha das fotos depois do último efeitos.json/imagens
    efeitos = json.loads((pm / "efeitos.json").read_text(encoding="utf-8")).get("efeitos", [])
    if any(e.get("tipo") in conferir_corte.TIPOS_FOTO for e in efeitos):
        pf = pm / "fotos.jpg"
        novos = [pm / "efeitos.json", pc / "legenda.json"] + [f for f in (pc / "imagens").glob("*") if f.is_file()]
        if not pf.exists() or pf.stat().st_mtime < max(f.stat().st_mtime for f in novos if f.exists()):
            motivos.append("a prancha das fotos (fotos.jpg) é mais velha que os efeitos/fotos: rodar com --preparar e OLHAR")
    # 4. conferência
    erros, avisos, mapa = conferir_corte.conferir_corte(ep, corte, com_selo=False)
    for x in avisos:
        print("   aviso:", x)
    for x in erros:
        if x.startswith(conferir_corte.FIXO) or not corte.get("conferencia_aceita"):
            motivos.append(x)
    return motivos


def main():
    # 01/12/2026: --liberar-resto e --pular (corte que não tem
    # como sair: fica marcado com o motivo e não segura mais a ordem; AVISAR ele)
    if "--liberar-resto" in sys.argv:
        ep = Episodio([a for a in sys.argv[1:] if not a.startswith("--")][0])
        ep.mudar_plano(liberado_resto=True)
        print("liberado: do 6º corte em diante já pode pôr selo (ele aprovou os 5 primeiros ou mandou fazer o resto)")
        return 0
    if "--pular" in sys.argv:
        k = sys.argv.index("--pular")
        livres = [a for a in sys.argv[1:k] if not a.startswith("--")]
        motivo = " ".join(sys.argv[k + 1:]).strip()
        if len(livres) < 2 or not motivo:
            print('uso: selo.py <ep> <id> --pular "motivo"')
            return 2
        ep = Episodio(livres[0])
        ep.mudar_corte(int(livres[1]), pulado=motivo)
        print(f"corte {livres[1]} PULADO ({motivo}). AVISE ele agora: número do corte e o motivo.")
        return 0
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) < 2:
        print(__doc__)
        return 2
    ep = Episodio(args[0])
    falhou = 0
    for cid in map(int, args[1:]):
        print(f"\n=== corte {cid} ===")
        # 01/12/2026: corte aprovado não se abre nem se confere
        c0 = ep.corte(cid)
        if c0.get("ok_revisao") or c0.get("entregue"):
            print("   pulado: corte APROVADO por ele (não se confere nem se mexe)")
            continue
        if "--preparar" in sys.argv:
            if not preparar(ep, cid):
                falhou += 1
            continue
        motivos = conferir(ep, cid)
        if motivos:
            falhou += 1
            print("   ✗ SEM SELO:")
            for x in motivos:
                print("     -", x)
            continue
        corte = ep.corte(cid)
        cam, fot = selos.selos_do_corte(ep, corte)
        ep.mudar_corte(cid, camera_ok=cam, fotos_ok=fot, efeitos_ok=True)
        print("   ✓ SELO POSTO: o app pode gerar este corte")
    return 1 if falhou else 0


if __name__ == "__main__":
    sys.exit(main())
