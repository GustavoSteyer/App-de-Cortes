"""Muda campos de um corte no plano.json (sob a trava do app): plano_set.py <ep> <id> campo '<json>'"""
import json, sys
from episodios import Episodio, _trava_plano
ep = Episodio(sys.argv[1]); cid = int(sys.argv[2]); campo = sys.argv[3]; val = json.loads(sys.argv[4])
with _trava_plano:
    p = json.loads(ep.arquivo_plano.read_text(encoding="utf-8"))
    for c in p["cortes"]:
        if c["id"] == cid:
            c[campo] = val
    ep.arquivo_plano.write_text(json.dumps(p, ensure_ascii=False, indent=1), encoding="utf-8")
print("ok", cid, campo)
