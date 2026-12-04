"""
Pedidos para o Claude sem copiar e colar (09/10/2026).

Antes o app copiava o pedido e abria o app do Claude, e ele tinha que colar e enviar. Em 09/10/2026 cinco
"Pedir ajuste" ficaram parados em 57% porque o pedido nunca chegou. Agora o app roda o Claude Code sozinho
(`claude -p "<pedido>"` nesta pasta, em segundo plano) e guarda o andamento em
`Episodios/<nome>/tarefas/claude.json` (+ um log por pedido). Se o Claude Code não estiver instalado ou
sem login, o app volta ao jeito antigo (copiar e colar).

Um pedido de cada vez (todos mexem no mesmo plano.json). Ele NÃO entra na fila do tarefas.py: o
"prepare o episódio" fica esperando o app gerar as legendas, então os dois precisam andar juntos.
"""
import glob
import json
import os
import subprocess
import threading
import time
import uuid
from collections import deque
from pathlib import Path

from editor import AMBIENTE

PASTA_APP = Path(__file__).resolve().parent

# O Claude Code pode estar em vários lugares: instalado pelo site (~/.local/bin), pelo Homebrew,
# ou o que vem dentro do app Claude (muda de pasta a cada versão: pega o mais novo).
LUGARES = [
    Path.home() / ".local/bin/claude",
    Path.home() / ".claude/local/claude",
    Path("/opt/homebrew/bin/claude"),
    Path("/usr/local/bin/claude"),
]
DENTRO_DO_APP = str(Path.home() / "Library/Application Support/Claude/claude-code/*/*/claude.app/Contents/MacOS/claude")

# quanto tempo cada pedido costuma levar (para a barra andar) e qual modelo usar
TIPOS = {
    "preparar": {"modelo": "opus", "minutos": 20},
    "ajuste": {"modelo": "opus", "minutos": 5},
    "recorte": {"modelo": "sonnet", "minutos": 2},  # por corte
}

AVISO_FIM = (
    "\n\n(Pedido automático do app Cortes PRO: você está rodando sozinho com `claude -p`, sem ninguém no chat. "
    "Siga o CLAUDE.md desta pasta e leia o MANUAL em `4) Não mexer/` até a última linha antes de mexer em cortes. "
    "Não pergunte nada: faça tudo até o fim. Para esperar o app (legendas, sincronizar, gerar), use `sleep 60` e "
    "confira de novo. Não religue o app. No fim, escreva um resumo curto em português do que fez.)"
)


def _ambiente():
    """O ambiente do app sem as variáveis de alguma conversa do Claude que tenha ligado o app
    (senão o claude -p acha que está dentro de outra conversa)."""
    return {k: v for k, v in AMBIENTE.items()
            if not k.startswith(("CLAUDE", "ANTHROPIC", "AI_AGENT", "BAGGAGE", "__CF"))}


# ======================================================================
# Achar o Claude Code e ver se ele está com login
# ======================================================================
_cli = {"caminho": None, "logado": False, "quando": 0.0}


def _achar():
    for lugar in LUGARES:
        if lugar.is_file() and os.access(lugar, os.X_OK):
            return str(lugar)
    def versao(c):  # .../claude-code/2.1.293/<id>/claude.app/... → (2, 1, 293)
        try:
            return tuple(int(x) for x in Path(c).parents[4].name.split("."))
        except ValueError:
            return (0,)
    achados = sorted(glob.glob(DENTRO_DO_APP), key=versao)
    return achados[-1] if achados else None


def cli():
    """Caminho do Claude Code se ele estiver instalado E com login; senão None (o app copia e cola).
    Guarda a resposta: 10 min se está tudo certo, 30 s se não (para pegar logo quando ele fizer login)."""
    agora = time.time()
    if agora - _cli["quando"] < (600 if _cli["logado"] else 30):
        return _cli["caminho"] if _cli["logado"] else None
    caminho, logado = _achar(), False
    if caminho:
        try:
            saida = subprocess.run([caminho, "auth", "status"], capture_output=True, text=True,
                                   timeout=20, env=_ambiente(), cwd=PASTA_APP)
            logado = bool(json.loads(saida.stdout or "{}").get("loggedIn"))
        except (subprocess.SubprocessError, ValueError, OSError):
            logado = False
    _cli.update(caminho=caminho, logado=logado, quando=agora)
    return caminho if logado else None


def situacao_cli():
    """Para a página e o log: 'ok', 'sem_login' ou 'nao_instalado'."""
    if cli():
        return "ok"
    return "sem_login" if _cli["caminho"] else "nao_instalado"


# ======================================================================
# Os pedidos
# ======================================================================
_trava = threading.Lock()
_fila = deque()
_pedidos = {}  # id → dict
_tem_trabalho = threading.Event()


def _arquivo(pasta_tarefas):
    return Path(pasta_tarefas) / "claude.json"


def _salvar(pasta_tarefas):
    with _trava:
        lista = [p for p in _pedidos.values() if p["pasta"] == str(pasta_tarefas)]
    arq = _arquivo(pasta_tarefas)
    arq.parent.mkdir(parents=True, exist_ok=True)
    tmp = arq.with_suffix(".tmp")
    tmp.write_text(json.dumps(lista, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(arq)


def pedir(episodio, pasta_tarefas, tipo, alvo, texto, conferir):
    """Põe o pedido na fila. `conferir()` diz no fim se o Claude fez mesmo (None = ok, senão o erro)."""
    pedido = {
        "id": uuid.uuid4().hex[:8], "episodio": episodio, "pasta": str(pasta_tarefas), "tipo": tipo,
        "alvo": alvo, "texto": texto, "situacao": "na fila", "criado": time.time(), "inicio": None,
        "fim": None, "erro": "", "pid": None,
        "log": str(Path(pasta_tarefas) / f"claude-{time.strftime('%Y%m%d-%H%M%S')}-{tipo}.log"),
    }
    with _trava:
        _pedidos[pedido["id"]] = pedido
        _fila.append((pedido, conferir))
    _salvar(pasta_tarefas)
    _tem_trabalho.set()
    return pedido


def ultimo(episodio, tipo, alvo=None):
    """O pedido mais novo deste tipo (e deste corte), ou None."""
    with _trava:
        lista = [p for p in _pedidos.values()
                 if p["episodio"] == episodio and p["tipo"] == tipo and (alvo is None or p["alvo"] == alvo)]
    return max(lista, key=lambda p: p["criado"], default=None)


def do_episodio(episodio):
    with _trava:
        return [dict(p) for p in _pedidos.values() if p["episodio"] == episodio]


def barra(pedido, partes=1):
    """Andamento de um pedido de 0 a 95 (para em 95% até o Claude terminar); 0 se ainda está na fila."""
    if not pedido or not pedido["inicio"]:
        return 0
    previsto = TIPOS[pedido["tipo"]]["minutos"] * 60 * max(1, partes)
    passou = (pedido["fim"] or time.time()) - pedido["inicio"]
    return max(0, min(95, int(100 * passou / previsto)))


def _vivo(pid):
    try:
        os.kill(pid, 0)
        return True
    except (ProcessLookupError, TypeError):
        return False
    except PermissionError:
        return True


def _resultado(log):
    """A última linha do claude -p (stream-json) diz se deu certo."""
    try:
        for linha in reversed(Path(log).read_text(errors="replace").splitlines()):
            if linha.startswith("{") and '"type":"result"' in linha.replace(" ", ""):
                return json.loads(linha)
    except (OSError, ValueError):
        pass
    return None


def _terminar(pedido, conferir, codigo=None):
    erro = None
    resultado = _resultado(pedido["log"])
    try:
        erro = conferir()
    except Exception as e:  # um plano.json quebrado não pode travar a fila
        erro = f"não consegui conferir o resultado ({e})"
    if erro and resultado and resultado.get("is_error"):
        erro = f"{erro} — {str(resultado.get('result') or resultado.get('subtype'))[:200]}"
    elif erro and codigo not in (None, 0):
        erro = f"{erro} (o Claude parou com erro, código {codigo})"
    pedido.update(situacao="erro" if erro else "pronto", erro=erro or "", fim=time.time(), pid=None)
    _salvar(pedido["pasta"])


def _rodar(pedido, conferir):
    # um Claude que já rodava antes de religar o app tem que acabar antes (os dois mexem no plano.json)
    while any(p["situacao"] == "rodando" and p is not pedido for p in list(_pedidos.values())):
        time.sleep(3)
    caminho = cli()
    if not caminho:
        pedido.update(situacao="erro", fim=time.time(),
                      erro="o Claude Code não está instalado ou está sem login (veja o CLAUDE.md do app)")
        _salvar(pedido["pasta"])
        return
    comando = [caminho, "-p", pedido["texto"] + AVISO_FIM, "--model", TIPOS[pedido["tipo"]]["modelo"],
               "--output-format", "stream-json", "--verbose"]
    Path(pedido["log"]).parent.mkdir(parents=True, exist_ok=True)
    with open(pedido["log"], "a", encoding="utf-8") as log:
        log.write(f"== pedido automático {time.strftime('%d/%m/%Y %H:%M')} ==\n{pedido['texto']}\n\n")
        log.flush()
        try:
            proc = subprocess.Popen(comando, cwd=PASTA_APP, stdout=log, stderr=subprocess.STDOUT,
                                    stdin=subprocess.DEVNULL, env=_ambiente(), start_new_session=True)
        except OSError as e:
            pedido.update(situacao="erro", erro=f"não consegui abrir o Claude Code ({e})", fim=time.time())
            _salvar(pedido["pasta"])
            return
        pedido.update(situacao="rodando", inicio=time.time(), pid=proc.pid)
        _salvar(pedido["pasta"])
        codigo = proc.wait()
    _terminar(pedido, conferir, codigo)


def _trabalhador():
    while True:
        _tem_trabalho.wait()
        with _trava:
            item = _fila.popleft() if _fila else None
            if not _fila:
                _tem_trabalho.clear()
        if item:
            _rodar(*item)


def carregar(pasta_tarefas, conferir_de):
    """Ao ligar o app: lê os pedidos guardados. O que estava rodando continua (o Claude roda numa sessão
    própria e não morre com o app): o app fica olhando até ele terminar. O que estava na fila volta para a fila.
    `conferir_de(pedido)` devolve a função que confere aquele pedido."""
    arq = _arquivo(pasta_tarefas)
    if not arq.exists():
        return
    try:
        lista = json.loads(arq.read_text(encoding="utf-8"))
    except ValueError:
        return
    for p in lista:
        with _trava:
            _pedidos[p["id"]] = p
        if p["situacao"] == "na fila":
            with _trava:
                _fila.append((p, conferir_de(p)))
            _tem_trabalho.set()
        elif p["situacao"] == "rodando":
            threading.Thread(target=_vigiar, args=(p, conferir_de(p)), daemon=True).start()


def _vigiar(pedido, conferir):
    """Um Claude que já estava rodando quando o app foi religado: espera ele acabar e confere."""
    while pedido["pid"] and _vivo(pedido["pid"]):
        time.sleep(3)
    _terminar(pedido, conferir)


threading.Thread(target=_trabalhador, daemon=True).start()
