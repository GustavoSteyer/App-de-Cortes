"""
Buscar as mídias sozinho.

Antes ele baixava à mão (Google/Pinterest) cada imagem da lista "Imagens e Vídeos". Agora o Claude busca
no Wikimedia Commons (fotos com licença livre, sem chave) e no Pixabay (fotos e vídeos, chave no arquivo
"chaves (cole aqui).txt"), OLHA as opções numa prancha numerada, escolhe a melhor e baixa para
Cortes/<id - titulo>/imagens/ com o mesmo nome que o app usa ("01 - ....jpg"). A mídia fica com
"auto": true e "fonte" (autor e licença, para os créditos), e o Claude já põe o "recorte" (regra 7 do MANUAL).
Onde não houver boa opção, a mídia fica vazia com "escolher" e ele escolhe na tela, como antes.

Enquanto o corte tem "buscando_midias": true ele fica na etapa "Claude planejando e baixando as imagens"
(não aparece na tela de Imagens e Vídeos pela metade). O comando "pronto" tira a marca.

Roda com o Python do editor (tem o Pillow), nesta pasta:
  PY="4) Não mexer/.venv/bin/python"
  $PY buscar_midias.py buscar   <episódio> <corte> [n ...]   opções de cada mídia + prancha numerada para olhar
  $PY buscar_midias.py escolher <episódio> <corte> <n> <k> [--recorte x0,y0,x1,y1 | --sem-recorte] [--inicio s]
  $PY buscar_midias.py ver      <episódio> <corte> <n>       foto com grade (para o recorte) ou quadros do vídeo
  $PY buscar_midias.py recorte  <episódio> <corte> <n> x0 y0 x1 y1   (ou "nada" = a foto já está boa)
  $PY buscar_midias.py inicio   <episódio> <corte> <n> <segundo do vídeo baixado onde ele começa>
  $PY buscar_midias.py sem      <episódio> <corte> <n> "motivo"   não achei uma boa: ele escolhe
  $PY buscar_midias.py pronto   <episódio> <corte>          confere, libera o corte na tela e mostra os créditos
(n = posição da mídia na lista "imagens" do corte, começando em 0; k = número da opção na prancha)
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

import episodios
from episodios import Episodio

PASTA_APP = Path(__file__).resolve().parent
FONTE = PASTA_APP / "4) Não mexer" / "fontes" / "Montserrat.ttf"
EXT_VIDEO = (".mp4", ".mov", ".webm", ".m4v")
AMBIENTE = dict(os.environ, PATH="/opt/homebrew/bin:/usr/local/bin:" + os.environ.get("PATH", ""))

# O Pixabay bloqueia quem não parece navegador; o Wikimedia pede um nome do programa.
NAVEGADOR = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
             "(KHTML, like Gecko) Chrome/126.0 Safari/537.36")
UA_WIKI = "CortesPRO/1.0 (app pessoal de cortes de video; python urllib)"

MIN_LADO = 800        # menor que isso nem entra na prancha (o editor amplia com IA abaixo de 1000)
BOM_LADO = 1200       # de preferência
MAX_OPCOES = 12       # 3 colunas x 4 linhas na prancha
# licenças livres que deixam usar em vídeo com crédito (nada de NC = não comercial, nem ND = sem alteração)
LICENCA_OK = re.compile(r"^(cc0|cc[- ]zero|public domain|pd\b|pdm|no restrictions|cc by(-sa)?( \d(\.\d)?)?"
                        r"( [a-z]{2,3})?|attribution(-sharealike)?( \d\.\d)?)", re.I)


def pasta_busca(ep, cid, n):
    """Onde ficam as opções baixadas para olhar (fora da pasta do corte, para não misturar com as mídias)."""
    return ep.pasta / ".busca" / str(cid) / f"{n + 1:02d}"


# ======================================================================
# Internet
# ======================================================================
def ler(url, ua=NAVEGADOR, tentativas=4):
    erro = None
    for i in range(tentativas):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": ua})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            erro = e
            if e.code not in (429, 500, 502, 503, 504):
                break
        except (urllib.error.URLError, TimeoutError, OSError) as e:
            erro = e
        time.sleep(2 * (i + 1))
    # nunca mostrar a chave do Pixabay no erro
    raise RuntimeError(f"não consegui baixar ({re.sub(r'key=[^&]+', 'key=…', str(erro))})")


def baixar_arquivo(url, destino, ua=NAVEGADOR):
    """Vídeos: baixa aos pedaços direto para o arquivo."""
    parcial = destino.with_name(destino.name + ".baixando")
    req = urllib.request.Request(url, headers={"User-Agent": ua})
    with urllib.request.urlopen(req, timeout=120) as r, open(parcial, "wb") as f:
        shutil.copyfileobj(r, f, 4 * 1024 * 1024)
    parcial.replace(destino)


def chave_pixabay():
    """A mesma chave que ele colou para o vídeo longo (Videos longos/chaves (cole aqui).txt)."""
    if os.environ.get("PIXABAY"):
        return os.environ["PIXABAY"].strip()
    lugares = [PASTA_APP / "chaves (cole aqui).txt", PASTA_APP.parent / "Videos longos" / "chaves (cole aqui).txt"]
    lugares += sorted(PASTA_APP.parent.glob("*/chaves*.txt"))
    for arq in lugares:
        if arq.is_file():
            for linha in arq.read_text(encoding="utf-8", errors="ignore").splitlines():
                if linha.strip().upper().startswith("PIXABAY="):
                    chave = linha.split("=", 1)[1].strip()
                    if chave:
                        return chave
    return None


def _sem_html(txt):
    """Texto do Wikimedia (vem em HTML) limpo para os créditos: sem tags, sem emoji/bandeira das assinaturas."""
    txt = re.sub(r"<[^>]+>", " ", txt or "")
    txt = txt.replace("&amp;", "&").replace("&#039;", "'").replace("&quot;", '"')
    txt = "".join(ch for ch in txt if unicodedata.category(ch) not in ("So", "Sk", "Cs", "Co", "Cn"))
    txt = re.sub(r"\(\s+", "(", re.sub(r"\s+\)", ")", re.sub(r"\s+", " ", txt)))
    return txt.strip(" ,;")


# ======================================================================
# Buscas
# ======================================================================
def wikimedia(termo, limite=10):
    params = {
        "action": "query", "format": "json", "generator": "search", "gsrnamespace": 6,
        "gsrsearch": f"{termo} filetype:bitmap", "gsrlimit": 24,
        "prop": "imageinfo", "iiprop": "url|size|mime|extmetadata", "iiurlwidth": 500,
        "iiextmetadatafilter": "LicenseShortName|Artist|Credit|NonFree|ObjectName",
    }
    dados = json.loads(ler("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params), UA_WIKI))
    paginas = sorted((dados.get("query") or {}).get("pages", {}).values(), key=lambda p: p.get("index", 99))
    achados = []
    for p in paginas:
        ii = (p.get("imageinfo") or [{}])[0]
        meta = ii.get("extmetadata") or {}
        lic = _sem_html((meta.get("LicenseShortName") or {}).get("value", ""))
        w, h, mime = ii.get("width", 0), ii.get("height", 0), ii.get("mime", "")
        if mime not in ("image/jpeg", "image/png", "image/webp", "image/tiff") or max(w, h) < MIN_LADO:
            continue
        if not LICENCA_OK.match(lic) or re.search(r"\b(nc|nd)\b", lic, re.I) or \
                str((meta.get("NonFree") or {}).get("value", "")).lower() == "true":
            continue
        if w > 1920 and "/500px-" in ii.get("thumburl", ""):
            final = ii["thumburl"].replace("/500px-", "/1920px-")
        elif mime in ("image/jpeg", "image/png", "image/webp"):
            final = ii["url"]
        else:
            continue
        autor = _sem_html((meta.get("Artist") or {}).get("value", "")) or \
            _sem_html((meta.get("Credit") or {}).get("value", ""))
        if re.search(r"unknown|desconhecid", autor, re.I):  # vinha "Unknown authorUnknown author"
            autor = "autor desconhecido"
        achados.append({
            "site": "wikimedia", "tipo": "imagem", "w": w, "h": h, "licenca": lic,
            "autor": autor[:80], "titulo": p.get("title", "").replace("File:", ""),
            "pagina": ii.get("descriptionurl", ""), "baixar": final, "miniatura": ii.get("thumburl") or ii["url"],
        })
        if len(achados) >= limite:
            break
    return achados


def pixabay_fotos(termo, chave, lang="en", limite=6):
    params = {"key": chave, "q": termo[:100], "image_type": "photo", "per_page": 20,
              "safesearch": "true", "lang": lang}
    dados = json.loads(ler("https://pixabay.com/api/?" + urllib.parse.urlencode(params)))
    achados = []
    for hit in dados.get("hits", []):
        if max(hit.get("imageWidth", 0), hit.get("imageHeight", 0)) < MIN_LADO:
            continue
        # largeImageURL tem no máximo 1280 px (o tamanho original só com acesso especial)
        esc = min(1.0, 1280 / max(hit["imageWidth"], hit["imageHeight"]))
        achados.append({
            "site": "pixabay", "tipo": "imagem", "w": int(hit["imageWidth"] * esc), "h": int(hit["imageHeight"] * esc),
            "licenca": "Pixabay (livre, sem crédito)", "autor": hit.get("user", ""), "titulo": hit.get("tags", ""),
            "pagina": hit.get("pageURL", ""), "baixar": hit["largeImageURL"], "miniatura": hit["webformatURL"],
        })
        if len(achados) >= limite:
            break
    return achados


def pixabay_videos(termo, chave, lang="en", limite=8):
    params = {"key": chave, "q": termo[:100], "per_page": 20, "safesearch": "true", "lang": lang}
    dados = json.loads(ler("https://pixabay.com/api/videos/?" + urllib.parse.urlencode(params)))
    achados = []
    for hit in dados.get("hits", []):
        videos = hit.get("videos") or {}
        # o maior que não seja 4K (pesado demais): large costuma ser 1920x1080; se ele for 4K, o medium é 2560x1440
        v = next((videos[q] for q in ("large", "medium", "small") if (videos.get(q) or {}).get("url")
                  and 720 <= min(videos[q].get("width", 0), videos[q].get("height", 0))
                  and max(videos[q].get("width", 0), videos[q].get("height", 0)) <= 2560), None)
        if not v:
            continue
        mini = (videos.get("medium") or {}).get("thumbnail") or (videos.get("small") or {}).get("thumbnail") or \
            (videos.get("tiny") or {}).get("url")  # sem miniatura: pega um quadro do vídeo pequeno
        achados.append({
            "site": "pixabay", "tipo": "video", "w": v["width"], "h": v["height"], "dur": hit.get("duration", 0),
            "licenca": "Pixabay (livre, sem crédito)", "autor": hit.get("user", ""), "titulo": hit.get("tags", ""),
            "pagina": hit.get("pageURL", ""), "baixar": v["url"], "miniatura": mini,
        })
        if len(achados) >= limite:
            break
    return achados


def _intercalar(listas, limite):
    """Junta as listas de cada termo, uma de cada vez, sem repetir (pela página: o endereço de download do
    Pixabay muda a cada busca, mesmo sendo a mesma foto)."""
    vistos, saida = set(), []
    for i in range(max((len(l) for l in listas), default=0)):
        for l in listas:
            if i < len(l) and _id(l[i]) not in vistos:
                vistos.add(_id(l[i]))
                saida.append(l[i])
    return saida[:limite]


def _id(c):
    return c.get("pagina") or c["baixar"]


def opcoes(midia):
    """Busca as opções de uma mídia pelos termos de "procurar" (inglês ou nome do modelo, o Claude escreve no
    plano). Sem "procurar", usa a "busca" (português, a mesma do Google/Pinterest), que acha bem menos."""
    termos = [t.strip() for t in (midia.get("procurar") or []) if t.strip()]
    busca = (midia.get("busca") or "").strip()
    pares = [(t, "en") for t in termos] or ([(busca, "pt")] if busca else [])
    chave = chave_pixabay()
    wiki, fotos, videos, avisos = [], [], [], []
    for termo, lang in pares:
        for nome, fazer, lista in (
                ("Wikimedia", lambda: wikimedia(termo), wiki),
                ("Pixabay fotos", lambda: pixabay_fotos(termo, chave, lang) if chave else [], fotos),
                ("Pixabay vídeos", lambda: pixabay_videos(termo, chave, lang)
                 if chave and midia.get("tipo") == "video" else [], videos)):
            try:
                lista.append([dict(c, termo=termo) for c in fazer()])
            except Exception as e:  # uma busca que falhou não pode parar as outras
                avisos.append(f"{nome} ({termo}): {e}")
    if not chave:
        avisos.append("sem a chave do Pixabay (Videos longos/chaves (cole aqui).txt): só Wikimedia")
    if midia.get("tipo") == "video":
        cotas = [(videos, 8), (wiki, 3), (fotos, 1)]
    else:
        cotas = [(wiki, 8), (fotos, 4)]
    escolhidas = []
    for listas, cota in cotas:
        escolhidas += _intercalar(listas, cota)
    # sobrou espaço (ex.: Wikimedia achou pouco): completa com o resto
    for listas, _ in cotas:
        for c in _intercalar(listas, MAX_OPCOES):
            if len(escolhidas) < MAX_OPCOES and _id(c) not in {_id(x) for x in escolhidas}:
                escolhidas.append(c)
    return escolhidas[:MAX_OPCOES], avisos


# ======================================================================
# Prancha (para o Claude OLHAR as opções)
# ======================================================================
def _fonte(tamanho):
    try:
        fonte = ImageFont.truetype(str(FONTE), tamanho)
    except OSError:
        return ImageFont.load_default()
    try:
        fonte.set_variation_by_name("Bold")  # a Montserrat do editor vem fininha (Thin) por padrão
    except Exception:
        pass
    return fonte


def _miniatura(c, destino):
    try:
        if c["tipo"] == "video" and c["miniatura"].endswith(EXT_VIDEO):
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", "1", "-i", c["miniatura"], "-frames:v", "1",
                            "-vf", "scale=500:-2", str(destino)], env=AMBIENTE, timeout=90, check=True)
        else:
            dados = ler(c["miniatura"], UA_WIKI if c["site"] == "wikimedia" else NAVEGADOR)
            Image.open(BytesIO(dados)).convert("RGB").save(destino, quality=88)
        return True
    except Exception:
        return False


def prancha(ep, corte, n, lista, saida):
    m = corte["imagens"][n]
    pasta = saida.parent
    with ThreadPoolExecutor(4) as ex:
        ok = list(ex.map(lambda kc: _miniatura(kc[1], pasta / f"{kc[0]}.jpg"), enumerate(lista, 1)))
    TW, TH, RODAPE, COLS = 420, 270, 44, 3
    linhas = max(1, (len(lista) + COLS - 1) // COLS)
    topo = 70
    folha = Image.new("RGB", (TW * COLS, topo + (TH + RODAPE) * linhas), "white")
    d = ImageDraw.Draw(folha)
    legenda = ep.legenda(corte) or []
    palavra = legenda[m["idx"]]["txt"].strip() if m.get("idx") is not None and m["idx"] < len(legenda) else ""
    d.text((10, 8), f'Corte {corte["id"]} · mídia {n} · palavra "{palavra}" · {m.get("tipo", "imagem")}',
           fill="black", font=_fonte(24))
    d.text((10, 40), f'busca: {m.get("busca", "")}   {" | ".join(m.get("procurar") or [])}'[:110],
           fill="#555", font=_fonte(18))
    for k, (c, tem) in enumerate(zip(lista, ok), 1):
        x, y = TW * ((k - 1) % COLS), topo + (TH + RODAPE) * ((k - 1) // COLS)
        if tem:
            im = Image.open(pasta / f"{k}.jpg")
            im.thumbnail((TW - 8, TH - 8))
            folha.paste(im, (x + (TW - im.width) // 2, y + (TH - im.height) // 2))
        else:
            d.text((x + 20, y + TH // 2), "(não abriu)", fill="red", font=_fonte(20))
        d.rectangle([x + 4, y + 4, x + 58, y + 50], fill="#ffd400")
        d.text((x + 12, y + 8), str(k), fill="black", font=_fonte(30))
        site = "WIKI" if c["site"] == "wikimedia" else "PIXABAY"
        info = f'{site} {"VÍDEO " + str(c.get("dur", 0)) + "s " if c["tipo"] == "video" else ""}{c["w"]}×{c["h"]}'
        cor = "#0a7d32" if max(c["w"], c["h"]) >= BOM_LADO else "#b06000"
        d.text((x + 8, y + TH + 2), info, fill=cor, font=_fonte(19))
        d.text((x + 8, y + TH + 23), c["titulo"][:46], fill="#555", font=_fonte(14))
    folha.save(saida, quality=85)


# ======================================================================
# Comandos
# ======================================================================
def _carregar(nome_ep, cid):
    ep = Episodio(nome_ep)
    if not ep.arquivo_plano.exists():
        sys.exit(f"Episódio “{nome_ep}” não tem plano.json")
    plano = ep.plano()
    return ep, plano, ep.corte(int(cid), plano)


def _mudar_midia(ep, cid, n, mudar):
    """Lê o plano de novo na hora de gravar (o app também grava nele) e muda só esta mídia."""
    plano = ep.plano()
    corte = ep.corte(int(cid), plano)
    mudar(corte, corte["imagens"][n])
    ep.salvar_plano(plano)
    return corte


def _frase(ep, corte, n):
    m = corte["imagens"][n]
    f = episodios.frase(ep.legenda(corte) or [], m.get("idx"), m.get("t", 0))
    return f'{f.get("antes", "")} [{f.get("palavra", "")}] {f.get("depois", "")}'.strip()


def cmd_buscar(nome_ep, cid, *ns):
    ep, plano, corte = _carregar(nome_ep, cid)
    imagens = corte.get("imagens") or []
    if not imagens:
        sys.exit("Este corte ainda não tem a lista de imagens")
    if not corte.get("buscando_midias") and not corte.get("imagens_ok"):
        ep.mudar_corte(int(cid), buscando_midias=True)  # não aparece pela metade na tela dele
    alvo = [int(x) for x in ns] or list(range(len(imagens)))
    for n in alvo:
        m = imagens[n]
        if m.get("arquivo") and not m.get("auto"):
            print(f"\n== mídia {n}: ele já soltou um arquivo ({m['arquivo']}), não mexo")
            continue
        pasta = pasta_busca(ep, corte["id"], n)
        shutil.rmtree(pasta, ignore_errors=True)
        pasta.mkdir(parents=True)
        lista, avisos = opcoes(m)
        for k, c in enumerate(lista, 1):
            c["k"] = k
        (pasta / "opcoes.json").write_text(json.dumps(lista, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"\n== mídia {n} ({m.get('tipo', 'imagem')}) · {_frase(ep, corte, n)}")
        print(f"   baixar: {m.get('baixar', '')} · porque: {m.get('porque', '')}")
        for a in avisos:
            print(f"   aviso: {a}")
        if not lista:
            print("   nenhuma opção: tente outros termos em \"procurar\" ou use o comando sem")
            continue
        saida = pasta / "prancha.jpg"
        prancha(ep, corte, n, lista, saida)
        for c in lista:
            extra = f' {c.get("dur")}s' if c["tipo"] == "video" else ""
            print(f'   {c["k"]:>2} {c["site"]:<9} {c["tipo"]}{extra} {c["w"]}x{c["h"]} {c["licenca"]} · {c["titulo"][:70]}')
        print(f"   PRANCHA: {saida}")


def _nome_arquivo(n, m, ext):
    base = episodios.nome_seguro(m.get("busca") or m.get("baixar") or "midia", 40)
    return f"imagens/{n + 1:02d} - {base}{ext}"


def cmd_escolher(nome_ep, cid, n, k, *resto):
    n, k = int(n), int(k)
    ep, plano, corte = _carregar(nome_ep, cid)
    m = corte["imagens"][n]
    if m.get("arquivo") and not m.get("auto") and "--forcar" not in resto:
        sys.exit("Ele já soltou um arquivo nesta mídia: não troco (use --forcar só se ele pedir)")
    lista = json.loads((pasta_busca(ep, corte["id"], n) / "opcoes.json").read_text(encoding="utf-8"))
    c = next(x for x in lista if x["k"] == k)
    pasta_corte = ep.pasta_corte(corte)
    (pasta_corte / "imagens").mkdir(parents=True, exist_ok=True)
    if c["tipo"] == "video":
        rel = _nome_arquivo(n, m, ".mp4")
        baixar_arquivo(c["baixar"], pasta_corte / rel)
        teste = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                                str(pasta_corte / rel)], capture_output=True, text=True, env=AMBIENTE)
        if teste.returncode != 0 or not teste.stdout.strip():
            (pasta_corte / rel).unlink(missing_ok=True)
            sys.exit("O vídeo baixado não abre: escolha outra opção")
    else:
        rel = _nome_arquivo(n, m, ".jpg")
        im = Image.open(BytesIO(ler(c["baixar"], UA_WIKI if c["site"] == "wikimedia" else NAVEGADOR)))
        if im.mode in ("RGBA", "LA", "P"):  # sem transparência: o editor trataria como "PNG sem fundo"
            im = im.convert("RGBA")
            fundo = Image.new("RGB", im.size, "white")
            fundo.paste(im, mask=im.split()[3])
            im = fundo
        im = im.convert("RGB")
        im.thumbnail((2400, 2400))
        im.save(pasta_corte / rel, quality=92)
    antigo = m.get("arquivo") if m.get("auto") else None
    if antigo and antigo != rel:
        (pasta_corte / antigo).unlink(missing_ok=True)  # a que eu tinha baixado antes (nunca uma dele)

    def mudar(corte, m):
        m.update(arquivo=rel, auto=True, fonte={k2: c[k2] for k2 in ("site", "autor", "licenca", "titulo", "pagina")})
        for campo in ("escolher", "recorte", "inicio"):
            m.pop(campo, None)
        if "--sem-recorte" in resto and c["tipo"] != "video":
            m["recorte"] = None
        if "--recorte" in resto:
            m["recorte"] = _ler_recorte(resto[resto.index("--recorte") + 1].split(","))
        if "--inicio" in resto:
            m["inicio"] = float(resto[resto.index("--inicio") + 1])
        if corte.get("imagens_ok"):
            corte["refazer"] = True  # trocou a mídia de um corte já gerado: gera de novo
    _mudar_midia(ep, cid, n, mudar)
    print(f"Baixei a opção {k} em {rel} ({c['site']}, {c['licenca']})")
    cmd_ver(nome_ep, cid, n)


def _ler_recorte(valores):
    x0, y0, x1, y1 = (float(v) for v in valores)
    if not (0 <= x0 < x1 <= 1 and 0 <= y0 < y1 <= 1):
        sys.exit("Recorte inválido: use frações de 0 a 1, x0 < x1 e y0 < y1")
    return [round(x0, 3), round(y0, 3), round(x1, 3), round(y1, 3)]


def cmd_ver(nome_ep, cid, n):
    """Foto: com grade de 10 em 10% (para escolher o recorte) e o recorte atual em vermelho.
    Vídeo: 1 quadro por segundo, para pôr o "inicio" ~1 s antes da ação (regra 6a do MANUAL)."""
    n = int(n)
    ep, plano, corte = _carregar(nome_ep, cid)
    m = corte["imagens"][n]
    if not m.get("arquivo"):
        sys.exit("Esta mídia ainda não tem arquivo")
    arq = ep.pasta_corte(corte) / m["arquivo"]
    pasta = pasta_busca(ep, corte["id"], n)
    pasta.mkdir(parents=True, exist_ok=True)
    saida = pasta / "ver.jpg"
    if arq.suffix.lower() in EXT_VIDEO:
        dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                                    str(arq)], capture_output=True, text=True, env=AMBIENTE).stdout.strip() or 0)
        tiles = []
        with tempfile.TemporaryDirectory() as tmp:
            for s in range(0, min(int(dur - 0.2) + 1, 24)):
                q = Path(tmp) / f"{s}.jpg"
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(s), "-i", str(arq), "-frames:v", "1",
                                "-vf", "scale=320:-2", str(q)], env=AMBIENTE, capture_output=True)
                if q.exists():
                    t = Image.open(q).convert("RGB")
                    ImageDraw.Draw(t).rectangle([0, 0, 64, 30], fill="#ffd400")
                    ImageDraw.Draw(t).text((6, 3), f"{s}s", fill="black", font=_fonte(22))
                    tiles.append(t)
        if not tiles:
            sys.exit("Não consegui tirar quadros do vídeo")
        tw, th, cols = tiles[0].width, max(t.height for t in tiles), 6
        folha = Image.new("RGB", (tw * cols, th * ((len(tiles) + cols - 1) // cols)), "white")
        for i, t in enumerate(tiles):
            folha.paste(t, (tw * (i % cols), th * (i // cols)))
        folha.save(saida, quality=85)
        print(f"Vídeo de {dur:.1f} s, início atual: {m.get('inicio', 0)} s")
    else:
        im = Image.open(arq).convert("RGB")
        im.thumbnail((1100, 1100))
        d = ImageDraw.Draw(im)
        f = _fonte(16)
        for i in range(1, 10):
            x, y = im.width * i / 10, im.height * i / 10
            d.line([(x, 0), (x, im.height)], fill=(255, 255, 0), width=1)
            d.line([(0, y), (im.width, y)], fill=(255, 255, 0), width=1)
            d.text((x + 3, 3), f".{i}", fill=(255, 255, 0), font=f, stroke_width=2, stroke_fill="black")
            d.text((3, y + 2), f".{i}", fill=(255, 255, 0), font=f, stroke_width=2, stroke_fill="black")
        if m.get("recorte"):
            x0, y0, x1, y1 = m["recorte"]
            d.rectangle([x0 * im.width, y0 * im.height, x1 * im.width - 1, y1 * im.height - 1],
                        outline=(255, 0, 0), width=4)
        im.save(saida, quality=88)
        with Image.open(arq) as orig:
            print(f"Foto {orig.width}x{orig.height}, recorte atual: {m.get('recorte', 'ainda não decidi')}")
    print(f"VER: {saida}")


def cmd_recorte(nome_ep, cid, n, *valores):
    n = int(n)
    rec = None if valores[:1] in (("nada",), ("null",)) else _ler_recorte(valores)
    _mudar_midia(Episodio(nome_ep), cid, n, lambda c, m: m.update(recorte=rec))
    print(f"Recorte da mídia {n}: {rec}")
    if rec:
        cmd_ver(nome_ep, cid, n)  # para conferir que o objeto inteiro ficou dentro


def cmd_inicio(nome_ep, cid, n, segundos):
    _mudar_midia(Episodio(nome_ep), cid, int(n), lambda c, m: m.update(inicio=float(segundos)))
    print(f"O vídeo da mídia {n} começa em {float(segundos)} s")


def cmd_sem(nome_ep, cid, n, motivo="não achei uma imagem boa"):
    n = int(n)
    ep, plano, corte = _carregar(nome_ep, cid)
    m = corte["imagens"][n]
    if m.get("arquivo") and not m.get("auto"):
        sys.exit("Ele já soltou um arquivo nesta mídia: deixo como está")
    if m.get("arquivo"):
        (ep.pasta_corte(corte) / m["arquivo"]).unlink(missing_ok=True)

    def mudar(corte, m):
        for campo in ("arquivo", "auto", "fonte", "recorte", "inicio"):
            m.pop(campo, None)
        m["escolher"] = motivo
    _mudar_midia(ep, cid, n, mudar)
    print(f"Mídia {n} fica para ele escolher: {motivo}")


def cmd_pronto(nome_ep, cid):
    ep, plano, corte = _carregar(nome_ep, cid)
    faltam = []
    for n, m in enumerate(corte.get("imagens", [])):
        video = (m.get("arquivo") or "").lower().endswith(EXT_VIDEO)
        if not m.get("arquivo") and not m.get("escolher"):
            faltam.append(f"mídia {n}: sem arquivo (escolha uma opção ou use o comando sem)")
        elif m.get("auto") and not video and "recorte" not in m:
            faltam.append(f"mídia {n}: falta o recorte (comando recorte ... ou recorte ... nada)")
        elif m.get("arquivo") and not (ep.pasta_corte(corte) / m["arquivo"]).exists():
            faltam.append(f"mídia {n}: o arquivo {m['arquivo']} sumiu")
    if faltam:
        sys.exit("Ainda falta:\n  " + "\n  ".join(faltam))
    plano = ep.plano()
    ep.corte(int(cid), plano).pop("buscando_midias", None)
    ep.salvar_plano(plano)
    corte = ep.corte(int(cid))
    feitas = sum(1 for m in corte["imagens"] if m.get("arquivo"))
    print(f"Corte {cid} liberado na tela: {feitas} de {len(corte['imagens'])} mídias baixadas")
    print("Créditos: " + (ep.creditos(corte) or "(nenhuma foto do Wikimedia)"))


COMANDOS = {"buscar": cmd_buscar, "escolher": cmd_escolher, "ver": cmd_ver, "recorte": cmd_recorte,
            "inicio": cmd_inicio, "sem": cmd_sem, "pronto": cmd_pronto}

if __name__ == "__main__":
    if len(sys.argv) < 4 or sys.argv[1] not in COMANDOS:
        sys.exit(__doc__)
    COMANDOS[sys.argv[1]](*sys.argv[2:])
