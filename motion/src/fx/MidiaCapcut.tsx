import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {Bruto, clamp01, FAIXA_FIM, FAIXA_Y, FPS, LEGENDA_Y, Som, ta, W} from '../tempo';

// FOTO / VÍDEO BAIXADO "DO JEITO DO CAPCUT". Medido nos 82 cortes dele (256 a 337):
//  - "recorte" = PNG SEM FUNDO (carro, pneu, peça) por cima do podcast, no meio, mais ou menos 70% da largura, logo
//    acima da legenda. Entra em ~0,4 s crescendo de ~45% para 100% com borrão de movimento; som de clique.
//  - "cheia"   = foto/vídeo retangular na LARGURA TODA da tela, no meio da faixa (pode tampar a pessoa). Entra em
//    ~0,3 s com zoom + giro + borrão (a "transição de zoom" do CapCut); som de woosh.
//  - depois de entrar, as duas vão crescendo devagar (~6%) e saem num CORTE SECO (o CapCut não anima a saída).
//  - a legenda fica SEMPRE por cima (camada de cima no Corte.tsx), nada passa da faixa (y 352-1600).
// Campos: {"tipo": "midia", "idx", "fim_idx", "foto": "x.png"|"video": "x.mp4", "modo": "recorte"|"cheia",
//          "prop" (o preparar_motion mede), "inicio" (vídeo: segundo onde começa), "som" (opcional), "largura" (opcional)}
const ENTRA_RECORTE = 0.4;
const ENTRA_CHEIA = 0.3;
const CRESCE = 0.06;
const BASE_LEGENDA = LEGENDA_Y - 50; // a foto termina acima das letras da legenda (y~1125)

export const tempoMidia = (e: Bruto) => ({ini: ta(e.idx) - 0.04, fim: ta(e.fim_idx)});

export const sonsMidia = (e: Bruto): Som[] => {
	const {ini} = tempoMidia(e);
	const recorte = e.modo === 'recorte';
	const nome = e.som ?? (recorte ? 'capcut_clique' : 'capcut_woosh');
	if (nome === 'nenhum') return [];
	// "capcut_*" = sons tirados dos cortes dele: volume próprio (ver Sons.tsx), ~10 dB abaixo da voz
	return [{t: Math.max(0, ini - (nome === 'capcut_woosh' ? 0.08 : 0)), nome, vol: nome.startsWith('capcut_') ? 0.55 : 0.5}];
};

const sai = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);

// 18/11/2026: duas coisas ditas coladas aparecem LADO A LADO. A 1ª entra no meio na palavra dela e,
// na palavra da 2ª ("lado_idx"), desliza para a esquerda; a 2ª entra à direita ("lado": "dir"). As duas ficam juntas.
const LARG_LADO = 440; // dentro da área segura do TikTok (botões à direita a partir de x~1010)
const CX_LADO = {esq: 300, dir: 780};
const caixaLado = (e: Bruto, lado: 'esq' | 'dir') => {
	const prop = Number(e.prop ?? 1.5);
	let w = LARG_LADO;
	let h = w / prop;
	if (h > 420) {
		h = 420;
		w = h * prop;
	}
	return {x: CX_LADO[lado] - w / 2, y: Math.max(FAIXA_Y + 40, BASE_LEGENDA - h), w, h};
};

// 24/11/2026: GRUPO de fotos sem fundo que vão SE SOMANDO na tela.
// Cada uma tem "grupo" (mesmo nome), "cx" (centro x, fixo) e "largura"; todas saem juntas no mesmo "fim_idx".
const caixaGrupo = (e: Bruto) => {
	const prop = Number(e.prop ?? 1.5);
	let w = Number(e.largura ?? 330);
	let h = w / prop;
	if (h > 300) {
		h = 300;
		w = h * prop;
	}
	return {x: Number(e.cx) - w / 2, y: Math.max(FAIXA_Y + 40, BASE_LEGENDA - h), w, h};
};

// onde fica a mídia na tela (x, y, largura, altura); t = tempo (a 1ª do par desliza para a esquerda)
export const caixaMidia = (e: Bruto, t = 0) => {
	if (e.modo === 'recorte' && e.grupo !== undefined && e.cx !== undefined) return caixaGrupo(e);
	if (e.modo === 'recorte' && e.lado === 'dir') return caixaLado(e, 'dir');
	if (e.modo === 'recorte' && e.lado_idx !== undefined) {
		const meio = caixaMeio(e);
		const esq = caixaLado(e, 'esq');
		const p = sai((t - ta(e.lado_idx)) / 0.35);
		return {x: meio.x + (esq.x - meio.x) * p, y: meio.y + (esq.y - meio.y) * p, w: meio.w + (esq.w - meio.w) * p, h: meio.h + (esq.h - meio.h) * p};
	}
	return caixaMeio(e);
};

const caixaMeio = (e: Bruto) => {
	const prop = Number(e.prop ?? 1.5);
	const faixaH = FAIXA_FIM - FAIXA_Y;
	if (e.modo === 'recorte') {
		let w = Number(e.largura ?? 760);
		let h = w / prop;
		const maxH = 620;
		if (h > maxH) {
			h = maxH;
			w = h * prop;
		}
		const y = Math.max(FAIXA_Y + 40, BASE_LEGENDA - h);
		return {x: (W - w) / 2, y, w, h};
	}
	const w = W;
	const h = Math.min(faixaH, w / prop);
	// cabe acima da legenda? então termina logo acima dela;
	// senão fica no meio da faixa e a legenda passa por cima
	const y = h <= BASE_LEGENDA - FAIXA_Y ? BASE_LEGENDA - h : FAIXA_Y + (faixaH - h) / 2;
	return {x: 0, y, w, h};
};

export const MidiaCapcut: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const {ini, fim} = tempoMidia(e);
	if (t < ini || t >= fim) return null;
	const recorte = e.modo === 'recorte';
	const c = caixaMidia(e, t);
	const dur = recorte ? ENTRA_RECORTE : ENTRA_CHEIA;
	const p = sai((t - ini) / dur);
	const cresce = 1 + CRESCE * clamp01((t - ini) / Math.max(0.5, fim - ini));
	const borrao = (1 - p) * (recorte ? 22 : 30);
	const opac = clamp01((t - ini) / (recorte ? 0.12 : 0.08));
	const escala = recorte ? 0.45 + 0.55 * p : 1.6 - 0.6 * p;
	const giro = recorte ? 0 : (1 - p) * 9;
	// borrão "de movimento": esticado na direção do zoom (mais largo que alto no começo)
	const estica = recorte ? 1 + 0.35 * (1 - p) : 1;
	const conteudo = e.video ? (
		<Sequence from={Math.round(ini * FPS)} layout="none">
			<OffthreadVideo
				src={staticFile(`fotos/${e.video}`)}
				startFrom={Math.round(Number(e.inicio ?? 0) * FPS)}
				muted
				style={{width: '100%', height: '100%', objectFit: 'cover'}}
			/>
		</Sequence>
	) : (
		<Img src={staticFile(`fotos/${e.foto}`)} style={{width: '100%', height: '100%', objectFit: recorte ? 'contain' : 'cover'}} />
	);
	return (
		<AbsoluteFill style={{overflow: 'hidden'}}>
			{/* nada sai da faixa do podcast (as faixas pretas de cima e de baixo continuam pretas) */}
			<div style={{position: 'absolute', left: 0, top: FAIXA_Y, width: W, height: FAIXA_FIM - FAIXA_Y, overflow: 'hidden'}}>
				<div
					style={{
						position: 'absolute',
						left: c.x,
						top: c.y - FAIXA_Y,
						width: c.w,
						height: c.h,
						opacity: opac,
						transform: `rotate(${giro}deg) scale(${escala * cresce * estica}, ${escala * cresce})`,
						transformOrigin: '50% 50%',
						filter: borrao > 0.3 ? `blur(${borrao}px)` : undefined,
						// PNG sem fundo: sombra leve para destacar do podcast (como o CapCut mostra o recorte)
						...(recorte ? {filter: `${borrao > 0.3 ? `blur(${borrao}px) ` : ''}drop-shadow(0 18px 30px rgba(0,0,0,0.45))`} : {}),
					}}
				>
					{conteudo}
				</div>
			</div>
		</AbsoluteFill>
	);
};
