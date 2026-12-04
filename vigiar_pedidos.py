"""
O CLAUDE OUVINDO OS PEDIDOS DO APP (20/10/2026; refeito em 26/11/2026). Sem copiar e colar.

Na conversa do Claude, este programa fica rodando em segundo plano:   python3 vigiar_pedidos.py
Ele marca `.claude_ouvindo` a cada 5 s (o app sabe que tem alguém ouvindo). Quando aparece algo para o Claude fazer,
ele escreve e TERMINA; o Claude acorda na conversa, faz TUDO o que está na lista e liga o programa de novo.

26/11/2026. O que estava errado e o que mudou:
  - antes um pedido avisado UMA vez nunca mais era avisado, mesmo se o Claude não fizesse: agora o que continua aberto
    é avisado DE NOVO a cada 15 min ("AINDA ABERTO há N min"), até sair do plano;
  - antes só avisava o pedido; agora também avisa o ajuste que foi fechado mas cujo vídeo novo não saiu (render com
    erro, corte sem selo, fila parada), e o corte que deu ERRO no render;
  - toda saída termina com a lista COMPLETA do que está aberto (não só o novo), para nada ficar esquecido.
Só usa o Python normal do Mac.
"""
import json
import sys
import time
from pathlib import Path

APP = Path(__file__).resolve().parent
sys.path.insert(0, str(APP))
EPISODIOS = APP / "Episodios"
OUVINDO = APP / ".claude_ouvindo"
AVISADOS = APP / ".claude_avisados.json"
REAVISO = 15 * 60       # o que continua aberto é avisado de novo depois disso
PARADO = 25 * 60        # ajuste fechado e o vídeo novo não saiu depois disso = parado
ERRO_RECENTE = 6 * 3600  # erros de render das últimas 6 h


def _ultimo_erro(log):
    """Texto do ERRO se o log terminou com erro (a tarefa parou ali), senão None."""
    try:
        linhas = [x for x in log.read_text(errors="replace").splitlines() if x.strip()]
    except OSError:
        return None
    if linhas and linhas[-1].startswith("ERRO:") and "TRAVOU" not in linhas[-1]:
        passo = next((x.strip("= ") for x in reversed(linhas) if x.startswith("== ")), "")
        return f"{passo}: {linhas[-1][5:].strip()}"[:300]
    return None


def pendentes():
    """[(chave, texto, desde)] de tudo que o app está esperando do Claude."""
    lista = []
    agora = time.time()
    try:
        from episodios import Episodio
        import selos
    except Exception:
        Episodio = selos = None
    for pasta in sorted(EPISODIOS.iterdir()) if EPISODIOS.exists() else []:
        plano_arq = pasta / "plano.json"
        if not pasta.is_dir():
            continue
        try:
            plano = json.loads(plano_arq.read_text(encoding="utf-8")) if plano_arq.exists() else {}
        except ValueError:
            continue  # o app está gravando o plano agora: olha de novo daqui a pouco
        cortes = plano.get("cortes", [])
        ep = Episodio(pasta.name) if Episodio else None
        if (pasta / ".achar").exists() and not cortes:
            m = (pasta / ".achar").stat().st_mtime
            lista.append((f"{pasta.name}|preparar|{m:.0f}",
                          f'PEDIDO: prepare o episódio "{pasta.name}" (ele clicou "Achar os melhores cortes")', m))
        for c in cortes:
            if c.get("aprovado") is False:
                continue
            if c.get("ajuste"):
                chave = f"{pasta.name}|ajuste|{c['id']}|{c.get('ajuste_em', 0):.0f}"
                prints = "".join(f"\n   print: {p}" for p in c.get("ajuste_prints", []))
                lista.append((chave, f'PEDIDO: ajuste do corte {c["id"]} do episódio "{pasta.name}": {c["ajuste"]}{prints}',
                              float(c.get("ajuste_em") or agora)))
            elif c.get("ajuste_em") and ep and not (c.get("ok_revisao") or c.get("entregue")):
                # ajuste já fechado: o vídeo novo saiu?
                final = ep.video_final(c)
                velho = not final or final.stat().st_mtime < float(c["ajuste_em"])
                if velho and agora - float(c["ajuste_em"]) > PARADO:
                    motivo = ""
                    if selos and not selos.liberado(ep, c):
                        motivo = " — está SEM SELO (rodar selo.py / fechar.py)"
                    lista.append((f"{pasta.name}|parado|{c['id']}|{c['ajuste_em']:.0f}",
                                  f'PARADO: o ajuste do corte {c["id"]} do episódio "{pasta.name}" foi fechado há '
                                  f'{(agora - float(c["ajuste_em"])) / 60:.0f} min e o vídeo novo NÃO saiu{motivo}',
                                  float(c["ajuste_em"])))
            if c.get("esperando_recorte"):
                lista.append((f"{pasta.name}|recorte|{c['id']}",
                               f'PEDIDO: recortar as imagens do corte {c["id"]} do episódio "{pasta.name}"', agora))
            # corte que eu mandei refazer mas está sem selo: o app não gera, fica parado para sempre
            if ep and selos and c.get("refazer") and c.get("efeitos_ok") and not c.get("ajuste") \
                    and not selos.liberado(ep, c):
                lista.append((f"{pasta.name}|semselo|{c['id']}|{'-'.join(selos.faltando(ep, c))}",
                              f'SEM SELO: o corte {c["id"]} do episódio "{pasta.name}" está para refazer mas sem selo de '
                              f'{", ".join(selos.faltando(ep, c))}: o app não gera (rodar selo.py)', agora))
        for log in sorted((pasta / "tarefas").glob("tarefa-*.log")) if (pasta / "tarefas").is_dir() else []:
            if agora - log.stat().st_mtime < ERRO_RECENTE:
                erro = _ultimo_erro(log)
                if erro:
                    lista.append((f"{pasta.name}|erro|{log.name}",
                                  f'ERRO NO APP (episódio "{pasta.name}"): {erro}  [log: {log}]', log.stat().st_mtime))
    return lista


def _carregar():
    try:
        dados = json.loads(AVISADOS.read_text())
    except (OSError, ValueError):
        return {}
    if isinstance(dados, list):  # jeito antigo: só a lista de chaves (sem a hora do aviso)
        return {k: 0.0 for k in dados}
    return dados


def main():
    avisados = _carregar()
    if "--de-novo" in sys.argv:  # avisa de novo tudo o que ainda está aberto (ex.: conversa nova)
        avisados = {}
    while True:
        OUVINDO.write_text(str(time.time()))
        agora = time.time()

        def para_avisar():
            saida = []
            for k, t, desde in pendentes():
                if k.split("|")[1] == "erro" and k in avisados:
                    continue  # um erro de render velho só é avisado uma vez
                if k not in avisados or agora - avisados[k] > REAVISO:
                    saida.append((k, t, desde))
            return saida

        if para_avisar():
            # espera 3 s: ele pode estar clicando em vários "Pedir ajuste" seguidos (vão todos juntos)
            time.sleep(3)
            agora = time.time()
            novos = para_avisar()
            todos = pendentes()
            for k, t, desde in novos:
                again = f"  [AINDA ABERTO há {(agora - desde) / 60:.0f} min]" if k in avisados else ""
                print(t + again, flush=True)
                avisados[k] = agora
            abertos = [t for k, t, _ in todos if k.split("|")[1] != "erro"]
            print(f"\n== LISTA COMPLETA DO QUE ESTÁ ABERTO ({len(abertos)}) — fazer TUDO e ligar o vigia de novo ==",
                  flush=True)
            for t in abertos:
                print(" -", t.split("\n")[0][:200], flush=True)
            AVISADOS.write_text(json.dumps(avisados, ensure_ascii=False))
            return
        time.sleep(5)


if __name__ == "__main__":
    main()
