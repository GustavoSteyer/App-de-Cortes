// Cortes PRO: o que acontece quando você clica nos botões da página.

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
let enviando = 0; // enquanto envia arquivo, a página não se atualiza sozinha

function aviso(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(aviso.timer);
  aviso.timer = setTimeout(() => (t.hidden = true), 2600);
}

// aviso que aparece depois de a página recarregar
function avisoDepois(msg) {
  try { sessionStorage.setItem("aviso", msg); } catch (e) {}
}
try {
  const guardado = sessionStorage.getItem("aviso");
  if (guardado) { sessionStorage.removeItem("aviso"); aviso(guardado); }
} catch (e) {}

// Chama uma ação no servidor (POST com JSON). Devolve a resposta ou null se deu erro.
async function chamar(url, dados = {}) {
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(dados),
    });
    const resp = await r.json().catch(() => ({}));
    if (!r.ok) { aviso(resp.erro || "Algo deu errado. Tente de novo."); return null; }
    return resp;
  } catch (e) {
    aviso("O app não respondeu. Ele ainda está ligado?");
    return null;
  }
}

function irParaEtapa(n) {
  const url = new URL(location.href);
  url.searchParams.set("etapa", n);
  location.href = url;
}

// Botões com data-acao: chamam o servidor e recarregam a página
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-acao]");
  if (!b) return;
  if (b.dataset.confirmar && !confirm(b.dataset.confirmar)) return;
  b.setAttribute("disabled", "");
  const resp = await chamar(b.dataset.acao, b.dataset.dados ? JSON.parse(b.dataset.dados) : {});
  if (!resp) { b.removeAttribute("disabled"); return; }
  // 24/11/2026: se nenhuma conversa do Claude está ouvindo, dizer isso (antes dizia "já está escolhendo" sempre)
  if (resp.claude === "esperando") avisoDepois("Pedido guardado, mas nenhuma conversa do Claude está ouvindo: abra o Claude e escreva “faça os cortes”");
  else if (b.dataset.aviso) avisoDepois(b.dataset.aviso);
  if (b.dataset.depois) irParaEtapa(b.dataset.depois);
  else location.reload();
});

// Excluir o vídeo longo (vai para a Lixeira)
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-excluir]");
  if (!b) return;
  e.preventDefault();  // o ✕ fica dentro da linha que abre o vídeo: não abrir
  if (!confirm("Mandar este vídeo longo e tudo que foi feito com ele para a Lixeira?")) return;
  const resp = await chamar(`/api/ep/${encodeURIComponent(b.dataset.excluir)}/excluir`);
  if (resp) { avisoDepois("Vídeo longo mandado para a Lixeira"); location.href = resp.endereco; }
});

// "Copiar créditos" (15/10/2026) e "Copiar texto do post" (16/10/2026): copia o texto do botão (data-copiar)
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-copiar]");
  if (!b) return;
  try {
    await navigator.clipboard.writeText(b.dataset.copiar);
  } catch (erro) {  // navegador sem permissão: copia pelo jeito antigo
    const caixa = document.createElement("textarea");
    caixa.value = b.dataset.copiar;
    document.body.append(caixa);
    caixa.select();
    document.execCommand("copy");
    caixa.remove();
  }
  aviso(b.dataset.copiado || "Créditos copiados: cole na descrição do post");
});

// "Pedir ajuste": manda o texto da caixinha para o Claude
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-ajuste]");
  if (!b) return;
  const texto = $("#" + b.dataset.campo).value.trim();
  const temPrint = b.closest(".melhorar") && $(".prints-lista .mini", b.closest(".melhorar"));
  if (!texto && !temPrint) { aviso("Escreva o que quer mudar ou solte um print"); return; }
  b.setAttribute("disabled", "");
  const resp = await chamar(b.dataset.ajuste, { texto });
  if (!resp) { b.removeAttribute("disabled"); return; }
  // 20/10/2026: sem copiar e colar, o pedido vai sozinho para o Claude
  avisoDepois(resp.claude === "esperando"
    ? "Pedido guardado: o Claude faz assim que abrir a conversa dele"
    : "Pedido enviado: o Claude já está arrumando");
  location.reload();
});

// Envia um arquivo (vídeo longo ou imagem) aos pedaços, mostrando o progresso.
function enviar(url, arquivo, progresso, cabecalhos = {}) {
  return new Promise((ok, falha) => {
    enviando++;
    const xhr = new XMLHttpRequest();
    window.envioAtual = xhr;
    xhr.open("PUT", url);
    xhr.setRequestHeader("X-Nome-Arquivo", encodeURIComponent(arquivo.name));
    for (const [k, v] of Object.entries(cabecalhos)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => e.lengthComputable && progresso && progresso(e.loaded / e.total);
    xhr.onload = () => {
      enviando--;
      let resp = {};
      try { resp = JSON.parse(xhr.responseText); } catch (e) {}
      xhr.status < 300 ? ok(resp) : falha(resp.erro || "Não consegui enviar o arquivo");
    };
    xhr.onerror = () => { enviando--; falha("A conexão caiu. O app ainda está ligado?"); };
    xhr.onabort = () => { enviando--; falha("Envio cancelado"); };
    xhr.send(arquivo);
  });
}

// Áreas onde dá para soltar arquivo (ou clicar para escolher)
function prepararSoltar(area, aoEscolher, botao) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = area.dataset.aceita || "";
  input.hidden = true;
  area.after(input);
  (botao || area).addEventListener("click", (e) => {
    if (botao || !e.target.closest("button,a")) input.click();
  });
  input.addEventListener("change", () => input.files[0] && aoEscolher(input.files[0]));
  area.addEventListener("dragover", (e) => { e.preventDefault(); area.classList.add("sobre"); });
  area.addEventListener("dragleave", () => area.classList.remove("sobre"));
  area.addEventListener("drop", (e) => {
    e.preventDefault();
    area.classList.remove("sobre");
    if (e.dataTransfer.files[0]) aoEscolher(e.dataTransfer.files[0]);
  });
}

// ---------- revisar: prints junto com o pedido de ajuste ----------
$$(".prints[data-prints]").forEach((area) => {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.multiple = true;
  input.hidden = true;
  area.after(input);
  const mandar = async (arquivos) => {
    const imagens = [...arquivos].filter((a) => /^image\//.test(a.type));
    if (!imagens.length) { aviso("Solte uma imagem (print)"); return; }
    $(".dica", area).textContent = "Enviando…";
    try {
      for (const a of imagens) await enviar(area.dataset.prints, a);
      location.reload();
    } catch (erro) { aviso(erro); $(".dica", area).textContent = "Tente de novo"; }
  };
  area.addEventListener("click", (e) => { if (!e.target.closest("button")) input.click(); });
  input.addEventListener("change", () => input.files.length && mandar(input.files));
  area.addEventListener("dragover", (e) => { e.preventDefault(); area.classList.add("sobre"); });
  area.addEventListener("dragleave", () => area.classList.remove("sobre"));
  area.addEventListener("drop", (e) => { e.preventDefault(); area.classList.remove("sobre"); mandar(e.dataTransfer.files); });
  // 18/11/2026 (protótipo aprovado): também dá para colar o print (Cmd+V) dentro da caixa de texto do ajuste
  const caixa = area.closest(".melhorar") && $("textarea", area.closest(".melhorar"));
  if (caixa) caixa.addEventListener("paste", (e) => {
    const fs = [...(e.clipboardData?.files || [])].filter((f) => /^image\//.test(f.type));
    if (fs.length) { e.preventDefault(); mandar(fs); }
  });
});
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-tirar-print]");
  if (!b) return;
  const area = b.closest("[data-prints-url]") || b.closest("[data-prints]");
  const url = area.dataset.printsUrl || area.dataset.prints;
  if (await chamar(url + "/remover", { nome: b.dataset.tirarPrint })) location.reload();
});

// ---------- etapa 1: carregar o vídeo longo ----------
// 16/10/2026: antes de carregar, ele escolhe o perfil (Carros ou Finanças): cor dos efeitos, título/hashtags e a
// pasta onde o corte aprovado vai. Sem escolher, o "Começar" fica apagado.
let perfilEscolhido = "";
$$(".perfil[data-perfil]").forEach((b) => {
  b.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();  // o botão fica dentro da área de soltar: não abrir a escolha de arquivo
    perfilEscolhido = b.dataset.perfil;
    $$(".perfil[data-perfil]").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
    $("#escolherVideo").removeAttribute("disabled");
  });
});
const dropVideo = $("#drop-video");
if (dropVideo) {
  prepararSoltar(dropVideo, async (arquivo) => {
    if (!perfilEscolhido) { aviso("Escolha antes se o vídeo é de Carros ou de Finanças"); return; }
    $("#envio").hidden = false;
    $("#escolherVideo").hidden = true;
    $("#envio-nome").textContent = arquivo.name;
    try {
      const resp = await enviar("/api/episodios", arquivo, (p) => {
        $("#envio .bar i").style.width = (p * 100).toFixed(0) + "%";
        $("#envio-pct").textContent = (p * 100).toFixed(0) + "%";
      }, { "X-Perfil": perfilEscolhido, "X-Estilo": "motion" });
      location.href = resp.endereco;
    } catch (erro) {
      aviso(erro);
      $("#envio").hidden = true;
      $("#escolherVideo").hidden = false;
    }
  }, $("#escolherVideo"));
}

// ---------- etapa 2: soltar a imagem no lugar certo ----------
$$(".slot[data-envio]").forEach((slot) => {
  prepararSoltar(slot, async (arquivo) => {
    if (!/^(image|video)\//.test(arquivo.type)) { aviso("Use uma imagem ou um vídeo"); return; }
    slot.innerHTML = "Enviando…";
    try {
      await enviar(slot.dataset.envio, arquivo, (p) => (slot.innerHTML = `${(p * 100).toFixed(0)}%`));
      location.reload();
    } catch (erro) {
      aviso(erro);
      slot.innerHTML = "Tente de novo";
    }
  });
});

// ---------- etapa 2: "Entrar em outra palavra?" ----------
$$(".outra").forEach((campo) => {
  const salvar = async () => {
    if (campo.value === campo.defaultValue) return;
    const resp = await chamar(campo.dataset.url, { texto: campo.value });
    if (resp) location.reload();
  };
  campo.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); campo.blur(); } });
  campo.addEventListener("change", salvar);
});

// ---------- janela do vídeo (▶ Assistir) ----------
const janela = $("#janela");
const jv = $("#janelaVideo");
let fimTrecho = null, inicioTrecho = 0;

function abrirVideo(titulo, src, inicio = null, dur = null) {
  $("#janelaTitulo").textContent = titulo;
  fimTrecho = inicio === null ? null : inicio + dur;
  inicioTrecho = inicio || 0;
  jv.controls = inicio === null;          // corte pronto: com os controles normais
  $("#janelaBotoes").hidden = inicio === null;  // trecho do vídeo longo: só Pausar/Repetir
  if (jv.getAttribute("src") !== src) jv.src = src;
  janela.hidden = false;
  const tocar = () => { jv.currentTime = inicioTrecho; jv.play().catch(() => {}); };
  if (jv.readyState >= 1) tocar(); else jv.addEventListener("loadedmetadata", tocar, { once: true });
  $("#janelaTocar").textContent = "⏸ Pausar";
}
function fecharVideo() { jv.pause(); janela.hidden = true; }
jv.addEventListener("timeupdate", () => {
  if (fimTrecho !== null && jv.currentTime >= fimTrecho) {  // acabou o trecho: para e oferece repetir
    jv.pause();
    $("#janelaTocar").textContent = "↺ Repetir";
  }
});
$("#janelaTocar").addEventListener("click", () => {
  if (fimTrecho !== null && jv.currentTime >= fimTrecho - 0.05) { jv.currentTime = inicioTrecho; jv.play(); }
  else if (jv.paused) jv.play(); else jv.pause();
  $("#janelaTocar").textContent = jv.paused ? "▶ Continuar" : "⏸ Pausar";
});
$("#fecharJanela").addEventListener("click", fecharVideo);
janela.addEventListener("click", (e) => { if (e.target === janela) fecharVideo(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !janela.hidden) fecharVideo(); });
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-video]");
  if (b) abrirVideo(b.dataset.titulo, b.dataset.video);
  const t = e.target.closest(".assistir-trecho");
  if (t && window.VIDEO_LONGO) abrirVideo(t.dataset.titulo, window.VIDEO_LONGO, Number(t.dataset.inicio), Number(t.dataset.dur));
});

// ---------- a página se atualiza sozinha quando algo muda ----------
function ocupadoNaTela() {
  const foco = document.activeElement;
  return enviando || !janela.hidden || (foco && foco.matches("input, textarea") && foco.value);
}
if (window.EPISODIO) {
  setInterval(async () => {
    if (ocupadoNaTela()) return;
    try {
      const r = await fetch(`/api/ep/${encodeURIComponent(window.EPISODIO)}/estado`);
      const e = await r.json();
      // terminou de gerar os cortes: vai sozinho para "Revisar cortes"
      try {
        if (e.gerando) sessionStorage.setItem("gerando", window.EPISODIO);
        else if (sessionStorage.getItem("gerando") === window.EPISODIO) {
          sessionStorage.removeItem("gerando");
          avisoDepois("Cortes prontos! Pode revisar");
          irParaEtapa(3);
          return;
        }
      } catch (erro) {}
      if (e.versao !== window.VERSAO) { location.reload(); return; }
      // as barras andam sem recarregar a página
      for (const [chave, b] of Object.entries(e.barras || {})) {
        const job = $(`[data-barra="${chave}"]`);
        if (!job || b.pct === null) continue;
        $("i", job).style.width = b.pct + "%";
        $(".st", job).textContent = b.st;
        if (b.titulo) $("b", job).textContent = b.titulo;
        job.classList.toggle("ok", b.pct === 100);
      }
    } catch (erro) { /* app desligado: tenta de novo daqui a pouco */ }
  }, 3000);
}
