import {getInputProps, spring} from 'remotion';
import dadosArquivo from '../public/dados.json';
import efeitosArquivo from './efeitos.json';

// 16/10/2026 (app Cortes PRO): o app passa os dados de cada corte por --props ({dados, efeitos, capa}) e a pasta do
// corte por --public-dir (base.mp4, fotos/, sons/). Sem props (Laboratorio) vale o que esta nos arquivos daqui.
const ENTRADA = getInputProps() as {dados?: typeof dadosArquivo; efeitos?: Bruto};
const dados = ENTRADA.dados ?? dadosArquivo;
const efeitos = (ENTRADA.efeitos ?? efeitosArquivo) as Bruto;

// Tela final 1080x1920. A faixa do video (1080x1216) e a do editar.py; desde o teste 2
// o podcast fica SEMPRE num quadro menor com cantos redondos, embaixo, e os efeitos ficam em cima.
export const W = 1080;
export const H = 1920;
export const FAIXA_H = 1216;
// "quadro" = podcast no quadro de cantos redondos (aprovado no teste 8); "tela_cheia" = podcast ocupando a tela toda
// (teste 9); "faixa" = faixa do podcast 1080x1216 em y=352 com faixas PRETAS em cima e embaixo, como os cortes do
// editar.py. Vem do efeitos.json ("layout").
const LAYOUT_JSON = (efeitos as {layout?: string}).layout;
export const LAYOUT: 'quadro' | 'tela_cheia' | 'faixa' = LAYOUT_JSON === 'tela_cheia' || LAYOUT_JSON === 'faixa' ? LAYOUT_JSON : 'quadro';
export const FAIXA_Y = 352;
// em tela cheia a legenda desce para o peito (para nao tampar a boca; o rosto fica no meio da tela).
// faixa: no teste 11 a legenda desceu para y=1525 com os efeitos logo acima; no teste 12
// ele pediu para INVERTER ("deixe a legenda em cima e os motion embaixo"), mas em y=1095 ela ficou EM CIMA DO
// QUEIXO. Medido no video com o detector de rosto (626 quadros): queixo em y~1050 (o mais baixo ~1105). Teste 13:
// legenda em y=1175 (letras de ~1148 a ~1203, acento a partir de ~1136) e os efeitos embaixo dela.
export const LEGENDA_Y = LAYOUT === 'tela_cheia' ? 1450 : LAYOUT === 'faixa' ? 1175 : 1320;
// AREA SEGURA DO TIKTOK: o celular corta ~48 px de cada lado, a barra de busca/abas cobre
// o alto ate y~250 e o texto do post cobre de y~1620 para baixo. No layout "faixa" os efeitos (desenhados para
// x 40-1040; o conteudo deles vai de y~178 a ~720) ficam 34% menores, em volta do ponto (540, 450), e descem
// 957 px: ficam em x~210-870, y~1228-1586, EMBAIXO DA LEGENDA e DENTRO da faixa do podcast (ate FAIXA_FIM).
export const EFEITOS_ESCALA = LAYOUT === 'faixa' ? 0.66 : 1;
export const EFEITOS_DESCE = LAYOUT === 'faixa' ? 957 : 0;
// fim da faixa do podcast no layout "faixa" (teste 14): a foto do BYD passava do fim da faixa (y=1568, a do editar.py)
// e aparecia no PRETO; ele nao quer nada ali e preferiu "aumentar um pouco o tamanho do podcast" a diminuir os
// efeitos -> a faixa desce ate y=1600 (o recorte do rastreio tem imagem sobrando embaixo: vai no maximo ate y~984
// do video de 1080). O rosto e a legenda nao mudam de lugar.
export const FAIXA_FIM = 1600;
export const JANELA_K = 0.76; // 16/10/2026: era 0.70; ele pediu o podcast "um pouquinho maior"
export const JANELA_CY = 1200;
export const JANELA = {
	x: (W - W * JANELA_K) / 2,
	y: JANELA_CY - (FAIXA_H * JANELA_K) / 2,
	w: W * JANELA_K,
	h: FAIXA_H * JANELA_K,
};
// area dos efeitos (acima do quadro do podcast, abaixo das abas do TikTok)
export const TOPO = {y0: 170, y1: 725, cy: 455};

export const FPS = dados.fps;
export const DUR = dados.dur;
export const PALAVRAS = dados.palavras;
export const GRUPOS = dados.grupos;
export const CAMERA = dados.camera as number[][];
// 29/10/2026: cenas de câmera fechada com o podcast INTEIRO e menor (preparar_motion.cenas_menores) e o x do vídeo que aparece
export const MENOR = ((dados as {menor?: number[][]}).menor ?? []) as number[][];
// 29/10/2026: [quadro0, quadro1, y] = cenas em que a legenda desce para baixo do pescoço (camera fechada)
export const LEGENDA_YS = ((dados as {legenda_y?: number[][]}).legenda_y ?? []) as number[][];
export const MENOR_X = ((dados as {menor_x?: number[]}).menor_x ?? [0, 1920]) as number[];
export const ZOOM_CORTES = efeitos.zoom_cortes as number[];
export const PULOS = (efeitos.pulos as number[]).filter((i) => i >= 0 && i < PALAVRAS.length).map((i) => PALAVRAS[i].a);

// tempo (s) do inicio / fim de uma palavra pelo indice
// 19/10/2026: NUNCA quebrar por indice ruim (o app parava com "Cannot read properties of undefined"): indice negativo
// (-1) = fim do video; indice alem da ultima palavra = ultima palavra; indice que nao e numero = comeco.
const seguro = (i: number) => (Number.isFinite(i) ? Math.min(Math.max(0, Math.round(i)), PALAVRAS.length - 1) : 0);
export const ta = (i: number) => (i < 0 ? DUR + 1 : PALAVRAS[seguro(i)].a);
export const tb = (i: number) => (i < 0 ? DUR + 1 : PALAVRAS[seguro(i)].b);
// fim de um efeito: "fim_idx": -1 = fica ate o fim do video (16/10/2026, efeitos que fecham o corte)
export const tfim = (i: number) => (i < 0 ? DUR + 1 : PALAVRAS[i].a);

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const suave = (x: number) => {
	const c = clamp01(x);
	return c * c * (3 - 2 * c);
};
export const lin = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
export const saiRapido = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);

// mola (entrada com "pulo") a partir do tempo t0
export const mola = (t: number, t0: number, config = {damping: 13, stiffness: 170, mass: 0.7}) =>
	t < t0 ? 0 : spring({frame: (t - t0) * FPS, fps: FPS, config});

// "tremida" que some sozinha depois de uma batida
export const tremida = (t: number, inicio: number, forca: number, dur = 0.35) => {
	const p = t - inicio;
	if (p < 0 || p > dur) return {x: 0, y: 0};
	const a = forca * Math.pow(1 - p / dur, 2);
	return {x: a * Math.sin(p * 95), y: a * Math.cos(p * 77)};
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Bruto = {[k: string]: any};
// 20/10/2026: a palavra gigante brilhando
// (impacto), a placa Mercosul (placa) e o papel com carimbo vermelho (carimbo). Mesmo se algum efeitos.json antigo
// tiver, eles não entram no vídeo.
export const PROIBIDOS = new Set(['impacto', 'placa', 'carimbo']);
// 20/10/2026: nos efeitos de dois lados o escolhido fica SEMPRE à DIREITA ("nunca mais deixe verde no
// lado esquerdo"): com "vence": "esq" os lados trocam de lugar aqui, para todo tipo (versus, vsfotos).
const vencedorNaDireita = (e: Bruto): Bruto =>
	(e.tipo === 'versus' || e.tipo === 'vsfotos') && e.vence === 'esq' ? {...e, esq: e.dir, dir: e.esq, vence: 'dir'} : e;
export const EFEITOS = (efeitos.efeitos as Bruto[]).filter((e) => !PROIBIDOS.has(e.tipo)).map(vencedorNaDireita);

// um efeito sonoro: tempo (s), arquivo em public/sons (sem extensao) e volume
export type Som = {t: number; nome: string; vol: number};

// 03/12/2026: tamanho de letra para a MAIOR palavra caber na largura.
export const cabe = (texto: string, largura: number, base: number) =>
	Math.min(base, Math.floor(largura / (Math.max(1, ...String(texto ?? '').split(/\s+/).map((w) => w.length)) * 0.78)));
