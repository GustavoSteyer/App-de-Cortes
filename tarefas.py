"""
Tarefas em segundo plano (transcrever, gerar legenda, renderizar...).

Elas demoram minutos, então o servidor não pode ficar parado esperando: cada tarefa entra
numa fila e roda numa "thread" separada, uma de cada vez (o Mac não aguenta duas edições
ao mesmo tempo). A página pergunta de tempos em tempos como está o andamento.
"""
import os
import signal
import subprocess
import threading
import time
import uuid
from collections import deque
from pathlib import Path

from editor import AMBIENTE

_fila = deque()
_todas = {}
_trava = threading.Lock()
_tem_trabalho = threading.Event()


class Tarefa:
    def __init__(self, episodio, titulo, passos, pasta_log, tipo="", ao_cancelar=None):
        self.id = uuid.uuid4().hex[:8]
        self.tipo = tipo                # ex.: "transcricao"
        self.chave = None               # o que o automático já tentou (para não repetir um erro)
        self.ao_cancelar = ao_cancelar  # o que fazer se você cancelar
        self.episodio = episodio
        self.titulo = titulo
        self.passos = passos          # lista de (descrição, comando ou função)
        self.situacao = "na fila"     # na fila | rodando | pausada | pronta | erro | cancelada
        self.processo = None          # o programa que está rodando agora (para pausar/cancelar)
        self.cancelar = False
        self.travou = False
        self.passo_atual = ""
        self.passo_inicio = None
        self.erro = ""
        self.inicio = None
        self.fim = None
        self.log = Path(pasta_log) / f"tarefa-{time.strftime('%Y%m%d-%H%M%S')}-{self.id}.log"

    def resumo(self):
        return {
            "id": self.id,
            "tipo": self.tipo,
            "titulo": self.titulo,
            "situacao": self.situacao,
            "passo": self.passo_atual,
            "erro": self.erro,
            "segundos": int((self.fim or time.time()) - self.inicio) if self.inicio else 0,
            "log": self.ultimas_linhas(),
        }

    def ultimas_linhas(self, n=6):
        try:
            linhas = self.log.read_text(errors="replace").splitlines()
            return [l for l in linhas if l.strip()][-n:]
        except FileNotFoundError:
            return []


def nova(episodio, titulo, passos, pasta_log, tipo="", ao_cancelar=None):
    tarefa = Tarefa(episodio, titulo, passos, pasta_log, tipo, ao_cancelar)
    with _trava:
        _todas[tarefa.id] = tarefa
        _fila.append(tarefa)
    _tem_trabalho.set()
    return tarefa


def do_episodio(episodio):
    """Tarefas deste episódio, da mais nova para a mais antiga."""
    with _trava:
        lista = [t for t in _todas.values() if t.episodio == episodio]
    return sorted(lista, key=lambda t: t.inicio or float("inf"), reverse=True)


def ocupado(episodio):
    return any(t.situacao in ("na fila", "rodando", "pausada") for t in do_episodio(episodio))


def achar(tarefa_id):
    with _trava:
        return _todas.get(tarefa_id)


def _sinal(tarefa, sinal):
    """Manda um sinal para o programa e para tudo que ele abriu (ex.: o whisper dentro do script)."""
    if tarefa.processo and tarefa.processo.poll() is None:
        try:
            os.killpg(tarefa.processo.pid, sinal)
        except ProcessLookupError:
            pass


def pausar(tarefa):
    if tarefa.situacao == "rodando" and tarefa.processo:
        _sinal(tarefa, signal.SIGSTOP)
        tarefa.situacao = "pausada"


def continuar(tarefa):
    if tarefa.situacao == "pausada":
        _sinal(tarefa, signal.SIGCONT)
        tarefa.situacao = "rodando"


def cancelar(tarefa):
    with _trava:
        na_fila = tarefa in _fila
        if na_fila:  # ainda não começou: só tira da fila
            _fila.remove(tarefa)
            tarefa.situacao = "cancelada"
    if na_fila:
        if tarefa.ao_cancelar:
            tarefa.ao_cancelar()
        return
    if tarefa.situacao in ("rodando", "pausada"):
        tarefa.cancelar = True
        _sinal(tarefa, signal.SIGCONT)   # um programa pausado precisa acordar para poder parar
        _sinal(tarefa, signal.SIGTERM)


# 25/11/2026 (o render travou de madrugada "Session closed" e a fila ficou parada até de manhã, sem erro): se o programa
# fica SEM_RESPOSTA segundos sem escrever nada no registro, ele travou. O app mata o programa e marca "TRAVOU"; o
# automático (app.avancar) tenta de novo esse corte até 2 vezes.
SEM_RESPOSTA = 12 * 60


def _cpu_do_grupo(pid):
    """Segundos de CPU somados do programa e dos filhos (Remotion/Chrome/ffmpeg). Render normal gasta CPU sem
    escrever nada no log; travado fica parado nos dois."""
    try:
        r = subprocess.run(["ps", "-A", "-o", "pgid=,time="], capture_output=True, text=True, timeout=10).stdout
        pgid, total = os.getpgid(pid), 0.0
        for linha in r.splitlines():
            g, _, t = linha.strip().partition(" ")
            if g.strip() == str(pgid):
                partes = t.strip().replace("-", ":").split(":")
                seg = 0.0
                for p in partes:
                    seg = seg * 60 + float(p)
                total += seg
        return total
    except Exception:
        return None


def _esperar_ou_destravar(tarefa, log):
    ultimo_tamanho, ultimo_movimento = -1, time.time()
    ultima_cpu, conta = None, 0
    while tarefa.processo.poll() is None:
        time.sleep(5)
        if tarefa.situacao == "pausada":
            ultimo_movimento = time.time()
            continue
        try:
            tamanho = os.path.getsize(tarefa.log)
        except OSError:
            tamanho = ultimo_tamanho
        conta += 1
        cpu = _cpu_do_grupo(tarefa.processo.pid) if conta % 6 == 0 else None  # a cada 30 s
        if cpu is not None:
            if ultima_cpu is not None and cpu - ultima_cpu > 3:  # gastou CPU = está trabalhando
                ultimo_movimento = time.time()
            ultima_cpu = cpu
        if tamanho != ultimo_tamanho:
            ultimo_tamanho, ultimo_movimento = tamanho, time.time()
        elif time.time() - ultimo_movimento > SEM_RESPOSTA:
            tarefa.travou = True
            log.write(f"\nTRAVOU: {SEM_RESPOSTA // 60} min sem saída e sem usar o processador; parando o programa\n")
            log.flush()
            _sinal(tarefa, signal.SIGTERM)
            time.sleep(10)
            _sinal(tarefa, signal.SIGKILL)
            # o Chrome do Remotion às vezes fica pendurado fora do grupo do processo
            subprocess.run(["pkill", "-f", "chrome-headless-shell"], capture_output=True)
            tarefa.processo.wait()
            return
    tarefa.processo.wait()


def _rodar(tarefa):
    tarefa.situacao = "rodando"
    tarefa.inicio = time.time()
    tarefa.log.parent.mkdir(parents=True, exist_ok=True)
    with open(tarefa.log, "a", encoding="utf-8") as log:
        for descricao, acao in tarefa.passos:
            if tarefa.cancelar:
                break
            tarefa.passo_atual = descricao
            tarefa.passo_inicio = time.time()  # para a barra estimar quanto falta no passo
            log.write(f"\n== {descricao} ==\n")
            log.flush()
            try:
                if callable(acao):
                    acao(log)
                else:
                    tarefa.processo = subprocess.Popen(acao, stdout=log, stderr=subprocess.STDOUT,
                                                       env=AMBIENTE, start_new_session=True)
                    _esperar_ou_destravar(tarefa, log)
                    if tarefa.cancelar:
                        break
                    if tarefa.travou:
                        raise RuntimeError(f"TRAVOU (ficou {SEM_RESPOSTA // 60} min sem responder; o app tenta de novo sozinho)")
                    if tarefa.processo.returncode != 0:
                        raise RuntimeError(f"o programa parou com erro (código {tarefa.processo.returncode})")
            except Exception as e:  # mostra o erro na página em vez de derrubar o app
                tarefa.situacao = "erro"
                tarefa.erro = f"{descricao}: {e}"
                log.write(f"\nERRO: {e}\n")
                tarefa.fim = time.time()
                return
        if tarefa.cancelar:
            log.write("\nCANCELADA por você\n")
    tarefa.processo = None
    tarefa.situacao = "cancelada" if tarefa.cancelar else "pronta"
    if tarefa.cancelar and tarefa.ao_cancelar:
        tarefa.ao_cancelar()
    tarefa.passo_atual = ""
    tarefa.fim = time.time()


def _trabalhador():
    while True:
        _tem_trabalho.wait()
        with _trava:
            tarefa = _fila.popleft() if _fila else None
            if not _fila:
                _tem_trabalho.clear()
        if tarefa:
            _rodar(tarefa)


threading.Thread(target=_trabalhador, daemon=True).start()
