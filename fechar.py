"""Fecha um AJUSTE pedido por ele (26/11/2026; antes ficava em Episodios/1/.trabalho_claude e se perdeu quando o
episódio foi apagado). Só fecha se o SELO passar (selo.py): ajuste feito com erro não vai mais para a fila.
Tira "ajuste"/"ajuste_prints", põe "ajustado" + "refazer", move os prints para prints/feitos. Nunca mexe em corte aprovado.

Uso (na pasta do app):  .venv/bin/python fechar.py <ep> <id> [id ...]
"""
import shutil
import sys
from pathlib import Path

APP = Path(__file__).resolve().parent
sys.path.insert(0, str(APP))
import episodios  # noqa: E402
import selo  # noqa: E402
import selos  # noqa: E402
from episodios import Episodio  # noqa: E402


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        return 2
    ep = Episodio(sys.argv[1])
    falhou = 0
    for cid in map(int, sys.argv[2:]):
        motivos = selo.conferir(ep, cid)
        if motivos:
            falhou += 1
            print(f"corte {cid}: NÃO fechei, falta arrumar:\n  - " + "\n  - ".join(motivos))
            continue
        with episodios._trava_plano:
            plano = ep.plano()
            c = ep.corte(cid, plano)
            if c.get("ok_revisao") or c.get("entregue"):
                print(f"corte {cid} aprovado: não mexo")
                continue
            for f in c.pop("ajuste_prints", []) or []:
                f = Path(f)
                if f.exists():
                    (f.parent / "feitos").mkdir(exist_ok=True)
                    shutil.move(str(f), str(f.parent / "feitos" / f.name))
            c.pop("ajuste", None)
            cam, fot = selos.selos_do_corte(ep, c, plano)
            c.update(ajustado=True, refazer=True, camera_ok=cam, fotos_ok=fot, efeitos_ok=True)
            ep.salvar_plano(plano)
        print(f"corte {cid}: ajuste fechado com selo, vai gerar de novo (primeiro da fila)")
    return 1 if falhou else 0


if __name__ == "__main__":
    sys.exit(main())
