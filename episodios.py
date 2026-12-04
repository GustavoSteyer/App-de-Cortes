"""
Episódios do Cortes PRO: onde ficam os arquivos e em que etapa cada corte está.

Cada episódio é uma pasta em "Episodios/<nome>/":
  <vídeo longo>.mp4
  transcricao/<vídeo longo>.srt     (feito pelo transcrever.sh)
  plano.json                        (cortes; o Claude escreve, o app e o editor completam)
  vozes.json                        (feito pelo vozes.py)
  Cortes/<id - título>/             (legenda.json, imagens/, o .mp4 final)
  tarefas/                          (registros das tarefas em segundo plano)

A etapa de cada corte é descoberta olhando os arquivos e as marcações no plano.json, assim
o app e o Claude (no chat) podem trabalhar no mesmo episódio sem se atrapalhar.
"""
import difflib
import json
import os
import re
import shutil
import subprocess
import threading
import unicodedata
from datetime import date, datetime
from pathlib import Path

PASTA_APP = Path(__file__).resolve().parent
PASTA_EPISODIOS = PASTA_APP / "Episodios"
DOCUMENTOS = Path.home() / "Documents"
# os cortes aprovados vão direto para a pasta dele de vídeos editados (pedido em 06/10/2026). Desde 15/10/2026 ele
# separou os perfis: carros em "1) Automotivo/2) Editado" e finanças em "2) Finanças/3) Editados" Editado" não existe mais). 29/10/2026: ele renomeou de novo: "1) Carros/2) Editado" e "2) Finanças/2) Editados".
PERFIS = {
    # 26/11/2026 (tarde): ele voltou "1) Carros" e "2) Finanças" para Documents e a de carros virou "2) Editados"
    "carros": {"nome": "Carros", "pasta_prontos": DOCUMENTOS / "1) Carros" / "2) Editados"},
    "financas": {"nome": "Finanças", "pasta_prontos": DOCUMENTOS / "2) Finanças" / "2) Editados", "por_dia": 3},  # 01/12/2026: ele posta 3 por dia também em finanças (antes eram 2)
}
PASTA_PRONTOS = PERFIS["carros"]["pasta_prontos"]


def achar_pasta_prontos(perfil):
    """24/11/2026: ele já renomeou a pasta de editados várias vezes ("2) Editado", "3) Editado", "3) Editados"...) e o app
    criava sozinho uma pasta NOVA com o nome antigo (os vídeos iam parar no lugar errado). Agora: se a pasta do PERFIS
    não existe, usa a pasta irmã que tenha "Editad" no nome; se não achar nenhuma, dá erro claro (não cria nada)."""
    certa = PERFIS[perfil]["pasta_prontos"]
    if certa.is_dir():
        return certa
    pai = certa.parent
    irmas = sorted(p for p in pai.iterdir() if p.is_dir() and "editad" in p.name.lower()) if pai.is_dir() else []
    if irmas:
        return irmas[0]
    # 26/11/2026: ele moveu "1) Carros" e "2) Finanças" para dentro de "1) Videos " (com espaço no fim). Se a pasta do
    # perfil sumiu, procura em Documents (até 3 níveis) a pasta do perfil ("Carros"/"Finanças", nunca a do YouTube nem
    # a do Claude) que tenha uma filha com "Editad" no nome. Nada é criado.
    def simples(t):  # o Mac grava "ç" de outro jeito (NFD): compara sem acento
        return unicodedata.normalize("NFD", t).encode("ascii", "ignore").decode().lower()
    nome = simples(PERFIS[perfil]["nome"])
    achadas = []
    for raiz, dirs, _ in os.walk(DOCUMENTOS):
        nivel = Path(raiz).relative_to(DOCUMENTOS).parts
        dirs[:] = [] if len(nivel) >= 3 else [d for d in dirs if not d.startswith(".") and "claude" not in d.lower()
                                                and "youtube" not in d.lower() and " yt" not in d.lower()]
        if nivel and nome in simples(nivel[-1]):
            achadas += [Path(raiz) / d for d in sorted(dirs) if "editad" in d.lower()]
    if achadas:
        return achadas[0]
    raise FileNotFoundError(f'Não achei a pasta de vídeos editados em "{pai}". Ela foi renomeada ou movida? '
                            f'Peça ao Claude para corrigir o caminho do perfil {PERFIS[perfil]["nome"]}.')
# "motion" = jeito novo (efeitos motion no Remotion, aprovado nos testes 14 e 15, 16/10/2026); "classico" = editar.py
ESTILOS = {"motion": "Jeito novo (efeitos motion)", "classico": "Jeito antigo"}

EXT_VIDEO = (".mp4", ".mov", ".m4v")
EXT_MIDIA = (".jpg", ".jpeg", ".png", ".webp", ".avif", ".mp4", ".mov", ".webm", ".m4v")
DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sabado", "Domingo"]  # "Sabado" sem acento, igual aos arquivos dele
POR_DIA = 3  # 3 por dia nos dois perfis (carros desde 18/11/2026; finanças desde 01/12/2026)

_trava_plano = threading.RLock()  # 25/11/2026: RLock para segurar ler+mudar+gravar juntos (antes um pedido podia apagar o outro)
_cache_falas = {}

# Etapas de um corte, na ordem (caminho novo de 06/10/2026: sem aprovar a lista antes).
# (código, nome para a tela, quem faz)
ETAPAS = [
    ("fora", "Você tirou este corte", ""),
    ("legenda", "Gerando a legenda", "app"),
    ("legenda_claude", "Claude corrigindo a legenda", "claude"),
    ("sincronizar", "Sincronizando a legenda", "app"),
    ("midias_claude", "Claude planejando e baixando as imagens", "claude"),
    ("efeitos_claude", "Claude baixando as fotos e montando os efeitos", "claude"),  # jeito novo (16/10/2026)
    ("imagens", "Você baixando as imagens", "voce"),
    ("ajuste_claude", "Claude ajustando o corte", "claude"),
    ("renderizar", "Gerando o vídeo", "app"),
    ("revisar", "Vídeo pronto: assista e aprove", "voce"),
    ("aprovado", "Aprovado (falta Mandar p/ pasta)", "voce"),  # 18/11/2026: aprovar NÃO manda mais para a pasta
    ("entregue", "Na pasta Editados", ""),
]
PREPARO = ("legenda", "legenda_claude", "sincronizar", "midias_claude", "efeitos_claude")  # o Claude e o app fazem sozinhos
NOME_ETAPA = {c: n for c, n, _ in ETAPAS}
QUEM_FAZ = {c: q for c, _, q in ETAPAS}


def nome_seguro(texto, limite=60):
    """Tira acentos e símbolos para virar nome de pasta."""
    t = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    t = re.sub(r"[^A-Za-z0-9 _-]+", "", t).strip()
    return re.sub(r"\s+", " ", t)[:limite] or "episodio"


def formatar_tempo(segundos):
    segundos = int(round(segundos or 0))
    h, resto = divmod(segundos, 3600)
    m, s = divmod(resto, 60)
    return f"{h}:{m:02d}:{s:02d}" if h else f"{m}:{s:02d}"


class Episodio:
    def __init__(self, nome):
        self.nome = nome
        self.pasta = PASTA_EPISODIOS / nome
        self.arquivo_plano = self.pasta / "plano.json"
        self.pasta_cortes = self.pasta / "Cortes"
        self.pasta_tarefas = self.pasta / "tarefas"
        self.arquivo_config = self.pasta / "config.json"

    # ---------- perfil (Carros/Finanças) e jeito (novo/antigo) ----------
    def config(self):
        """config.json do episódio: {"perfil": "carros"|"financas", "estilo": "motion"|"classico"}.
        Episódio sem config (feito antes de 16/10/2026) = carros, jeito antigo."""
        try:
            dados = json.loads(self.arquivo_config.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            dados = {}
        return {"perfil": dados.get("perfil") if dados.get("perfil") in PERFIS else "carros",
                "estilo": dados.get("estilo") if dados.get("estilo") in ESTILOS else "classico"}

    def salvar_config(self, **campos):
        dados = {**self.config(), **campos}
        self.pasta.mkdir(parents=True, exist_ok=True)
        self.arquivo_config.write_text(json.dumps(dados, ensure_ascii=False, indent=1), encoding="utf-8")

    @property
    def perfil(self):
        return self.config()["perfil"]

    @property
    def motion(self):
        return self.config()["estilo"] == "motion"

    def pasta_prontos(self):
        return achar_pasta_prontos(self.perfil)

    # ---------- jeito novo: arquivos de cada corte em Cortes/<id - título>/motion/ ----------
    def pasta_motion(self, corte):
        return self.pasta_corte(corte) / "motion"

    def _json_motion(self, corte, nome):
        try:
            return json.loads((self.pasta_motion(corte) / nome).read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return None

    def efeitos(self, corte):
        return self._json_motion(corte, "efeitos.json")

    def conferencia_motion(self, corte):
        return self._json_motion(corte, "conferencia.json")

    def capa_final(self, corte):
        arq = self.pasta_corte(corte) / "capa.jpg"
        return arq if arq.exists() else None

    # ---------- arquivos ----------
    def video(self):
        for arq in sorted(self.pasta.glob("*")):
            if arq.suffix.lower() in EXT_VIDEO and not arq.name.startswith("."):
                return arq
        return None

    def transcricao(self):
        lista = sorted((self.pasta / "transcricao").glob("*.srt"))
        return lista[0] if lista else None

    def falas(self):
        """Linhas da transcrição do vídeo longo: [(início, fim, texto)] (guardadas até o .srt mudar)."""
        srt = self.transcricao()
        if not srt:
            return []
        chave = (str(srt), srt.stat().st_mtime)
        if _cache_falas.get("chave") != chave:
            def seg(x):
                h, m, r = x.strip().split(":")
                s, ms = r.split(",")
                return int(h) * 3600 + int(m) * 60 + int(s) + int(ms) / 1000
            linhas = []
            for bloco in srt.read_text(encoding="utf-8").strip().split("\n\n"):
                partes = bloco.split("\n")
                if len(partes) >= 3 and "-->" in partes[1]:
                    a, b = partes[1].split("-->")
                    linhas.append((seg(a), seg(b), " ".join(partes[2:]).strip()))
            _cache_falas.update(chave=chave, linhas=linhas)
        return _cache_falas["linhas"]

    def tem_vozes(self):
        return (self.pasta / "vozes.json").exists()

    # ---------- plano ----------
    def plano(self):
        if not self.arquivo_plano.exists():
            return None
        with _trava_plano:
            return json.loads(self.arquivo_plano.read_text(encoding="utf-8"))

    def salvar_plano(self, plano):
        with _trava_plano:
            tmp = self.arquivo_plano.with_suffix(".tmp")
            tmp.write_text(json.dumps(plano, ensure_ascii=False, indent=1), encoding="utf-8")
            tmp.replace(self.arquivo_plano)

    def mudar_corte(self, cid, **campos):
        with _trava_plano:
            plano = self.plano()
            corte = self.corte(cid, plano)
            corte.update(campos)
            self.salvar_plano(plano)
            return corte

    def mudar_plano(self, **campos):
        with _trava_plano:
            plano = self.plano()
            plano.update(campos)
            self.salvar_plano(plano)

    def cortes(self, plano=None):
        plano = plano or self.plano()
        return plano.get("cortes", []) if plano else []

    def corte(self, cid, plano=None):
        for c in self.cortes(plano):
            if int(c["id"]) == int(cid):
                return c
        raise KeyError(f"corte {cid} não existe")

    # ---------- pastas de cada corte (mesmo nome que o editar.py usa) ----------
    def nome_pasta_corte(self, corte):
        return re.sub(r'[\\/:*?"<>|]', "", f'{corte["id"]} - {corte.get("titulo", "corte")}')[:80]

    def pasta_corte(self, corte):
        return self.pasta_cortes / self.nome_pasta_corte(corte)

    def video_final(self, corte):
        arq = self.pasta_corte(corte) / (self.nome_pasta_corte(corte) + ".mp4")
        return arq if arq.exists() else None

    def legenda(self, corte):
        arq = self.pasta_corte(corte) / "legenda.json"
        if not arq.exists():
            return None
        try:
            return json.loads(arq.read_text(encoding="utf-8"))
        except ValueError:
            return None

    # ---------- etapa de cada corte ----------
    def etapa(self, corte, plano=None):
        if corte.get("entregue"):
            return "entregue"
        if corte.get("aprovado") is False:  # "✕ Não quero este corte"
            return "fora"
        if corte.get("ok_revisao"):  # 18/11/2026: ele clicou em "Aprovar"; só vai para a pasta no "Mandar p/ pasta"
            return "aprovado"
        if self.legenda(corte) is None:
            return "legenda"
        if not corte.get("legenda_ok"):
            return "legenda_claude"
        if not corte.get("duracao_ok"):
            return "sincronizar"
        if self.motion:
            # jeito novo (16/10/2026): não tem a etapa "Imagens e Vídeos". O Claude baixa as fotos, monta os efeitos e a capa e marca "efeitos_ok".
            if not corte.get("efeitos_ok"):
                return "efeitos_claude"
            if corte.get("ajuste"):
                return "ajuste_claude"
            if not self.video_final(corte) or corte.get("refazer"):
                # 26/11/2026: só gera com os SELOS
                # (selos.py) batendo com o corte como está AGORA. Mudou trechos/recorte/legenda/efeitos depois do
                # selo = volta para o Claude conferir de novo (vale também para corte refeito, não só o novo).
                import selos
                if not selos.liberado(self, corte, plano):
                    return "efeitos_claude"
                return "renderizar"
            return "revisar"
        # 15/10/2026: o Claude também baixa as mídias (buscar_midias.py); até terminar o corte não aparece
        # pela metade na tela de Imagens e Vídeos
        if not corte.get("imagens") or corte.get("buscando_midias"):
            return "midias_claude"
        if corte.get("ajuste"):  # ele pediu um ajuste na tela Revisar cortes
            return "ajuste_claude"
        if not corte.get("imagens_ok"):
            return "imagens"
        if not self.video_final(corte) or corte.get("refazer"):
            return "renderizar"
        return "revisar"

    def ativos(self, plano=None):
        """Cortes que ele não tirou."""
        plano = plano or self.plano()
        return [c for c in self.cortes(plano) if c.get("aprovado") is not False]

    def preparo(self):
        """Andamento da etapa 1 depois de "Achar os melhores cortes" (0 a 100)."""
        plano = self.plano()
        cortes = self.ativos(plano) if plano else []
        if not cortes:
            return 0
        pontos = {"legenda": 0, "legenda_claude": 1, "sincronizar": 2, "midias_claude": 3, "efeitos_claude": 3}

        def ponto(c):
            etapa = self.etapa(c, plano)
            if etapa == "midias_claude" and c.get("imagens"):  # baixando as mídias: anda a cada uma pronta
                lista = c["imagens"]
                return 3 + sum(1 for m in lista if m.get("arquivo") or m.get("escolher")) / (len(lista) + 1)
            return pontos.get(etapa, 4)
        feito = sum(ponto(c) for c in cortes)
        return round(100 * feito / (4 * len(cortes)))

    def etapa_geral(self):
        """Qual das 4 etapas da barra lateral está em andamento (1 a 4)."""
        plano = self.plano()
        cortes = self.ativos(plano) if plano else []
        etapas = [self.etapa(c, plano) for c in cortes]
        # só volta para a etapa 1 enquanto NENHUM corte passou da preparação (08/10/2026: refazer o
        # começo de um corte só jogava a página de volta para "Vídeo longo" e confundia)
        if not etapas or all(e in PREPARO for e in etapas):
            return 1
        if self.motion:  # jeito novo: sem a etapa 2 (Imagens e Vídeos); os cortes sendo gerados aparecem em Revisar
            return 4 if all(e in ("aprovado", "entregue") for e in etapas) else 3
        if any(not self.video_final(c) for c in cortes):
            return 2
        return 4 if all(e in ("aprovado", "entregue") for e in etapas) else 3

    # ---------- o que mostrar na tela ----------
    def duracao(self, corte):
        bruto = sum(float(b) - float(a) for a, b in corte.get("trechos", []))
        return bruto / float(corte.get("velocidade", 1.0))

    def midias(self, corte):
        """Lista das mídias do corte, com a frase falada e o arquivo escolhido."""
        legenda = self.legenda(corte) or []
        pasta = self.pasta_corte(corte)
        lista = []
        vel = float(corte.get("velocidade", 1.0))
        for n, m in enumerate(corte.get("imagens", [])):
            idx = m.get("idx")
            t = legenda[idx]["a"] if idx is not None and idx < len(legenda) else m.get("t", 0)
            arquivo = m.get("arquivo")
            existe = bool(arquivo) and (pasta / arquivo).exists()
            lista.append({
                "n": n,
                "t": t,
                "tempo": formatar_tempo(t / vel),  # tempo no corte pronto (acelerado)
                "tipo": m.get("tipo", "imagem"),
                "busca": m.get("busca", ""),
                "baixar": m.get("baixar", ""),
                "antes": "", "palavra": "", "depois": "",
                **frase(legenda, idx, t),
                # 09/10/2026: o "▶ Assistir" toca 8 s antes até 8 s depois da palavra NO VÍDEO LONGO e a frase
                # escrita é o que se ouve nesse pedaço (antes a frase vinha do corte e não batia com o vídeo).
                **self.trecho_assistir(corte, t, legenda[idx]["txt"] if idx is not None and idx < len(legenda) else ""),
                "arquivo": arquivo if existe else None,
                "e_video": existe and arquivo.lower().endswith((".mp4", ".mov", ".webm", ".m4v")),
                "continua": bool(m.get("continua")),
                "outra": m.get("outra", ""),
                "auto": existe and bool(m.get("auto")),  # 15/10/2026: o Claude baixou sozinho
                "escolher": "" if existe else m.get("escolher", ""),  # o Claude não achou uma boa: ele escolhe
                # "▶ Assistir": de 8 s antes até 8 s depois da palavra amarela,
                # no vídeo longo. A legenda já está no tempo normal (sem a aceleração): NÃO multiplicar
                # pela velocidade (antes multiplicava e o trecho saía até 6 s fora do lugar).
                # 09/10/2026: os 8 s são contados NO VÍDEO LONGO, a partir da palavra. Antes voltava 8 s
                # dentro do corte e, logo depois do gancho, caía no trecho do gancho (outra parte do podcast).
            })
        return lista

    def creditos(self, corte):
        """Créditos das fotos do Wikimedia Commons que estão no corte (15/10/2026), num texto só para ele colar
        na descrição do post. A licença CC BY / CC BY-SA pede autor + licença + fonte. O Pixabay não pede crédito.
        Foto que ele trocou na tela perde a "fonte" e sai daqui."""
        pasta = self.pasta_corte(corte)
        linhas = []
        fontes = [(m.get("fonte") or {}, m.get("arquivo")) for m in corte.get("imagens", [])]
        if self.motion:  # jeito novo: as fotos que o Claude baixou para os efeitos (imagens/creditos.json)
            try:
                cred = json.loads((pasta / "imagens" / "creditos.json").read_text(encoding="utf-8"))
            except (OSError, ValueError):
                cred = {}
            fontes = [(f, f"imagens/{nome}") for nome, f in cred.items()]
        for fonte, arquivo in fontes:
            m = {"arquivo": arquivo}
            if fonte.get("site") != "wikimedia" or not m.get("arquivo") or not (pasta / m["arquivo"]).exists():
                continue
            autor = fonte.get("autor") or "autor desconhecido"
            linha = f"{autor}, {fonte.get('licenca') or 'licença livre'}, via Wikimedia Commons"
            if linha not in linhas:
                linhas.append(linha)
        return ("Fotos: " + "; ".join(linhas)) if linhas else ""

    def trecho_assistir(self, corte, t, palavra):
        """Pedaço do vídeo longo do "▶ Assistir" e a frase falada nele, com a palavra em destaque."""
        w = para_o_longo(corte.get("trechos", []), t)
        ini, fim = max(0.0, w - 8), w + 8
        # 09/10/2026: a frase tem SÓ o que é falado nesses 16 s. O .srt só tem o tempo da linha,
        # então o tempo de cada palavra é estimado pela posição dela dentro da linha.
        palavras = []
        for a, b, txt in self.falas():
            if b < ini - 1 or a > fim + 1:
                continue
            ps = txt.split()
            for pi, p in enumerate(ps):
                tp = a + (b - a) * (pi + 0.5) / max(len(ps), 1)
                if ini <= tp <= fim:
                    palavras.append((tp, p))
        if not palavras:
            return {"longo": round(ini, 2), "longo_dur": 16, "antes": "", "palavra": palavra.strip(), "depois": ""}
        # acha a palavra (a transcrição do longo pode ter escrito diferente, ex.: "estoque" = Stock)
        alvo = _simples(palavra)
        cands = []
        for k, (tp, p) in enumerate(palavras):
            sp = _simples(p)
            nota = 1.0 if sp == alvo else 0.9 if alvo and alvo in sp else \
                difflib.SequenceMatcher(None, sp, alvo).ratio() if alvo else 0
            if nota >= 0.45:
                cands.append((-nota + abs(tp - w) / 6, k, nota))
        if cands:
            _, k, nota = min(cands)
            meio = palavras[k][1] if nota >= 0.9 else palavra.strip()  # escrita diferente: mostra a corrigida
        else:
            k = min(range(len(palavras)), key=lambda x: abs(palavras[x][0] - w))
            meio = palavra.strip()
        return {"longo": round(ini, 2), "longo_dur": 16,
                "antes": " ".join(p for _, p in palavras[:k]), "palavra": meio,
                "depois": " ".join(p for _, p in palavras[k + 1:])}

    def trocar_palavra(self, corte, n, texto):
        """ "Entrar em outra palavra?": acha a palavra digitada na frase da mídia e muda o idx."""
        m = corte["imagens"][n]
        m.setdefault("idx_original", m.get("idx"))
        texto = texto.strip()
        if not texto:
            m["idx"] = m.pop("idx_original")
            m.pop("outra", None)
            return True
        # 09/10/2026: procura no corte INTEIRO e fica com a ocorrência mais perto da palavra original
        # (antes só procurava na frase e quase tudo que ele digitava dava "Não achei"). Aceita escrita
        # parecida (ex.: sem acento, plural) e frase de várias palavras.
        legenda = self.legenda(corte) or []
        procura = [x for x in (_simples(p) for p in texto.split()) if x]
        if not procura:
            return False
        palavras = [_simples(legenda[i]["txt"]) for i in range(len(legenda))]
        orig = m["idx_original"] or 0

        def bate(a, b):
            return a == b or (len(b) >= 3 and (a.startswith(b) or b.startswith(a))) or \
                difflib.SequenceMatcher(None, a, b).ratio() >= 0.8

        achados = [i for i in range(len(palavras))
                   if all(i + k < len(palavras) and bate(palavras[i + k], procura[k]) for k in range(len(procura)))]
        if not achados:
            return False
        m["idx"] = min(achados, key=lambda i: abs(i - orig))
        m["outra"] = texto
        return True

    def conferencia(self, corte):
        """A lista de monetização do MANUAL, calculada com o que dá para medir."""
        midias = self.midias(corte)
        com_arquivo = [m for m in midias if m["arquivo"]]
        dur = self.duracao(corte)
        tempos = sorted(m["t"] for m in com_arquivo)
        maior_buraco, fim_anterior = 0.0, 0.0
        for t in tempos:
            maior_buraco = max(maior_buraco, t - fim_anterior)
            fim_anterior = t + 3.0
        maior_buraco = max(maior_buraco, dur - fim_anterior) if tempos else dur
        return [
            ("Gancho forte nos 4 primeiros segundos", bool(corte.get("gancho")), corte.get("gancho", "")),
            ("Legenda corrigida e sincronizada", bool(corte.get("legenda_ok") and corte.get("duracao_ok")), ""),
            ("7 a 8 mídias (15/10/2026)", 3 <= len(com_arquivo) <= 8, f"{len(com_arquivo)} mídias"),
            ("Nunca mais de 12 s só com o podcast", maior_buraco <= 12.5, f"maior trecho sem mídia: {maior_buraco:.0f} s"),
            ("Duração entre 1:01 e 1:15", 61 <= dur <= 75, formatar_tempo(dur)),
        ]

    def resumo(self):
        plano = self.plano()
        cortes = self.cortes(plano)
        etapas = [self.etapa(c, plano) for c in cortes] if plano else []
        cfg = self.config()
        return {
            "nome": self.nome,
            "perfil": PERFIS[cfg["perfil"]]["nome"],
            "motion": cfg["estilo"] == "motion",
            "video": self.video().name if self.video() else None,
            "transcrito": self.transcricao() is not None,
            "cancelado": self.transcricao() is None and (self.pasta / ".transcricao_cancelada").exists(),
            "total": len(cortes),
            "aprovados": sum(1 for e in etapas if e != "fora"),
            "entregues": etapas.count("entregue") + etapas.count("aprovado"),
            "etapa": self.etapa_geral(),
        }


def _simples(txt):
    return re.sub(r"[^a-z0-9%]", "", unicodedata.normalize("NFKD", txt).encode("ascii", "ignore").decode().lower())


def para_o_longo(trechos, s):
    """Tempo do corte (sem a aceleração) → tempo no vídeo longo."""
    acc = 0.0
    for a, b in trechos:
        a, b = float(a), float(b)
        if s <= acc + (b - a):
            return a + (s - acc)
        acc += b - a
    return float(trechos[-1][1]) if trechos else 0.0


def janela_assistir(trechos, s):
    """ "▶ Assistir" (09/10/2026): até 8 s antes e 8 s depois da palavra, mas só DENTRO do trecho do corte
    em que ela está. Antes mostrava partes do podcast que não estão no corte (ex.: o gancho, ou uma fala
    que foi tirada), e o que se ouvia não batia com a frase escrita."""
    # pedaços seguidos no vídeo longo (só a pausa foi tirada entre eles) contam como um trecho só
    blocos, acc = [], 0.0
    for a, b in trechos:
        a, b = float(a), float(b)
        if blocos and 0 <= a - blocos[-1][1] < 1.5:
            blocos[-1][1] = b
        else:
            blocos.append([a, b])
        if s <= acc + (b - a) and "w" not in locals():
            w, bloco = a + (s - acc), len(blocos) - 1
        acc += b - a
    if "w" not in locals():
        return (float(trechos[-1][1]) if trechos else 0.0), 16
    a, b = blocos[bloco]
    ini, fim = max(a, w - 8), min(b, w + 8)
    if fim - ini < 5:  # trecho curtinho (ex.: o gancho): mostra um pouco em volta mesmo assim
        ini, fim = max(0.0, w - 3), w + 3
    return round(ini, 2), round(fim - ini, 2)


def janela_da_frase(legenda, idx):
    """Primeira e última palavra da frase mostrada na tela para a mídia."""
    if not legenda:
        return 0, -1
    alvo = idx if idx is not None and idx < len(legenda) else 0
    return _limites(legenda, alvo)


def frase(legenda, idx, t):
    """A frase que está sendo dita quando a mídia entra, com a palavra em destaque.
    Mesma regra do links.py do editor: frases inteiras, ~14 palavras antes e ~8 depois."""
    if not legenda:
        return {}
    alvo = idx if idx is not None and idx < len(legenda) else min(
        range(len(legenda)), key=lambda i: abs(legenda[i]["a"] - t))
    ini, fim = _limites(legenda, alvo)

    def juntar(a, b):
        return " ".join(legenda[i]["txt"].strip() for i in range(a, b) if legenda[i]["txt"].strip())

    return {"antes": juntar(ini, alvo), "palavra": legenda[alvo]["txt"].strip(),
            "depois": juntar(alvo + 1, fim + 1)}


def _limites(legenda, alvo):

    def fim_frase(i):
        return bool(re.search(r"[.?!]$", legenda[i]["txt"].strip()))

    ini = alvo
    while ini > 0 and alvo - ini < 26 and not fim_frase(ini - 1):
        ini -= 1
    while alvo - ini < 14 and ini > 0:
        ini -= 1
        while ini > 0 and alvo - ini < 26 and not fim_frase(ini - 1):
            ini -= 1
    fim = alvo
    while fim < len(legenda) - 1 and fim - alvo < 18 and not fim_frase(fim):
        fim += 1
    while fim - alvo < 8 and fim < len(legenda) - 1:
        fim += 1
        while fim < len(legenda) - 1 and fim - alvo < 18 and not fim_frase(fim):
            fim += 1
    return ini, fim


def todos():
    if not PASTA_EPISODIOS.exists():
        return []
    pastas = [p for p in PASTA_EPISODIOS.iterdir() if p.is_dir() and not p.name.startswith(".")]
    pastas.sort(key=lambda p: p.stat().st_mtime, reverse=True)
    return [Episodio(p.name) for p in pastas]


def novo_nome(base):
    nome = nome_seguro(base)
    final, n = nome, 2
    while (PASTA_EPISODIOS / final).exists():
        final, n = f"{nome} {n}", n + 1
    return final


# ---------- cortes prontos ----------
def texto_do_post(corte):
    post = corte.get("post") or {}
    titulo = post.get("titulo") or corte.get("titulo", "")
    return (titulo + " " + " ".join(post.get("hashtags", []))).strip()


def proximo_numero_e_dia(pasta=PASTA_PRONTOS, por_dia=None):
    """Continua a fila da pasta de editados do perfil: número seguinte ao último e o dia em que ele vai postar.
    São 3 cortes por dia: se o último dia já tem 3, passa para o dia seguinte.
    Pasta vazia: começa em 1, no dia de amanhã. Cada perfil (carros/finanças) tem a sua fila."""
    feitos = []
    for f in pasta.glob("*.mp4"):
        m = FORMATO_PRONTO.match(f.stem)
        if m and _sem_acento(m.group(2)) in DIAS_SEM_ACENTO:
            feitos.append((int(m.group(1)), DIAS_SEM_ACENTO.index(_sem_acento(m.group(2)))))
    if not feitos:
        return 1, DIAS[(date.today().weekday() + 1) % 7]
    feitos.sort(reverse=True)
    numero, dia = feitos[0]
    no_mesmo_dia = 0  # conta só os últimos seguidos (a semana pode dar a volta)
    for _, d in feitos:
        if d != dia:
            break
        no_mesmo_dia += 1
    if no_mesmo_dia >= (por_dia or POR_DIA):
        dia = (dia + 1) % 7
    return numero + 1, DIAS[dia]


def _sem_acento(txt):
    return unicodedata.normalize("NFD", txt).encode("ascii", "ignore").decode().lower()


DIAS_SEM_ACENTO = [_sem_acento(d) for d in DIAS]


PASTA_CAPAS = "1) Capa"  # subpasta das capas dentro da pasta de editados


def entregar(episodio, corte):
    """Copia o vídeo final para a pasta de editados do perfil com o nome do jeito que o usuário usa:
    "N) Dia - Título #hashtags.mp4". Jeito novo: a capa vai junto, com o mesmo nome + " (capa).jpg"."""
    pasta = episodio.pasta_prontos()  # 24/11/2026: não cria pasta (achar_pasta_prontos acha a renomeada ou dá erro claro)
    texto = re.sub(r'[\\/:*?"<>|]', "", texto_do_post(corte))
    # 17/10/2026: NÃO duplicar. Se esse corte (mesmo título+hashtags) já está na pasta, o arquivo novo
    # SUBSTITUI o que está lá (mesmo número e dia), em vez de criar outro.
    base = None
    for velho in pasta.glob("*.mp4"):
        m = FORMATO_PRONTO.match(velho.stem)
        if m and f"{m.group(3)} {m.group(4)}".split() == texto.split():
            base = velho.stem
            break
    if base is None:
        numero, dia = proximo_numero_e_dia(pasta, PERFIS[episodio.perfil].get("por_dia"))
        base = f"{numero}) {dia} - {texto}"[:228]
    nome = base + ".mp4"
    shutil.copy2(episodio.video_final(corte), pasta / nome)
    esconder_extensao(pasta / nome)
    # 18/11/2026: sem capa. O app não cria nem copia mais capas.
    return nome


def esconder_extensao(arquivo):
    """O ".mp4" fica escondido no Finder, igual aos outros vídeos dele (o arquivo continua .mp4)."""
    script = f'tell application "Finder" to set extension hidden of (POSIX file "{arquivo}" as alias) to true'
    subprocess.run(["osascript", "-e", script], capture_output=True)


def desentregar(arquivo, pasta=PASTA_PRONTOS):
    """Desfez a aprovação: manda o vídeo (e a capa, se tiver) da pasta de editados para a Lixeira
    (nunca apaga de vez)."""
    arq = (pasta / arquivo).resolve()
    if arq.parent != pasta.resolve() or not arq.is_file():
        return False
    capa = arq.parent / PASTA_CAPAS / (arq.stem + " (capa).jpg")
    if not capa.is_file():  # capa antiga, ao lado do vídeo
        capa = arq.with_name(arq.stem + " (capa).jpg")
    for item in (arq, capa):
        if not item.is_file():
            continue
        lixeira = Path.home() / ".Trash" / item.name
        if lixeira.exists():  # já tem um com o mesmo nome na Lixeira
            lixeira = lixeira.with_stem(f"{item.stem} {datetime.now():%H%M%S}")
        shutil.move(str(item), str(lixeira))
    return True


FORMATO_PRONTO = re.compile(r"^(\d+)\)\s*(\S+)\s*-\s*(.*?)\s*((?:#\S+\s*)*)$")


def prontos():
    try:
        pasta = achar_pasta_prontos("carros")
    except FileNotFoundError:
        return []
    lista = []
    for arq in pasta.glob("*.mp4"):
        m = FORMATO_PRONTO.match(arq.stem)
        numero, dia, titulo, tags = (int(m.group(1)), m.group(2), m.group(3), m.group(4).split()) if m \
            else (0, "", arq.stem, [])
        lista.append({"arquivo": arq.name, "numero": numero, "dia": dia, "titulo": titulo,
                      "hashtags": tags, "texto": (titulo + " " + " ".join(tags)).strip(),
                      "mb": arq.stat().st_size / 1e6})
    lista.sort(key=lambda v: v["numero"], reverse=True)
    return lista
