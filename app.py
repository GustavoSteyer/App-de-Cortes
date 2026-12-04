"""
Cortes PRO: o painel para fazer os cortes do Conteúdo Automotivo.

Rode com:  .venv/bin/python app.py   e abra http://127.0.0.1:5050

O caminho (pedido do usuário em 06/10/2026, igual ao protótipo):
  1. Vídeo longo: transcrever + quem fala → "Achar os melhores cortes" (o Claude escolhe os cortes,
     corrige a legenda, faz a lista de imagens e baixa as imagens (15/10/2026); o app gera a legenda e
     sincroniza sozinho).
  2. Imagens e Vídeos: ele solta as imagens e clica "Gerar os cortes".
  3. Revisar cortes: assiste, pede ajuste ou aprova (aprovado vai para Documentos/2) Editado).
  4. Cortes prontos.
"""
import json
import re
import shutil
import subprocess
import threading
import time
import urllib.parse
from pathlib import Path

from flask import Flask, abort, jsonify, redirect, render_template, request, send_file, url_for

import conferir_corte
import editor
import episodios
import tarefas
from episodios import Episodio

app = Flask(__name__)
app.config["TEMPLATES_AUTO_RELOAD"] = True  # mudanças nas telas aparecem sem religar o app
app.config["SEND_FILE_MAX_AGE_DEFAULT"] = 0  # o navegador sempre pega o estilo mais novo

NOMES_ETAPAS = ["Vídeo longo", "Imagens e Vídeos", "Revisar cortes", "Cortes prontos"]


def passos_da_barra(ep=None):
    """As etapas da barra lateral: [(número da etapa, nome)]. No jeito novo não tem "Imagens e Vídeos"."""
    if ep is None or ep.motion:
        return [(1, "Vídeo longo"), (3, "Revisar cortes"), (4, "Cortes prontos")]
    return list(enumerate(NOMES_ETAPAS, start=1))


# ======================================================================
# Ajudantes
# ======================================================================
def achar_episodio(nome):
    ep = Episodio(nome)
    if not ep.pasta.is_dir():
        abort(404)
    return ep


def salvar_envio(destino):
    """Grava o arquivo que o navegador está enviando, aos pedaços (vídeos longos têm GB)."""
    destino.parent.mkdir(parents=True, exist_ok=True)
    parcial = destino.with_name(destino.name + ".enviando")
    recebido = 0
    with open(parcial, "wb") as f:
        while True:
            pedaco = request.stream.read(8 * 1024 * 1024)
            if not pedaco:
                break
            f.write(pedaco)
            recebido += len(pedaco)
    if request.content_length and recebido < request.content_length:
        parcial.unlink(missing_ok=True)  # o envio foi cancelado no meio: não guarda arquivo pela metade
        return False
    parcial.replace(destino)
    return True


def nome_enviado():
    nome = urllib.parse.unquote(request.headers.get("X-Nome-Arquivo", "arquivo"))
    return Path(nome).name.replace("/", "")


def plano_completo(ep):
    """Garante que o plano tem o caminho do vídeo e da pasta de saída que o editor precisa."""
    ep.mudar_plano(video=str(ep.video()), saida=str(ep.pasta_cortes))
    return ep.arquivo_plano


OUVINDO = Path(__file__).resolve().parent / ".claude_ouvindo"


AVISADOS = Path(__file__).resolve().parent / ".claude_avisados.json"


def claude_ouvindo():
    """Tem uma conversa do Claude rodando AGORA o vigiar_pedidos.py (ele marca .claude_ouvindo a cada 5 s).
    24/11/2026: antes valia 30 min, e uma conversa que já tinha parado de ouvir às 9:14 ainda "contava" às 9:38:
    o app achou que tinha alguém ouvindo, não avisou nada e a barra ficou parada em 95% por quase 2 h. Agora só
    vale se a marca for dos últimos 90 s. Se o pedido ficar guardado, o vigia pega assim que for ligado."""
    try:
        return time.time() - float(OUVINDO.read_text()) < 90
    except (OSError, ValueError):
        return False


def claude_recebeu(chave):
    """O vigia já entregou ESTE pedido ao Claude (mesma chave do vigiar_pedidos.py, ex.: '3|preparar|1795538304')."""
    try:
        return chave in json.loads(AVISADOS.read_text())
    except (OSError, ValueError):
        return False


def situacao_escolha(ep, achar):
    """24/11/2026: a barra "Escolhendo os melhores cortes" diz a verdade em vez de ficar parada em 95%.
    (pct, texto): ninguém ouvindo / pedido entregue ao Claude e há quantos minutos."""
    if not achar.exists():
        return 0, "0%"
    desde = time.time() - achar.stat().st_mtime
    pct = pct_estimado(desde, 20 * 60)
    minutos = int(desde // 60)
    if claude_recebeu(f"{ep.nome}|preparar|{achar.stat().st_mtime:.0f}"):
        return pct, f"O Claude está escolhendo ({minutos} min)"
    if claude_ouvindo():
        return pct, "Enviando para o Claude…"
    return pct, "⚠️ Nenhuma conversa do Claude ouvindo: abra o Claude e escreva “faça os cortes”"


def pedir_ao_claude(texto, ep=None, tipo=None, alvo=None):
    """20/10/2026: nada de copiar e abrir o Claude. O pedido já
    está guardado (o "ajuste" no corte / o .achar) e a conversa do Claude que está ouvindo (vigiar_pedidos.py) pega
    sozinha e escreve "Arrumando corte N" no chat. Sem conversa ouvindo, o app roda o Claude Code sozinho
    (claude_auto.py, se ele tiver feito login no terminal); senão o pedido espera a próxima conversa."""
    if claude_ouvindo():
        return "conversa"
    if ep is not None and tipo:
        import claude_auto
        if claude_auto.cli():
            claude_auto.pedir(ep.nome, ep.pasta_tarefas, tipo, alvo, texto, lambda: None)
            return "sozinho"
    return "esperando"


def versao(ep):
    """Muda sempre que algum arquivo importante do episódio muda (a página se atualiza sozinha)."""
    marcas = []
    for arq in [ep.arquivo_plano, ep.transcricao(), ep.pasta / "vozes.json", ep.pasta / ".achar", ep.arquivo_config]:
        if arq and arq.exists():
            marcas.append(arq.stat().st_mtime)
    if ep.pasta_cortes.exists():
        for arq in [*ep.pasta_cortes.glob("*/*"), *ep.pasta_cortes.glob("*/motion/*.json")]:
            if arq.suffix in (".json", ".mp4", ".jpg"):
                marcas.append(arq.stat().st_mtime)
    situacoes = [f"{t.situacao}:{t.passo_atual}" for t in tarefas.do_episodio(ep.nome)]
    return f"{max(marcas, default=0):.3f}-{len(marcas)}-{','.join(situacoes)}"


# ======================================================================
# Tarefas que o app roda sozinho (em segundo plano, uma de cada vez)
# ======================================================================
def comecar_transcricao(ep):
    """Etapa 1: transcrever e já descobrir quem fala (a câmera vai em quem fala pela voz)."""
    marca = ep.pasta / ".transcricao_cancelada"
    marca.unlink(missing_ok=True)
    # o vozes.py só precisa saber qual é o vídeo; ele grava o vozes.json nesta mesma pasta
    plano_vozes = ep.pasta / ".plano_vozes.json"
    plano_vozes.write_text(json.dumps({"video": str(ep.video()), "cortes": []}), encoding="utf-8")

    def ao_cancelar():
        marca.touch()  # lembra que foi cancelada, mesmo se o app for religado
        for wav in (ep.pasta / "transcricao").glob("*.wav"):
            wav.unlink(missing_ok=True)  # o áudio temporário que o transcritor deixa

    passos = []
    if not ep.transcricao():
        passos.append(("Transcrevendo a fala", editor.transcrever(ep.video())))
    if not ep.motion:  # jeito novo: a câmera vai pela boca + som (o vozes.py é só do jeito antigo e leva ~17 min)
        passos.append(("Identificando quem está falando", editor.vozes(plano_vozes, 3)))
    passos.append(("Terminando", lambda log: (ep.pasta / ".vozes_pessoas").write_text("3")))
    tarefas.nova(ep.nome, "Transcrever o vídeo longo", passos, ep.pasta_tarefas,
                 tipo="transcricao", ao_cancelar=ao_cancelar)


def tarefa_vozes(ep, pessoas):
    """O Claude viu que fala outro número de pessoas: separa as vozes de novo."""
    plano_arq = plano_completo(ep)
    return tarefas.nova(ep.nome, "Identificar quem fala", [
        ("Identificando quem está falando", editor.vozes(plano_arq, pessoas)),
        ("Terminando", lambda log: (ep.pasta / ".vozes_pessoas").write_text(str(pessoas))),
    ], ep.pasta_tarefas, tipo="vozes")


def tarefa_legendas(ep, ids):
    plano_arq = plano_completo(ep)
    return tarefas.nova(ep.nome, f"Gerar as legendas dos cortes {', '.join(ids)}", [
        ("Gerando as legendas", editor.legendas(plano_arq, ids)),
    ], ep.pasta_tarefas, tipo="preparo")


def tarefa_sincronizar(ep, ids):
    """Sincroniza a legenda com a fala e deixa o corte com 1:03 a 1:05."""
    plano_arq = plano_completo(ep)

    def ajustar_duracao(log):
        saida = subprocess.run(editor.enxugar_pausas(plano_arq, ids), capture_output=True,
                               text=True, env=editor.AMBIENTE)
        log.write(saida.stdout + saida.stderr)
        if saida.returncode != 0:
            raise RuntimeError("não consegui medir as pausas")
        for linha in saida.stdout.splitlines():
            if not linha.startswith("{"):
                continue
            r = json.loads(linha)
            if 61 <= r["antes"] <= 65:
                log.write(f"corte {r['id']}: já tem {r['antes']} s, fica como está\n")
                ep.mudar_corte(r["id"], duracao_ok=True)
                continue
            proc = subprocess.run(editor.ajustar_trechos(plano_arq, r["id"], json.dumps(r["trechos"])),
                                  stdout=log, stderr=subprocess.STDOUT, env=editor.AMBIENTE)
            if proc.returncode != 0:
                raise RuntimeError(f"não consegui ajustar o corte {r['id']}")
            ep.mudar_corte(r["id"], velocidade=r["velocidade"], duracao_ok=True)
            log.write(f"corte {r['id']}: {r['antes']} s → {r['final']} s (velocidade {r['velocidade']}x)\n")

    return tarefas.nova(ep.nome, f"Sincronizar os cortes {', '.join(ids)}", [
        ("Sincronizando a legenda com a fala", editor.alinhar(plano_arq, ids)),
        ("Tirando as pausas e ajustando a duração", ajustar_duracao),
    ], ep.pasta_tarefas, tipo="preparo")


# Campos do corte que não mudam o vídeo (marcas de situação e o texto do post)
FORA_DO_VIDEO = {"refazer", "aprovado", "ok_revisao", "entregue", "ajuste", "ajustado", "ajuste_em", "ajuste_prints", "imagens_ok",
                 "esperando_recorte", "recortes_ok", "legenda_ok", "duracao_ok", "buscando_midias",
                 "post", "resumo", "tema", "efeitos_ok", "conferencia_aceita", "camera_ok", "fotos_ok", "pulado"}


def assinatura(ep, corte):
    """Tudo o que muda o vídeo de um corte: o corte no plano (sem as marcas de situação) e a data/tamanho
    da legenda.json e de cada mídia (ele pode soltar outra foto com o mesmo nome)."""
    dados = {k: v for k, v in corte.items() if k not in FORA_DO_VIDEO}
    pasta = ep.pasta_corte(corte)
    arquivos = []
    nomes = ["legenda.json"] + [m["arquivo"] for m in corte.get("imagens", []) if m.get("arquivo")]
    if ep.motion:  # jeito novo: os efeitos, a capa e as fotos que o Claude baixou
        nomes = ["legenda.json", "motion/efeitos.json"] + \
                sorted(f"imagens/{f.name}" for f in (pasta / "imagens").glob("*") if f.is_file())
    for nome in nomes:
        try:
            info = (pasta / nome).stat()
            arquivos.append([nome, info.st_mtime_ns, info.st_size])
        except OSError:
            arquivos.append([nome, None, None])
    return json.dumps([dados, arquivos], sort_keys=True, ensure_ascii=False)


def tarefa_renderizar(ep, ids):
    if ep.motion:
        return tarefa_renderizar_motion(ep, ids)
    plano_arq = plano_completo(ep)
    antes = {}  # assinatura de cada corte na hora em que o editar.py começa (é quando ele lê o plano)

    def comecar(cid):
        def guardar(log):
            antes[cid] = assinatura(ep, ep.corte(cid))
        return guardar

    def pronto(cid):
        def marcar(log):  # 25/11/2026: ler+mudar+gravar juntos, sem um clique dele no meio apagar o pedido
            with episodios._trava_plano:
                _marcar(log)

        def _marcar(log):
            plano = ep.plano()
            corte = ep.corte(cid, plano)
            if assinatura(ep, corte) == antes.get(cid):
                corte.pop("refazer", None)
            else:
                # 15/10/2026: ele trocou uma mídia (ou o Claude mudou o corte) enquanto este vídeo era gerado.
                # Antes o "refazer" sumia aqui e o vídeo ficava com a imagem antiga; agora gera de novo.
                corte["refazer"] = True
                log.write("O corte mudou enquanto era gerado: vai ser gerado de novo\n")
            ep.salvar_plano(plano)
        return marcar

    passos = []
    for cid in ids:
        passos.append((f"Preparando o corte {cid}", comecar(cid)))
        passos.append((f"Gerando o corte {cid}", editor.renderizar(plano_arq, [cid])))
        passos.append((f"Terminando o corte {cid}", pronto(cid)))
    return tarefas.nova(ep.nome, f"Gerar os cortes {', '.join(ids)}", passos, ep.pasta_tarefas, tipo="gerar")


def tarefa_renderizar_motion(ep, ids):
    """Jeito novo (16/10/2026): para cada corte, prepara (trechos + rastreio + dados), gera o vídeo e a capa no
    Remotion (projeto ./motion) e confere (faixas pretas, queixo x legenda). O vídeo só vira o "final" no fim
    (se o Mac desligar no meio, nada fica pela metade)."""
    plano_arq = plano_completo(ep)
    tema = ep.perfil
    antes = {}

    def comecar(cid):
        def guardar(log):
            antes[cid] = assinatura(ep, ep.corte(cid))
            pm = ep.pasta_motion(ep.corte(cid))
            if not (pm / "efeitos.json").exists():
                raise RuntimeError(f"o corte {cid} ainda não tem os efeitos (motion/efeitos.json)")
            # 25/11/2026 (revisão completa): conferência automática das regras do manual antes de gastar o render
            corte = ep.corte(cid)
            erros, avisos, mapa = conferir_corte.conferir_corte(ep, corte)
            for x in avisos:
                log.write(f"aviso: {x}\n")
            for x in mapa:
                log.write(f"foto: {x}\n")
            # 26/11/2026: erro com 🔒 (selo, foto longa, efeito proibido/repetido...) NUNCA se libera com "conferencia_aceita"
            fixos = [x for x in erros if x.startswith(conferir_corte.FIXO)]
            if fixos or (erros and not corte.get("conferencia_aceita")):
                for x in erros:
                    log.write(f"ERRO DA CONFERÊNCIA: {x}\n")
                raise RuntimeError("a conferência achou erro de regra: " + "; ".join(erros))
        return guardar

    def pronto(cid):
        def marcar(log):  # 25/11/2026: ler+mudar+gravar juntos, sem um clique dele no meio apagar o pedido
            with episodios._trava_plano:
                _marcar(log)

        def _marcar(log):
            plano = ep.plano()
            corte = ep.corte(cid, plano)
            pm = ep.pasta_motion(corte)
            novo = pm / "video.mp4"
            if not novo.exists():
                raise RuntimeError("o vídeo não foi gerado")
            final = ep.pasta_corte(corte) / (ep.nome_pasta_corte(corte) + ".mp4")
            novo.replace(final)
            if assinatura(ep, corte) == antes.get(cid):
                corte.pop("refazer", None)
            else:  # o Claude mudou o corte (ou as fotos) enquanto era gerado: gera de novo
                corte["refazer"] = True
                log.write("O corte mudou enquanto era gerado: vai ser gerado de novo\n")
            ep.salvar_plano(plano)
        return marcar

    passos = []
    for cid in ids:
        corte = ep.corte(cid)
        pm = ep.pasta_motion(corte)
        props, publico = pm / "props.json", pm / "public"
        passos.append((f"Preparando o corte {cid}", comecar(cid)))
        passos.append((f"Juntando os trechos e seguindo o rosto do corte {cid}", editor.preparar_motion(plano_arq, cid)))
        passos.append((f"Gerando o corte {cid}", editor.remotion_video(pm / "video.mp4", props, publico, tema)))
        passos.append((f"Conferindo o corte {cid}", editor.conferir_motion(pm / "video.mp4", pm / "conferencia.json", pm / "pulos.txt")))
        passos.append((f"Terminando o corte {cid}", pronto(cid)))
    return tarefas.nova(ep.nome, f"Gerar os cortes {', '.join(ids)}", passos, ep.pasta_tarefas, tipo="gerar")


def avancar(ep):
    """O que o app faz sozinho, sem ninguém clicar: legenda, sincronizar e gerar o vídeo.
    Só nos episódios em que ele clicou "Achar os melhores cortes"."""
    if tarefas.ocupado(ep.nome) or not (ep.pasta / ".achar").exists():
        return
    plano = ep.plano()
    if not plano or not ep.cortes(plano):
        return
    feitas = tarefas.do_episodio(ep.nome)

    def ja_falhou(chave):  # não fica repetindo uma tarefa que deu erro ou que ele cancelou
        # 25/11/2026: render que TRAVOU (Mac dormiu, Chrome do Remotion pendurado) é tentado de novo até 2 vezes
        falhas = [t for t in feitas if t.chave == chave and t.situacao in ("erro", "cancelada")]
        travadas = [t for t in falhas if t.situacao == "erro" and "TRAVOU" in (t.erro or "")]
        return len(falhas) > len(travadas) or len(travadas) >= 3

    pessoas = int(plano.get("pessoas", 3))
    pessoas_feitas = ep.pasta / ".vozes_pessoas"
    if not ep.motion and pessoas_feitas.exists() and pessoas_feitas.read_text().strip() != str(pessoas):
        chave = ("vozes", pessoas)
        if not ja_falhou(chave):
            tarefa_vozes(ep, pessoas).chave = chave
            return

    etapas = {str(c["id"]): ep.etapa(c, plano) for c in ep.ativos(plano)}
    for etapa, fazer in (("legenda", tarefa_legendas), ("sincronizar", tarefa_sincronizar),
                         ("renderizar", tarefa_renderizar)):
        ids = [cid for cid, e in etapas.items() if e == etapa]
        if etapa == "renderizar" and ep.motion:
            # 19/10/2026: um corte por tarefa. Se um corte dá erro,
            # os outros continuam; o que falhou não é repetido sozinho (aparece em vermelho no topo).
            # Ordem:
            # 1º) corte em que ELE pediu ajuste e o vídeo ainda é mais velho que o pedido (o pedido mais antigo primeiro);
            # 2º) os outros com "refazer"; 3º) os que ainda não têm vídeo.
            def ordem(cid):
                c = ep.corte(int(cid), plano)
                final = ep.video_final(c)
                pedido = float(c.get("ajuste_em") or 0)
                if pedido and (not final or final.stat().st_mtime < pedido):
                    return (0, pedido)
                return (1 if c.get("refazer") else 2, int(cid))
            ids.sort(key=ordem)
            # 03/12/2026: corte NOVO (sem vídeo) só é gerado quando todos os
            # anteriores já têm vídeo (ou foram pulados/aprovados/entregues). Se um anterior perdeu o selo ou deu
            # erro, os novos de número maior esperam; ajuste e refazer de quem já tem vídeo continuam normais.
            sem_video = [int(c["id"]) for c in ep.ativos(plano) if not (ep.video_final(c) or c.get("pulado")
                         or c.get("ok_revisao") or c.get("entregue"))]
            primeiro = min(sem_video, default=None)
            for cid in ids:
                if int(cid) in sem_video and int(cid) != primeiro:
                    continue
                chave = (etapa, (cid,))
                if not ja_falhou(chave):
                    fazer(ep, [cid]).chave = chave
                    return
            continue
        chave = (etapa, tuple(ids))
        if ids and not ja_falhou(chave):
            fazer(ep, ids).chave = chave
            return


def automatico():
    while True:
        time.sleep(4)
        for ep in episodios.todos():
            try:
                avancar(ep)
            except Exception as e:  # um episódio com problema não pode parar os outros
                print(f"[automático] {ep.nome}: {e}")


# ======================================================================
# Páginas
# ======================================================================
@app.route("/")
def inicio():
    lista = [e.resumo() for e in episodios.todos()]
    return render_template("inicio.html", episodios=lista, editor_ok=editor.editor_existe(),
                           motion_ok=editor.motion_existe(), passos=passos_da_barra(),
                           perfis={k: v["nome"] for k, v in episodios.PERFIS.items()})


def duracao_do_video(ep):
    """Duração do vídeo longo em segundos (guardada num arquivinho para não medir toda hora)."""
    guardado = ep.pasta / ".duracao"
    if guardado.exists():
        return float(guardado.read_text())
    saida = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                            str(ep.video())], capture_output=True, text=True, env=editor.AMBIENTE)
    try:
        segundos = float(saida.stdout.strip())
    except ValueError:
        return 7200.0
    guardado.write_text(str(segundos))
    return segundos


def pct_estimado(passou, previsto):
    """Quando o programa não diz quanto falta: anda pelo tempo e para em 95% até terminar de verdade."""
    return max(0, min(95, int(100 * passou / max(previsto, 1))))


def estado_etapa1(ep, plano):
    """As 4 barras da etapa 1, sempre de 0 a 100: {"st": texto, "pct": número}."""
    transc = next((t for t in tarefas.do_episodio(ep.nome) if t.tipo == "transcricao"), None)
    rodando = transc and transc.situacao in ("rodando", "pausada", "na fila")
    dur = duracao_do_video(ep) if ep.video() else 7200.0

    def progresso(passo):
        """Quanto do passo já foi feito (0 a 99), lendo o registro da tarefa."""
        texto = transc.log.read_text(errors="replace") if transc.log.exists() else ""
        trecho = texto[texto.rfind(f"== {passo} =="):]
        segundos = transc.resumo()["segundos"]
        if passo == "Transcrevendo a fala":
            if editor.na_nuvem(editor.MODELO_FALA):
                return 0, "baixando do iCloud…"
            achados = re.findall(r"progress =\s*(\d+)%", trecho)
            if achados:  # o whisper diz a porcentagem
                return min(99, int(achados[-1])), None
            return pct_estimado(segundos, dur / 8), None  # senão, pelo tempo (~8x mais rápido que o vídeo)
        # quem fala: o vozes.py só escreve no registro no fim, então vai pelo tempo
        # (medido em 07/10/2026: 17 min para um vídeo de 2h10)
        return pct_estimado(segundos, dur / 7.5), None

    def barra(pronto, passo):
        if pronto:
            return {"st": "Pronto", "pct": 100}
        if rodando and transc.passo_atual == passo:
            pct, aviso = progresso(passo)
            if transc.situacao == "pausada":
                return {"st": f"pausado · {pct}%", "pct": pct}
            return {"st": aviso or f"{pct}%", "pct": pct}
        return {"st": "aguardando", "pct": 0}

    tem_cortes = bool(plano and ep.cortes(plano))
    preparo = ep.preparo()
    achar = ep.pasta / ".achar"
    # o Claude leva uns 20 min para ler tudo e escolher; o texto diz se alguém está ouvindo (24/11/2026)
    escolhendo, texto_escolha = (100, "Pronto") if tem_cortes else situacao_escolha(ep, achar)
    return {
        "transcricao": barra(ep.transcricao() is not None, "Transcrevendo a fala"),
        # jeito novo: não roda o vozes.py (a barra fica pronta junto com a transcrição e nem aparece na tela)
        "vozes": barra(ep.tem_vozes() or (ep.motion and not rodando and ep.transcricao() is not None)
                       or (not rodando and ep.transcricao() is not None and transc is not None
                           and transc.situacao == "erro"), "Identificando quem está falando"),
        "tarefa": transc.resumo() if transc else None,
        "rodando": bool(rodando),
        "pediu": achar.exists(),
        "escolhendo": {"st": texto_escolha, "pct": escolhendo},
        "motion": ep.motion,
        "preparando": {"st": "Pronto" if preparo == 100 else (f"{preparo}%" if tem_cortes else "aguardando"),
                       "pct": preparo},
        "pronto": tem_cortes and preparo == 100,
    }


ETAPAS_REFAZENDO = ("legenda", "legenda_claude", "sincronizar", "efeitos_claude")


def erros_que_valem(ep):
    """25/11/2026: o aviso vermelho só mostra o erro que
    ainda vale. Some quando a mesma tarefa (mesmo corte) já foi feita de novo com sucesso depois, ou quando ela vai ser
    tentada de novo sozinha (TRAVOU)."""
    todas = tarefas.do_episodio(ep.nome)
    valem = []
    for t in todas:
        if t.situacao != "erro":
            continue
        refeita = any(o.chave == t.chave and o.situacao in ("pronta", "rodando", "na fila") and (o.inicio or 9e18) > (t.inicio or 0)
                      for o in todas if o is not t)
        # 26/11/2026: a sincronização dos 20 cortes parou
        # porque um corte mudou no meio; a nova rodada saiu sem ele (chave diferente) e o aviso ficava para sempre.
        # Agora também some quando NENHUM corte daquela tarefa está mais na etapa que deu erro (já passou ou voltou).
        if not refeita and isinstance(t.chave, tuple) and len(t.chave) == 2 and t.chave[0] in ("legenda", "sincronizar", "renderizar"):
            try:
                plano = ep.plano()
                refeita = all(ep.etapa(ep.corte(int(cid), plano), plano) != t.chave[0] for cid in t.chave[1])
            except Exception:
                pass
        if not refeita and "TRAVOU" not in (t.erro or ""):
            valem.append(t.resumo())
    return valem[:2]


def ajuste_pronto(ep, corte, etapa):
    """25/11/2026: o "Ajuste pronto" só aparece quando o
    VÍDEO NOVO existe de verdade: o corte não está mais refazendo/na fila e o .mp4 é mais novo que o pedido de ajuste.
    Antes bastava o Claude marcar "ajustado" e a tela dizia "pronto" com o vídeo antigo."""
    if not corte.get("ajustado") or corte.get("refazer"):
        return False
    if etapa == "ajuste_claude" or etapa in ETAPAS_REFAZENDO or etapa == "renderizar":
        return False
    final = ep.video_final(corte)
    return bool(final) and final.stat().st_mtime > float(corte.get("ajuste_em") or 0)


def pct_ajuste(corte, etapa, ep=None):
    """Barra "Ajustando o corte" de 0 a 100: o Claude refaz (até 60%) e o app gera o vídeo de novo (60 a 99%).
    08/10/2026: antes a parte do vídeo andava pelo tempo desde o pedido e cortes que só estavam na fila
    apareciam em 98%. Agora: na fila = 60%; sendo gerado = anda pelo tempo médio dos outros cortes."""
    if etapa == "ajuste_claude" or etapa in ETAPAS_REFAZENDO:
        return int(0.6 * pct_estimado(time.time() - corte.get("ajuste_em", time.time()), 8 * 60))
    if etapa != "renderizar":
        return 100
    tarefa = next((t for t in tarefas.do_episodio(ep.nome) if t.tipo == "gerar"
                   and t.situacao in ("rodando", "pausada")), None) if ep else None
    if not tarefa or tarefa.passo_atual != f"Gerando o corte {corte['id']}" or not tarefa.passo_inicio:
        return 60  # esperando a vez na fila
    nomes = [q for q, _ in tarefa.passos]
    feitos = sum(1 for q in nomes[:nomes.index(tarefa.passo_atual)] if q.startswith("Gerando o corte"))
    media = (tarefa.passo_inicio - tarefa.inicio) / feitos if feitos else 90
    return 60 + int(39 * min(0.95, (time.time() - tarefa.passo_inicio) / max(media, 30)))


def rotulo_ajuste(ep, corte, etapa, pct):
    """Texto da barra "Ajustando o corte". 01/12/2026: nos passos "Preparando" e "Juntando os trechos e seguindo o rosto" (~2 min) a tela dizia "na fila" com o
    corte já sendo feito. Agora diz "preparando"; "na fila" só quando outro corte está na frente."""
    if not (pct == 60 and etapa == "renderizar"):
        return f"{pct}%"
    tarefa = next((t for t in tarefas.do_episodio(ep.nome) if t.tipo == "gerar"
                   and t.situacao in ("rodando", "pausada")), None)
    passo = (tarefa.passo_atual or "") if tarefa else ""
    if passo.endswith(f"corte {corte['id']}"):
        return "preparando"
    return "na fila"


def progresso_gerar(ep, plano):
    """Barra "Gerando os cortes" de 0 a 100. O editar.py não diz quanto falta, então o corte que está sendo
    gerado anda pelo tempo médio dos que já ficaram prontos nesta tarefa (até 95% daquele corte)."""
    # 01/12/2026: conta sobre TODOS os cortes do episódio
    #, não só os que já foram liberados para gerar.
    alvo = ep.ativos(plano)
    if not alvo:
        return None
    prontos = sum(1 for c in alvo if ep.video_final(c) and not c.get("refazer"))
    tarefa = next((t for t in tarefas.do_episodio(ep.nome)
                   if t.tipo == "gerar" and t.situacao in ("rodando", "pausada", "na fila")), None)
    if not tarefa:
        return None
    parte = 0.0
    if tarefa.situacao != "na fila" and tarefa.passo_atual.startswith("Gerando o corte") and tarefa.passo_inicio:
        nomes = [q for q, _ in tarefa.passos]
        feitos_na_tarefa = sum(1 for q in nomes[:nomes.index(tarefa.passo_atual)] if q.startswith("Gerando o corte"))
        media = (tarefa.passo_inicio - tarefa.inicio) / feitos_na_tarefa if feitos_na_tarefa else 4 * 60
        parte = min(0.95, (time.time() - tarefa.passo_inicio) / max(media, 30))
    pct = min(99, int(100 * (prontos + parte) / len(alvo)))
    o_que = "efeitos e legenda" if ep.motion else "legenda, imagens, zoom e sons"
    return {"st": f"{pct}%", "pct": pct,
            "titulo": f"Gerando os cortes com {o_que} ({prontos} de {len(alvo)} prontos)"}


@app.route("/ep/<nome>")
def pagina_episodio(nome):
    ep = achar_episodio(nome)
    plano = ep.plano() or {}
    cortes = []
    for c in ep.cortes(plano):
        etapa = ep.etapa(c, plano)
        final = ep.video_final(c)
        pasta = ep.nome_pasta_corte(c)
        post = c.get("post") or {}
        midias = ep.midias(c)
        efeitos = ep.efeitos(c) if ep.motion else None
        conf = ep.conferencia_motion(c) if ep.motion and final else None
        cortes.append({
            "c": c,
            "id": c["id"],
            "etapa": etapa,
            "titulo": post.get("titulo") or c.get("titulo", ""),
            "hashtags": post.get("hashtags", []),
            "duracao": episodios.formatar_tempo(ep.duracao(c)),
            "midias": midias,
            "feitas": sum(1 for m in midias if m["arquivo"]),
            "pasta": pasta,
            "final": url_for("arquivo_do_episodio", nome=ep.nome, caminho=f"Cortes/{pasta}/{final.name}")
                     if final else None,
            # 18/11/2026: no ajuste que muda os
            # trechos o corte volta para legenda/sincronizar/efeitos; a barra tem que aparecer nessas etapas também.
            "ajustando": etapa == "ajuste_claude" or (etapa in ETAPAS_REFAZENDO and bool(c.get("ajuste") or c.get("ajustado")))
                         or (etapa == "renderizar" and bool(c.get("ajustado")))
                         or (bool(c.get("ajustado")) and not ajuste_pronto(ep, c, etapa)),
            "ajuste_pronto": ajuste_pronto(ep, c, etapa),
            "pct_ajuste": pct_ajuste(c, etapa, ep),
            "rotulo_ajuste": rotulo_ajuste(ep, c, etapa, pct_ajuste(c, etapa, ep)),
            "creditos": ep.creditos(c),  # 15/10/2026: fotos do Wikimedia que o Claude baixou
            # jeito novo (16/10/2026): quantos efeitos, a capa e o que a conferência achou
            "n_efeitos": len((efeitos or {}).get("efeitos", [])),
            "avisos": avisos_da_conferencia(conf),
            "texto_post": episodios.texto_do_post(c),
            "prints": prints_do_corte(ep, c),
        })
    tudo = [t.resumo() for t in tarefas.do_episodio(ep.nome)]
    gerando = next((t for t in tudo if t["tipo"] == "gerar" and t["situacao"] in ("rodando", "na fila", "pausada")), None)
    etapa_geral = ep.etapa_geral()
    etapa = request.args.get("etapa", type=int) or etapa_geral
    if ep.motion and etapa == 2:  # jeito novo: não tem "Imagens e Vídeos"
        etapa = 3
    return render_template(
        "episodio.html", ep=ep, resumo=ep.resumo(), plano=plano, cortes=cortes,
        etapa=etapa, etapa_geral=etapa_geral, passos=passos_da_barra(ep), motion=ep.motion,
        perfil=episodios.PERFIS[ep.perfil]["nome"],
        nomes_etapas=NOMES_ETAPAS, e1=estado_etapa1(ep, plano), gerando=gerando, barra_gerar=progresso_gerar(ep, plano),
        erros=erros_que_valem(ep), versao=versao(ep),
        transcricao_cancelada=not ep.transcricao() and (ep.pasta / ".transcricao_cancelada").exists(),
        video_longo=url_for("arquivo_do_episodio", nome=ep.nome, caminho=ep.video().name) if ep.video() else "",
    )


# ======================================================================
# Arquivos (vídeos e imagens para mostrar na página)
# ======================================================================
def avisos_da_conferencia(conf):
    """O que a conferência automática achou (jeito novo): frases curtas para o cartão do corte."""
    if not conf:
        return []
    avisos = []
    if not conf.get("preto", {}).get("ok", True):
        avisos.append("Algo aparece nas faixas pretas")
    q = conf.get("queixo", {})
    if not q.get("ok", True):
        avisos.append(f"Legenda perto do queixo (em {q.get('max_em') if q.get('max', 0) >= q.get('max_pulos', 0) else q.get('max_pulos_em')} s)")
    return avisos


@app.route("/arquivo/<nome>/<path:caminho>")
def arquivo_do_episodio(nome, caminho):
    ep = achar_episodio(nome)
    arq = (ep.pasta / caminho).resolve()
    if ep.pasta.resolve() not in arq.parents or not arq.is_file():
        abort(404)
    return send_file(arq, conditional=True)


# ======================================================================
# Ações (os botões da página chamam estes endereços)
# ======================================================================
@app.route("/api/episodios", methods=["PUT"])
def novo_episodio():
    arquivo = nome_enviado()
    if Path(arquivo).suffix.lower() not in episodios.EXT_VIDEO:
        return jsonify(erro="Envie um vídeo .mp4 ou .mov"), 400
    perfil = request.headers.get("X-Perfil", "")
    if perfil not in episodios.PERFIS:
        return jsonify(erro="Escolha se o vídeo é de Carros ou de Finanças"), 400
    estilo = request.headers.get("X-Estilo", "motion")
    ep = Episodio(episodios.novo_nome(Path(arquivo).stem))
    if not salvar_envio(ep.pasta / arquivo):
        shutil.rmtree(ep.pasta, ignore_errors=True)
        return jsonify(erro="Envio cancelado"), 400
    ep.salvar_config(perfil=perfil, estilo=estilo if estilo in episodios.ESTILOS else "motion")
    comecar_transcricao(ep)
    return jsonify(endereco=url_for("pagina_episodio", nome=ep.nome))


@app.route("/api/ep/<nome>/transcrever", methods=["POST"])
def transcrever_de_novo(nome):
    ep = achar_episodio(nome)
    comecar_transcricao(ep)
    return jsonify(ok=True)


@app.route("/api/ep/<nome>/achar", methods=["POST"])
def achar_cortes(nome):
    """Botão "Achar os melhores cortes": o pedido vai sozinho para o Claude (sem copiar e colar, 20/10/2026)."""
    ep = achar_episodio(nome)
    (ep.pasta / ".achar").touch()
    if ep.motion:
        perfil = episodios.PERFIS[ep.perfil]["nome"]
        texto = (f'Claude, prepare o episódio "{ep.nome}" no Cortes PRO (perfil {perfil}, jeito novo com efeitos '
                 f'motion): ache os melhores cortes, corrija as legendas, baixe as fotos e monte os efeitos de cada corte.')
    else:
        texto = (f'Claude, prepare o episódio "{ep.nome}" no Cortes PRO: ache os melhores cortes, '
                 f'corrija as legendas, faça a lista de imagens e baixe as imagens.')
    return jsonify(ok=True, claude=pedir_ao_claude(texto, ep, "preparar", None))


@app.route("/api/ep/<nome>/corte/<int:cid>/tirar", methods=["POST"])
def tirar_corte(nome, cid):
    """ "✕ Não quero este corte" (tirar=true) e "Trazer de volta" (tirar=false)."""
    ep = achar_episodio(nome)
    ep.mudar_corte(cid, aprovado=not request.json.get("tirar"))
    return jsonify(ok=True)


@app.route("/api/ep/<nome>/corte/<int:cid>/midia/<int:n>", methods=["PUT"])
def enviar_midia(nome, cid, n):
    ep = achar_episodio(nome)
    plano = ep.plano()
    corte = ep.corte(cid, plano)
    arquivo = nome_enviado()
    if Path(arquivo).suffix.lower() not in episodios.EXT_MIDIA:
        return jsonify(erro="Envie uma imagem (jpg, png, webp) ou um vídeo curto (mp4, mov)"), 400
    relativo = f"imagens/{n + 1:02d} - {arquivo}"
    salvar_envio(ep.pasta_corte(corte) / relativo)
    midia = corte["imagens"][n]
    midia["arquivo"] = relativo
    # 15/10/2026: trocou uma que o Claude baixou sozinho: o recorte e o crédito eram da foto antiga
    for campo in ("auto", "fonte", "recorte", "inicio", "escolher"):
        midia.pop(campo, None)
    if corte.get("imagens_ok"):
        corte["refazer"] = True  # trocou imagem de um corte já gerado: gera de novo
    ep.salvar_plano(plano)
    return jsonify(ok=True, arquivo=relativo)


@app.route("/api/ep/<nome>/corte/<int:cid>/midia/<int:n>/remover", methods=["POST"])
def remover_midia(nome, cid, n):
    ep = achar_episodio(nome)
    plano = ep.plano()
    midia = ep.corte(cid, plano)["imagens"][n]
    for campo in ("arquivo", "auto", "fonte", "recorte", "inicio"):  # recorte/crédito eram da foto que saiu
        midia.pop(campo, None)
    ep.salvar_plano(plano)
    return jsonify(ok=True)


@app.route("/api/ep/<nome>/corte/<int:cid>/midia/<int:n>/palavra", methods=["POST"])
def outra_palavra(nome, cid, n):
    """ "Entrar em outra palavra?": a mídia passa a entrar na palavra digitada."""
    ep = achar_episodio(nome)
    plano = ep.plano()
    corte = ep.corte(cid, plano)
    texto = request.json.get("texto", "")
    if not ep.trocar_palavra(corte, n, texto):
        return jsonify(erro=f"“{texto.strip()}” não está neste corte (só no vídeo longo). Escolha outra palavra"), 400
    ep.salvar_plano(plano)
    return jsonify(ok=True)


@app.route("/api/ep/<nome>/gerar", methods=["POST"])
def gerar_cortes(nome):
    """Etapa 2, "Gerar os cortes": gera o vídeo de todos os cortes que ele não tirou."""
    ep = achar_episodio(nome)
    plano = ep.plano()
    ids = [str(c["id"]) for c in ep.ativos(plano) if ep.etapa(c, plano) in ("imagens", "renderizar")]
    if not ids:
        return jsonify(erro="Nenhum corte esperando para ser gerado"), 400
    # 08/10/2026: antes de gerar, o Claude olha cada foto baixada e recorta só o
    # carro/objeto (campo "recorte" da mídia). Quando termina, ele põe "recortes_ok" e chama o gerar.
    falta = [i for i in ids if any(m.get("arquivo") and not m["arquivo"].lower().endswith((".mp4", ".mov", ".webm", ".m4v")) and "recorte" not in m
                                   for m in ep.corte(int(i), plano).get("imagens", []))
             and not ep.corte(int(i), plano).get("recortes_ok")]
    # 09/10/2026: só marca "imagens_ok" (o automático gera) nos que não esperam o recorte. Antes marcava
    # todos e o automático gerava sem os recortes enquanto o Claude ainda ia recortar.
    for c in ep.ativos(plano):
        if str(c["id"]) in ids:
            c["imagens_ok"] = str(c["id"]) not in falta
            c["esperando_recorte"] = str(c["id"]) in falta
    ep.salvar_plano(plano)
    if falta:
        pedir_ao_claude(f'Claude, recorte as imagens dos cortes {", ".join(falta)} do episódio "{ep.nome}" '
                        f'no Cortes PRO (mostrar bem o carro/objeto) e depois gere os cortes.', ep, "recorte", ",".join(falta))
        return jsonify(ok=True, claude=True)
    if not tarefas.ocupado(ep.nome):
        tarefa_renderizar(ep, ids).chave = ("renderizar", tuple(ids))
    return jsonify(ok=True)  # se o app estiver ocupado, o automático gera assim que liberar


@app.route("/api/ep/<nome>/corte/<int:cid>/ajuste", methods=["POST"])
def pedir_ajuste(nome, cid):
    """Etapa 3, "Pedir ajuste": o pedido vai para o Claude, que refaz e o app gera de novo."""
    ep = achar_episodio(nome)
    texto = request.json.get("texto", "").strip()
    corte = ep.corte(cid)
    if not texto and prints_do_corte(ep, corte):
        texto = "(veja os prints)"
    if not texto:
        return jsonify(erro="Escreva o que quer mudar ou solte um print"), 400
    if corte.get("entregue"):  # estava aprovado: sai da pasta de editados até ficar pronto de novo
        episodios.desentregar(corte["entregue"], ep.pasta_prontos())
    # 20/10/2026: os prints que ele soltou vão junto (caminhos completos, para o Claude olhar cada um)
    prints = [str(ep.pasta_corte(corte) / "prints" / p) for p in prints_do_corte(ep, corte)]
    ep.mudar_corte(cid, ajuste=texto, ajuste_prints=prints, ajustado=False, entregue=None, ok_revisao=None, ajuste_em=time.time())
    extra = f" (prints: {'; '.join(prints)})" if prints else ""
    quem = pedir_ao_claude(f'Claude, faça o ajuste do corte {cid} do episódio "{ep.nome}" no Cortes PRO: {texto}{extra}',
                           ep, "ajuste", cid)
    return jsonify(ok=True, claude=quem)


def prints_do_corte(ep, corte):
    """Os prints que ele soltou para o próximo ajuste (os de ajustes já feitos vão para prints/feitos)."""
    pasta = ep.pasta_corte(corte) / "prints"
    return sorted(f.name for f in pasta.glob("*") if f.is_file() and f.suffix.lower() in EXT_PRINT) if pasta.is_dir() else []


EXT_PRINT = {".png", ".jpg", ".jpeg", ".webp", ".heic", ".gif"}


@app.route("/api/ep/<nome>/corte/<int:cid>/print", methods=["PUT"])
def enviar_print(nome, cid):
    """20/10/2026: prints do que ele quer mudar, ao lado do "Pedir ajuste" (pode soltar vários)."""
    ep = achar_episodio(nome)
    corte = ep.corte(cid)
    arquivo = nome_enviado()
    if Path(arquivo).suffix.lower() not in EXT_PRINT:
        return jsonify(erro="Solte uma imagem (png ou jpg)"), 400
    pasta = ep.pasta_corte(corte) / "prints"
    n = len(prints_do_corte(ep, corte)) + 1
    destino = pasta / f"{time.strftime('%H%M%S')}-{n:02d} - {arquivo}"
    salvar_envio(destino)
    return jsonify(ok=True, nome=destino.name)


@app.route("/api/ep/<nome>/corte/<int:cid>/print/remover", methods=["POST"])
def remover_print(nome, cid):
    ep = achar_episodio(nome)
    arq = ep.pasta_corte(ep.corte(cid)) / "prints" / Path(request.json.get("nome", "")).name
    if arq.is_file():
        shutil.move(str(arq), str(Path.home() / ".Trash" / f"print {time.strftime('%H%M%S')} {arq.name}"))
    return jsonify(ok=True)


@app.route("/api/ep/<nome>/corte/<int:cid>/aprovar", methods=["POST"])
def aprovar(nome, cid):
    """Revisar cortes, "Aprovar" (18/11/2026, protótipo aprovado): o corte vai para "Cortes prontos". NÃO vai para a
    pasta Editados: isso só acontece quando ele clica em "Mandar p/ pasta" lá."""
    ep = achar_episodio(nome)
    corte = ep.corte(cid)
    if not ep.video_final(corte):
        return jsonify(erro="O vídeo deste corte ainda não foi gerado"), 400
    ep.mudar_corte(cid, ok_revisao=True, ajustado=False)
    return jsonify(ok=True)


@app.route("/api/ep/<nome>/corte/<int:cid>/entregar", methods=["POST"])
def entregar(nome, cid):
    """Cortes prontos, "Mandar p/ pasta": só agora o vídeo vai para a pasta Editados do perfil, com o nome do jeito dele."""
    ep = achar_episodio(nome)
    corte = ep.corte(cid)
    if not ep.video_final(corte):
        return jsonify(erro="O vídeo deste corte ainda não foi gerado"), 400
    with TRAVA_ENTREGA:  # dois cliques seguidos não pegam o mesmo número
        arquivo = episodios.entregar(ep, corte)
        ep.mudar_corte(cid, entregue=arquivo, ok_revisao=True, ajustado=False)
    return jsonify(ok=True, arquivo=arquivo)


TRAVA_ENTREGA = threading.Lock()


@app.route("/api/ep/<nome>/entregar_todos", methods=["POST"])
def entregar_todos(nome):
    """25/11/2026: botão "Mandar todos p/ pasta". Manda os aprovados que ainda não foram, NA ORDEM DOS CORTES (1, 2, 3...),
    para a numeração da pasta Editados não depender da ordem em que ele clicou."""
    ep = achar_episodio(nome)
    plano = ep.plano()
    enviados = []
    with TRAVA_ENTREGA:
        for c in sorted(plano.get("cortes", []), key=lambda c: int(c["id"])):
            if ep.etapa(c) != "aprovado" or not ep.video_final(c):
                continue
            arquivo = episodios.entregar(ep, c)
            ep.mudar_corte(int(c["id"]), entregue=arquivo, ok_revisao=True, ajustado=False)
            enviados.append(arquivo)
    return jsonify(ok=True, enviados=len(enviados))


@app.route("/api/ep/<nome>/corte/<int:cid>/desentregar", methods=["POST"])
def desentregar(nome, cid):
    """Clicou de novo em "✓ Aprovado": o corte sai de Cortes prontos (e, se já tinha ido para a pasta Editados, o
    arquivo de lá vai para a Lixeira)."""
    ep = achar_episodio(nome)
    corte = ep.corte(cid)
    if corte.get("entregue"):
        episodios.desentregar(corte["entregue"], ep.pasta_prontos())
    ep.mudar_corte(cid, entregue=None, ok_revisao=None)
    return jsonify(ok=True)


@app.route("/api/tarefa/<tarefa_id>/<acao>", methods=["POST"])
def mexer_na_tarefa(tarefa_id, acao):
    """Botões Pausar, Continuar e Cancelar das tarefas em segundo plano."""
    tarefa = tarefas.achar(tarefa_id)
    funcoes = {"pausar": tarefas.pausar, "continuar": tarefas.continuar, "cancelar": tarefas.cancelar}
    if not tarefa or acao not in funcoes:
        abort(404)
    funcoes[acao](tarefa)
    return jsonify(ok=True)


@app.route("/api/ep/<nome>/excluir", methods=["POST"])
def excluir_episodio(nome):
    """Manda o vídeo longo e tudo do episódio para a Lixeira do Mac (dá para recuperar)."""
    ep = achar_episodio(nome)
    for t in tarefas.do_episodio(ep.nome):
        tarefas.cancelar(t)
    for _ in range(20):  # espera os programas pararem antes de mover a pasta
        if not tarefas.ocupado(ep.nome):
            break
        time.sleep(0.5)
    lixeira = Path.home() / ".Trash" / f"Cortes PRO - {ep.nome} {time.strftime('%H%M%S')}"
    shutil.move(str(ep.pasta), str(lixeira))
    return jsonify(ok=True, endereco=url_for("inicio"))


@app.route("/api/ep/<nome>/estado")
def estado(nome):
    """A página pergunta a cada 3 s: se a versão mudou ela recarrega; as barras andam sem recarregar."""
    ep = achar_episodio(nome)
    plano = ep.plano() or {}
    e1 = estado_etapa1(ep, plano)
    barras = {k: e1[k] for k in ("transcricao", "vozes", "escolhendo", "preparando")}
    for c in ep.cortes(plano):
        etapa_c = ep.etapa(c, plano)
        pct = pct_ajuste(c, etapa_c, ep)
        barras[f"ajuste-{c['id']}"] = {"st": rotulo_ajuste(ep, c, etapa_c, pct), "pct": pct}
    gerar = progresso_gerar(ep, plano)
    if gerar:
        barras["gerar"] = gerar
    # 09/10/2026: quando termina de gerar, a página vai sozinha para "Revisar cortes"
    gerando = any(t.tipo == "gerar" and t.situacao in ("rodando", "pausada", "na fila") for t in tarefas.do_episodio(ep.nome))
    return jsonify(versao=versao(ep), barras=barras, gerando=gerando)


@app.template_filter("tempo")
def filtro_tempo(segundos):
    return episodios.formatar_tempo(segundos)


def conferir_videos():
    """Ao ligar: um corte que estava sendo gerado quando o Mac desligou fica com o vídeo pela metade
    (o editar.py grava direto no arquivo final). Vídeo que não abre vai para a Lixeira e é gerado de novo."""
    for ep in episodios.todos():
        for c in ep.cortes():
            final = ep.video_final(c)
            if not final:
                continue
            teste = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                                    str(final)], capture_output=True, text=True, env=editor.AMBIENTE)
            if teste.returncode != 0 or not teste.stdout.strip():
                print(f"[conferir] vídeo quebrado: {final.name}, vai ser gerado de novo")
                shutil.move(str(final), str(Path.home() / ".Trash" / f"quebrado {time.strftime('%H%M%S')} {final.name}"))


if __name__ == "__main__":
    episodios.PASTA_EPISODIOS.mkdir(exist_ok=True)
    # 24/11/2026: em 23/11 o Mac dormiu às 22:26 com a tela apagada e o render travou a noite toda sem dar erro.
    # Enquanto o app estiver aberto, o Mac não dorme sozinho (a tela pode apagar). Some quando o app fecha.
    try:
        import os
        subprocess.Popen(["caffeinate", "-i", "-w", str(os.getpid())])
    except OSError:
        pass
    conferir_videos()
    threading.Thread(target=automatico, daemon=True).start()
    print("Cortes PRO rodando em: http://127.0.0.1:5050")
    app.run(host="127.0.0.1", port=5050, threaded=True)
