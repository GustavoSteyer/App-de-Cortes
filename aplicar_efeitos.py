"""aplicar_efeitos.py <ep> <arquivo.py>: o arquivo define EFEITOS = {id: [efeitos...]} e FIXES = [(id, idx, 'palavra')];
grava motion/efeitos.json de cada corte, corrige palavras e põe legenda_ok (feito por mim, 02/12/2026)."""
import json, runpy, subprocess, sys
from episodios import Episodio
ep = Episodio(sys.argv[1]); d = runpy.run_path(sys.argv[2])
PY = sys.executable
for cid, idx, pal in d.get("FIXES", []):
    subprocess.run([PY, "corrigir.py", ep.nome, str(cid), "--idx", str(idx), pal], check=True, capture_output=True)
for cid, lista in d["EFEITOS"].items():
    c = ep.corte(int(cid)); pm = ep.pasta_corte(c) / "motion"; pm.mkdir(parents=True, exist_ok=True)
    (pm / "efeitos.json").write_text(json.dumps({"pulos": d.get("PULOS", {}).get(cid, []), "efeitos": lista}, ensure_ascii=False, indent=1), encoding="utf-8")
    print("efeitos", cid, len(lista))
for cid in d["EFEITOS"]:
    subprocess.run([PY, "plano_set.py", ep.nome, str(cid), "legenda_ok", "true"], check=True, capture_output=True)
