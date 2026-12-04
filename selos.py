"""SELOS DO CORTE.

Antes, "camera_ok": true era só uma marca que o Claude punha à mão (sem prova nenhuma) e valia para sempre, mesmo
depois de mudar os trechos ou o recorte. Agora a marca é um SELO: um código tirado de tudo o que muda a câmera (ou as
fotos/efeitos). Se qualquer coisa mudar depois, o selo deixa de bater e o corte volta para o Claude conferir de novo
(o app não gera). Quem põe o selo é só o `selo.py`, e ele só põe depois de conferir que:
  - a câmera foi preparada com o corte como está AGORA, a prancha de quem fala foi feita DEPOIS, e toda cena aberta
    (mesa, plano geral) tem "recorte" com o x de quem fala (o automático erra nessas cenas);
  - a prancha das fotos (foto + frase em que entra) foi feita depois do último efeitos.json;
  - a conferência (conferir_corte.py) não acha erro.

Só usa o Python padrão (roda no Python do app e no do editor).
"""
import hashlib
import json
from pathlib import Path

# campos do corte e do plano que mudam a câmera
CAMERA_CORTE = ("trechos", "velocidade", "recorte", "centro", "camera", "capcut", "fechada_inteira")
CAMERA_PLANO = ("video", "esconder", "capcut", "fechada_inteira", "video_menor", "pessoas")


def _h(*partes):
    s = hashlib.sha1()
    for p in partes:
        s.update(p if isinstance(p, bytes) else json.dumps(p, sort_keys=True, ensure_ascii=False).encode())
        s.update(b"|")
    return s.hexdigest()[:16]


def _ler(arq):
    try:
        return Path(arq).read_bytes()
    except OSError:
        return b""


def hash_camera(pasta_corte, corte, plano):
    return _h({k: corte.get(k) for k in CAMERA_CORTE}, {k: plano.get(k) for k in CAMERA_PLANO},
              _ler(Path(pasta_corte) / "legenda.json"))


def hash_fotos(pasta_corte, pasta_motion):
    imagens = Path(pasta_corte) / "imagens"
    arquivos = sorted((f.name, f.stat().st_size) for f in imagens.glob("*") if f.is_file()) if imagens.is_dir() else []
    return _h(_ler(Path(pasta_motion) / "efeitos.json"), arquivos, _ler(Path(pasta_corte) / "legenda.json"))


def selos_do_corte(ep, corte, plano=None):
    """(hash_camera, hash_fotos) do corte como está agora."""
    plano = plano or ep.plano()
    pc, pm = ep.pasta_corte(corte), ep.pasta_motion(corte)
    return hash_camera(pc, corte, plano), hash_fotos(pc, pm)


def faltando(ep, corte, plano=None):
    """Lista do que está sem selo (vazia = liberado para gerar)."""
    cam, fot = selos_do_corte(ep, corte, plano)
    falta = []
    if corte.get("camera_ok") != cam:
        falta.append("câmera" if not corte.get("camera_ok") else "câmera (o corte mudou depois do selo)")
    if corte.get("fotos_ok") != fot:
        falta.append("fotos/efeitos" if not corte.get("fotos_ok") else "fotos/efeitos (mudaram depois do selo)")
    return falta


def liberado(ep, corte, plano=None):
    try:
        return not faltando(ep, corte, plano)
    except Exception:  # nunca derruba a página por causa do selo
        return False


def _resolvido(ep, c, plano):
    """Corte que já não segura a fila: tem vídeo, selo, foi aprovado/entregue ou foi pulado com motivo."""
    return bool(ep.video_final(c) or c.get("ok_revisao") or c.get("entregue") or c.get("pulado") or liberado(ep, c, plano))


def travas_de_ordem(ep, corte, plano):
    """01/12/2026. Três travas para corte NOVO (sem vídeo ainda); ajuste e refazer
    de corte que já tem vídeo não passam por aqui.
      1. EM ORDEM: só sela o corte N quando os
         anteriores já foram liberados (ou pulados com motivo, avisando ele).
      2. AJUSTE PRIMEIRO: nenhum corte novo enquanto houver ajuste dele em aberto.
      3. 5 PRIMEIROS: só com "so_5_primeiros": true no plano;
         aí o 6º em diante espera ele aprovar os 5 primeiros ou o selo.py --liberar-resto.
    Devolve a lista de motivos (vazia = pode)."""
    if ep.video_final(corte):
        return []
    cid = int(corte["id"])
    ep_nome = ep.nome
    ativos = sorted(ep.ativos(plano), key=lambda c: int(c["id"]))
    motivos = []
    abertos = [c["id"] for c in ativos if c.get("ajuste") and int(c["id"]) != cid
               and not (c.get("ok_revisao") or c.get("entregue"))]
    if abertos:
        motivos.append(f"🔒 AJUSTE PRIMEIRO: ele pediu ajuste no(s) corte(s) {abertos}; fazer o ajuste antes de liberar corte novo")
    faltam = [c["id"] for c in ativos if int(c["id"]) < cid and not _resolvido(ep, c, plano)]
    if faltam:
        motivos.append(f"🔒 EM ORDEM: liberar antes o(s) corte(s) {faltam}, sem pular. Se um não tem como sair: "
                       f"selo.py \"{ep_nome}\" <id> --pular \"motivo\" e AVISAR ele qual e por quê")
    # 01/12/2026: a trava dos 5 primeiros
    # só liga se ele pedir de novo ("so_5_primeiros": true no plano.json)
    primeiros = ativos[:5]
    if plano.get("so_5_primeiros") and not plano.get("liberado_resto") and cid not in [int(c["id"]) for c in primeiros]:
        nao = [c["id"] for c in primeiros if not (c.get("ok_revisao") or c.get("entregue") or c.get("pulado"))]
        if nao:
            motivos.append(f"🔒 5 PRIMEIROS: ele ainda não aprovou o(s) corte(s) {nao}. Mostrar os 5 a ele e esperar; quando ele "
                           f"disser que pode fazer o resto: selo.py \"{ep_nome}\" --liberar-resto")
    return motivos
