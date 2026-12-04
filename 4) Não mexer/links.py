"""
Gera a pagina "IMAGENS - abrir no navegador.html" com o que baixar para cada corte.

Uso:  python links.py <plano.json>
Pagina limpa: so os cortes que faltam em cima, cada midia numa linha com o que baixar,
a frase que esta sendo dita (palavra-chave em destaque) e os botoes de busca. Da para
marcar o que ja baixou. As imagens vao na pasta "imagens" de cada corte; o Claude confere
o conteudo e encaixa no lugar certo, entao nao precisa renomear nem seguir ordem.
"""
import html
import json
import os
import re
import sys
import urllib.parse

PRONTOS = set()
EXT = (".jpg", ".jpeg", ".png", ".webp", ".avif", ".mp4", ".mov", ".webm", ".m4v")


def frase(pasta_corte, idx, t):
    """Trecho curto da fala em volta da palavra da midia, com a palavra em destaque."""
    arq = os.path.join(pasta_corte, "legenda.json")
    if not os.path.exists(arq):
        return ""
    L = json.load(open(arq, encoding="utf-8"))
    alvo = idx if idx is not None and idx < len(L) else None
    if alvo is None:
        alvo = min(range(len(L)), key=lambda i: abs(L[i]["a"] - t))
    # so a frase que a pessoa esta falando (de ponto a ponto), como o usuario pediu
    fimfrase = lambda i: bool(re.search(r"[.?!]$", L[i]["txt"].strip()))
    ini = alvo
    # usuario pediu a frase maior para entender o contexto: frases inteiras, ~14+ palavras
    # antes da palavra amarela e ~8+ depois
    while ini > 0 and alvo - ini < 26 and not fimfrase(ini - 1):
        ini -= 1
    while alvo - ini < 14 and ini > 0:  # pouca fala antes: junta a frase anterior
        ini -= 1
        while ini > 0 and alvo - ini < 26 and not fimfrase(ini - 1):
            ini -= 1
    fim = alvo
    while fim < len(L) - 1 and fim - alvo < 18 and not fimfrase(fim):
        fim += 1
    while fim - alvo < 8 and fim < len(L) - 1:  # pouca fala depois: junta a proxima frase
        fim += 1
        while fim < len(L) - 1 and fim - alvo < 18 and not fimfrase(fim):
            fim += 1
    fim += 1
    partes = []
    for i in range(ini, fim):
        w = L[i]["txt"].strip()
        if not w:
            continue
        w = html.escape(w)
        partes.append(f"<mark>{w}</mark>" if i == alvo else w)
    return "“" + " ".join(partes) + "”"


def baixados(pasta, final):
    n = 0
    for d in (pasta, os.path.join(pasta, "imagens")):
        if os.path.isdir(d):
            n += sum(1 for f in os.listdir(d) if f.lower().endswith(EXT) and f != final)
    return n


def main():
    with open(sys.argv[1]) as f:
        plano = json.load(f)
    saida = plano["saida"]
    arq_pr = os.path.join(os.path.dirname(os.path.abspath(sys.argv[1])), "prontos.json")
    global PRONTOS
    PRONTOS = set(json.load(open(arq_pr))) if os.path.exists(arq_pr) else set()
    prontos_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.normpath(saida))), "1) Prontos")
    pendentes, feitos = [], []
    for c in plano["cortes"]:
        nome = re.sub(r'[\\/:*?"<>|]', "", f'{c["id"]} - {c.get("titulo", "corte")}')[:80]
        pasta = os.path.join(saida, nome)
        os.makedirs(os.path.join(pasta, "imagens"), exist_ok=True)
        # cortes ja entregues ficam anotados em prontos.json (assim o usuario pode renomear os videos)
        pronto = c["id"] in PRONTOS or os.path.exists(os.path.join(prontos_dir, nome + ".mp4"))
        total = len(c.get("imagens", []))
        tem = baixados(pasta, nome + ".mp4")
        itens = []
        for k, m in enumerate(c.get("imagens", []), 1):
            q = m["busca"]
            video = m.get("tipo") == "video"
            if video:
                b1 = ("Pinterest", "https://br.pinterest.com/search/videos/?q=" + urllib.parse.quote(q))
                b2 = ("YouTube", "https://www.youtube.com/results?search_query=" + urllib.parse.quote(q))
            else:
                b1 = ("Pinterest", "https://br.pinterest.com/search/pins/?q=" + urllib.parse.quote(q))
                b2 = ("Google", "https://www.google.com/search?tbm=isch&q=" + urllib.parse.quote(q))
            dica = ""
            if "BYD" in m.get("motivo", "") and "BYD" not in q:
                dica = '<div class="dica">Carro elétrico: use um BYD (Dolphin, Seal ou Song)</div>'
            chave = f'c{c["id"]}-{m.get("idx", k)}'
            itens.append(f"""
      <li>
        <label class="check"><input type="checkbox" data-k="{chave}"><span></span></label>
        <div class="num">{k}</div>
        <div class="corpo">
          <div class="fala">{frase(pasta, m.get('idx'), m['t'])}</div>
        </div>
        <div class="bts"><a href="{b1[1]}" target="_blank">{b1[0]}</a><a href="{b2[1]}" target="_blank">{b2[0]}</a></div>
      </li>""")
        bloco = f"""
  <section class="{'feito' if pronto else ''}">
    <header>
      <h2><span class="n">{c['id']}</span>{html.escape(c.get('titulo', ''))}</h2>
      <div class="info">{'✔ pronto' if pronto else f'{tem} de {total} baixadas'}
        <a class="pasta" href="file://{urllib.parse.quote(os.path.join(pasta, 'imagens'))}">abrir pasta</a></div>
    </header>
    <ol>{''.join(itens)}
    </ol>
  </section>"""
        (feitos if pronto else pendentes).append(bloco)

    pagina = f"""<!doctype html><html lang="pt-br"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Imagens dos cortes</title>
<style>
:root{{--bg:#f5f5f4;--card:#fff;--txt:#1c1c1c;--sub:#6b6b6b;--linha:#ececec;--am:#ffd400;--vid:#e5484d}}
*{{box-sizing:border-box}}
body{{margin:0;background:var(--bg);color:var(--txt);font:15px/1.45 -apple-system,BlinkMacSystemFont,sans-serif}}
main{{max-width:820px;margin:0 auto;padding:28px 16px 60px}}
h1{{font-size:24px;margin:0 0 6px}}
.intro{{color:var(--sub);margin:0 0 22px}}
section{{background:var(--card);border-radius:14px;margin:0 0 16px;box-shadow:0 1px 2px rgba(0,0,0,.05)}}
header{{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:16px 18px;border-bottom:1px solid var(--linha)}}
h2{{font-size:17px;margin:0;display:flex;align-items:center;gap:10px}}
.n{{background:var(--txt);color:#fff;border-radius:8px;min-width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;font-size:14px}}
.info{{color:var(--sub);font-size:13px;white-space:nowrap}}
.pasta{{margin-left:10px;color:#2563eb;text-decoration:none}}
ol{{list-style:none;margin:0;padding:4px 0}}
li{{display:flex;align-items:center;gap:12px;padding:12px 18px;border-top:1px solid var(--linha)}}
li:first-child{{border-top:0}}
.num{{color:var(--sub);font-weight:600;width:16px;text-align:right}}
.corpo{{flex:1;min-width:0}}
.oque{{font-weight:650;font-size:16px}}
.tipo{{font-size:11px;font-weight:700;border-radius:5px;padding:2px 6px;margin-left:6px;vertical-align:2px}}
.tipo.i{{background:#eef2ff;color:#3b4cca}} .tipo.v{{background:#fde8e8;color:var(--vid)}}
.porque{{font-size:14.5px;margin-top:3px;color:#333}}
.fala{{color:#1c1c1c;font-size:20px;line-height:1.55}}
mark{{background:var(--am);color:#000;border-radius:3px;padding:0 3px;font-weight:600}}
.dica{{font-size:13px;color:#15803d;margin-top:2px}}
.bts{{display:flex;gap:6px;flex-shrink:0}}
.bts a{{text-decoration:none;font-size:13px;font-weight:600;padding:7px 11px;border-radius:8px;background:#f1f1f0;color:var(--txt)}}
.bts a:hover{{background:var(--am)}}
.check input{{display:none}}
.check span{{width:22px;height:22px;border:2px solid #cfcfcf;border-radius:6px;display:inline-block;cursor:pointer}}
.check input:checked+span{{background:#22c55e;border-color:#22c55e}}
li.ok{{opacity:.45}} li.ok .oque{{text-decoration:line-through}}
details{{margin-top:28px}} summary{{cursor:pointer;color:var(--sub);font-weight:600;margin-bottom:12px}}
section.feito{{opacity:.7}}
@media (max-width:620px){{li{{flex-wrap:wrap}} .bts{{width:100%;padding-left:62px}} header{{flex-direction:column;align-items:flex-start}}}}
</style>
<main>
<h1>Imagens dos cortes</h1>
<p class="intro">Em cada item: <b>negrito</b> = o que baixar · <b>Por quê</b> = do que ele está falando naquela hora ·
🎙️ = a frase exata (a imagem entra na palavra em <mark>amarelo</mark>). Salve na pasta <b>imagens</b> do corte (botão “abrir pasta”). Pode trocar imagem por vídeo, pular o que não achar e
salvar em qualquer ordem: eu confiro e encaixo no lugar certo. Marque ✓ o que já baixou.</p>
{''.join(pendentes) if pendentes else '<p>Nada pendente 🎉</p>'}
{f'<details><summary>Cortes já prontos ({len(feitos)})</summary>{"".join(feitos)}</details>' if feitos else ''}
</main>
<script>
document.querySelectorAll('.check input').forEach(function(c){{
  var k='img-'+c.dataset.k, li=c.closest('li');
  try{{ if(localStorage.getItem(k)==='1'){{c.checked=true;li.classList.add('ok')}} }}catch(e){{}}
  c.addEventListener('change',function(){{
    li.classList.toggle('ok',c.checked);
    try{{ localStorage.setItem(k,c.checked?'1':'0') }}catch(e){{}}
  }});
}});
</script>
</html>"""
    destino = os.path.join(saida, "IMAGENS - abrir no navegador.html")
    with open(destino, "w") as f:
        f.write(pagina)
    print(destino)


if __name__ == "__main__":
    main()
