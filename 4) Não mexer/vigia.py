"""
Vigia as pastas dos cortes e termina (avisando o Claude) quando um corte esta pronto
para editar:
  - tem todas as midias da lista, ou
  - tem alguma midia, ficou 90 s sem mudar e o usuario ja comecou a baixar outro corte, ou
  - tem alguma midia e ficou 10 min sem mudar.
Uso: python vigia.py <plano.json> [ids ja tratados separados por virgula]
Imprime:  PRONTO <id>   (ou FIM quando nao ha mais nada a vigiar)
"""
import json
import os
import re
import sys
import time

EXT = (".jpg", ".jpeg", ".png", ".webp", ".avif", ".mp4", ".mov", ".webm", ".m4v")


def estado(pasta, final):
    arqs = []
    for d in (pasta, os.path.join(pasta, "imagens")):
        if os.path.isdir(d):
            arqs += [os.path.join(d, f) for f in os.listdir(d)
                     if f.lower().endswith(EXT) and f != final and not f.startswith(".")]
    return len(arqs), max((os.path.getmtime(a) for a in arqs), default=0)


def main():
    plano = json.load(open(sys.argv[1]))
    feitos = set(int(x) for x in sys.argv[2].split(",") if x) if len(sys.argv) > 2 else set()
    prontos = os.path.join(os.path.dirname(os.path.dirname(os.path.normpath(plano["saida"]))), "1) Prontos")
    inicio = time.time()
    while time.time() - inicio < 3 * 3600:
        vivos = {}
        for c in plano["cortes"]:
            nome = re.sub(r'[\\/:*?"<>|]', "", f'{c["id"]} - {c.get("titulo", "corte")}')[:80]
            if c["id"] in feitos or os.path.exists(os.path.join(prontos, nome + ".mp4")):
                continue
            n, ult = estado(os.path.join(plano["saida"], nome), nome + ".mp4")
            vivos[c["id"]] = (n, ult, len(c.get("imagens", [])))
        if not vivos:
            print("FIM")
            return
        agora = time.time()
        for cid, (n, ult, total) in sorted(vivos.items()):
            if n == 0:
                continue
            outro_mais_novo = any(u > ult + 5 for k, (m, u, _) in vivos.items() if k != cid and m)
            if (n >= total and agora - ult > 20) or (agora - ult > 90 and outro_mais_novo) or agora - ult > 600:
                print(f"PRONTO {cid}")
                return
        time.sleep(20)
    print("TEMPO")


if __name__ == "__main__":
    main()
