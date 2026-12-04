"""
Ligação com o editor dos cortes, que fica na pasta "4) Não mexer" ao lado deste arquivo.

O app NÃO muda nada no editor: ele só monta os comandos e roda os programas de lá,
do mesmo jeito que o Claude roda no terminal.
"""
import os
from pathlib import Path

PASTA_EDITOR = Path(__file__).resolve().parent / "4) Não mexer"  # desde 06/10/2026 dentro do app
PYTHON_EDITOR = PASTA_EDITOR / ".venv" / "bin" / "python"

# ffmpeg e whisper-cli ficam no Homebrew
AMBIENTE = dict(os.environ, PATH="/opt/homebrew/bin:/usr/local/bin:" + os.environ.get("PATH", ""))


# Desliga o NNPACK do torch antes de rodar o programa do editor: neste Mac ele deixava o vozes.py ~40x mais lento
# (25 s por lote em vez de 0,6 s; 07/10/2026). Assim o editor fica igual, sem mudar nenhum arquivo dele.
_RODAR = ("import os, sys, runpy\n"
          "try:\n    import torch; torch.backends.nnpack.set_flags(False)\nexcept Exception:\n    pass\n"
          "sys.argv = sys.argv[1:]\nsys.path.insert(0, os.path.dirname(sys.argv[0]))\n"
          "runpy.run_path(sys.argv[0], run_name='__main__')")


def _py(script, *args):
    return [str(PYTHON_EDITOR), "-c", _RODAR, str(PASTA_EDITOR / script), *[str(a) for a in args]]


def transcrever(video):
    """O mesmo que o transcrever.sh do editor, mas com -pp: o whisper escreve "progress = N%" no registro
    e a barra da etapa 1 anda de 0 a 100 (o transcrever.sh fica como está, o app não mexe no editor)."""
    script = (
        'set -e; VIDEO="$1"; PASTA="$(dirname "$VIDEO")/transcricao"; NOME="$(basename "${VIDEO%.*}")"; '
        'mkdir -p "$PASTA"; '
        'ffmpeg -v error -y -i "$VIDEO" -vn -ac 1 -ar 16000 -c:a pcm_s16le "$PASTA/$NOME.wav"; '
        'whisper-cli -m "$2" -f "$PASTA/$NOME.wav" -l pt -osrt -of "$PASTA/$NOME" -t 8 -np -pp; '
        'rm "$PASTA/$NOME.wav"; echo "$PASTA/$NOME.srt"'
    )
    return ["/bin/zsh", "-c", script, "transcrever", str(video), str(MODELO_FALA)]


MODELO_FALA = PASTA_EDITOR / "modelos" / "ggml-large-v3-turbo.bin"


def na_nuvem(arquivo):
    """O Mac pode deixar o arquivo só no iCloud para economizar espaço (ele volta sozinho quando é usado, mas demora)."""
    try:
        return bool(os.stat(arquivo).st_flags & 0x40000000)  # SF_DATALESS
    except OSError:
        return False


def vozes(plano, pessoas=3):
    return _py("vozes.py", plano, pessoas)


def legendas(plano, ids):
    return _py("editar.py", plano, *ids, "--legendas")


def alinhar(plano, ids):
    return _py("alinhar.py", plano, *ids)


def enxugar_pausas(plano, ids):
    return _py("enxugar_pausas.py", plano, *ids)


def ajustar_trechos(plano, cid, trechos_json):
    return _py("ajustar_trechos.py", plano, cid, trechos_json)


def renderizar(plano, ids):
    return _py("editar.py", plano, *ids)


# ---------- jeito novo (efeitos motion no Remotion, 16/10/2026) ----------
PASTA_APP = Path(__file__).resolve().parent
PASTA_MOTION = PASTA_APP / "motion"


def preparar_motion(plano, cid):
    """Junta os trechos, faz o rastreio do rosto e monta os dados do corte para o Remotion (preparar_motion.py)."""
    return [str(PYTHON_EDITOR), str(PASTA_APP / "preparar_motion.py"), str(plano), str(cid)]


def _remotion(*args, tema="carros"):
    """O Remotion tem que rodar de dentro da pasta motion (é lá que está a configuração das cores)."""
    script = 'cd "$1" && export TEMA_CORTE="$2" && shift 2 && exec ./node_modules/.bin/remotion "$@"'
    return ["/bin/zsh", "-c", script, "remotion", str(PASTA_MOTION), tema, *[str(a) for a in args]]


def remotion_video(saida, props, publico, tema):
    return _remotion("render", "Corte", saida, f"--props={props}", f"--public-dir={publico}", "--log=error", tema=tema)


def remotion_capa(saida, props, publico, tema):
    return _remotion("still", "Capa", saida, "--frame=60", "--image-format=jpeg", "--jpeg-quality=95",
                     f"--props={props}", f"--public-dir={publico}", "--log=error", tema=tema)


def conferir_motion(video, saida, pulos):
    return [str(PYTHON_EDITOR), str(PASTA_APP / "conferir_motion.py"), str(video), str(saida), str(pulos)]


def motion_existe():
    return (PASTA_MOTION / "node_modules" / ".bin" / "remotion").exists()


def tirar_fundo(entrada, saida):
    return ["/usr/bin/swift", str(PASTA_EDITOR / "recortar.swift"), str(entrada), str(saida)]


def editor_existe():
    return PYTHON_EDITOR.exists() and (PASTA_EDITOR / "editar.py").exists()
