import React from 'react';
import {OffthreadVideo, random, staticFile, useCurrentFrame} from 'remotion';
import {MONO} from '../fontes';
import {CAMERA, FAIXA_FIM, FAIXA_H, FAIXA_Y, FPS, H, JANELA, JANELA_K, LAYOUT, MENOR, MENOR_X, W} from '../tempo';

export type Pose = {zoom: number; giro: number; dx: number};

const limita = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const DESCE_TELA_CHEIA = 240;
const MENOR_BASE = 1120; // y em que o "video menor" termina (a legenda comeca em ~1148)
// o video "nasce" do fundo colorido no alto da tela (sem borda reta)
const MASCARA_TOPO = `linear-gradient(180deg, rgba(0,0,0,0) ${DESCE_TELA_CHEIA}px, rgba(0,0,0,1) ${DESCE_TELA_CHEIA + 280}px)`;

// O podcast, com o rastreio do rosto do editar.py. Tres jeitos (LAYOUT em tempo.ts):
//  "quadro"     -> quadro menor com cantos redondos embaixo
//  "tela_cheia" -> o podcast ocupa a tela toda (teste 9): recorte 9:16 do video em volta do rosto
//  "faixa"      -> faixa em y=352, faixas pretas em cima e embaixo (teste 10), como os cortes do editar.py: o
//                  mesmo recorte do rastreio (rosto a 42% de 1216, cabeca inteira). Desde o teste 14 a faixa vai ate
//                  FAIXA_FIM (1600, e nao 1568): mostra um pouco mais do peito embaixo, o rosto fica no mesmo lugar.
// zoom: corte seco / volta do efeito de tela cheia. pose: camera "pulando" nas palavras fortes (regra de 15/10).
// tonto: "meio bebado" (balanca + visao dupla). vhs: linhas de fita enquanto a linha do tempo volta.
// fixo (so para a CAPA): mostra o quadro "quadro" do video quando a imagem e gerada no quadro "render"
// (o <Freeze> do Remotion nao congela o video aqui: a capa saia sempre no segundo 2).
export const Podcast: React.FC<{zoom: number; pose: Pose; tonto: number; vhs: number; fixo?: {quadro: number; render: number}}> = ({
	zoom,
	pose,
	tonto,
	vhs,
	fixo,
}) => {
	const frame = useCurrentFrame();
	const t = frame / FPS;
	const i = Math.min(CAMERA.length - 1, Math.max(0, fixo ? fixo.quadro : frame));
	const [x, y, cw, ch] = CAMERA[i];
	const cheia = LAYOUT === 'tela_cheia';
	const faixa = LAYOUT === 'faixa';
	const caixa = cheia ? {x: 0, y: 0, w: W, h: H} : faixa ? {x: 0, y: FAIXA_Y, w: W, h: FAIXA_FIM - FAIXA_Y} : JANELA;
	const giro = tonto * 3.5 * Math.sin(t * 2 * Math.PI * 0.8);
	const anda = tonto * 18 * Math.sin(t * 2 * Math.PI * 0.55);
	const tremeVhs = vhs > 0 ? (random(`vj${frame}`) - 0.5) * 14 * vhs : 0;

	// recorte do video (1920x1080) e onde fica o rosto na area (para o zoom/pulo girar em volta dele)
	let area = {w: W, h: faixa ? caixa.h : FAIXA_H, escala: faixa ? 1 : JANELA_K};
	let video = {left: -x * (W / cw), top: -y * (W / cw), s: W / cw};
	// faixa (teste 13): o zoom/pulo gira em volta do QUEIXO (58% da faixa, y~1057 na tela) e nao do meio do rosto:
	// assim o queixo nao desce ate a legenda (letras a partir de y~1148) quando a camera pula para perto (no meio do
	// rosto ia ate y~1267; na boca, ate ~1174). O rosto cresce para cima (a testa continua aparecendo).
	let rostoY = FAIXA_H * (faixa ? 0.58 : 0.42);
	if (cheia) {
		// Em tela cheia o rosto ficava de y~110 a ~1140 e os efeitos (y 170-740) tampavam os OLHOS. A camera do podcast
		// nao tem imagem acima da cabeca, entao o video DESCE 240 px (o alto da tela, que fica embaixo das abas do
		// TikTok, mostra o fundo colorido se misturando com o video) e afasta um pouco (1,12): olhos em y~875
		// (medido com o detector de rosto em 126 quadros: 95% abaixo de 815), queixo no maximo ~1306, legenda em 1450.
		const altura = Math.min(1080, ch * 1.12);
		const largura = (altura * W) / H; // 9:16
		const x0 = limita(x + cw / 2 - largura / 2, 0, 1920 - largura);
		const y0 = limita(y, 0, 1080 - altura);
		const s = H / altura;
		area = {w: W, h: H, escala: 1};
		video = {left: -x0 * s, top: -y0 * s + DESCE_TELA_CHEIA, s};
		rostoY = (y + 0.42 * ch - y0) * s + DESCE_TELA_CHEIA;
	}
	// 29/10/2026: na camera FECHADA o queixo caia em cima da legenda; nessas cenas o
	// podcast aparece inteiro (menos as laterais com marca/QR), largura toda, e termina em MENOR_BASE, acima da legenda.
	if (faixa && MENOR.some(([a, b]) => i >= a && i < b)) {
		const s = W / (MENOR_X[1] - MENOR_X[0]);
		video = {left: -MENOR_X[0] * s, top: MENOR_BASE - FAIXA_Y - 1080 * s, s};
		rostoY = MENOR_BASE - FAIXA_Y - 540 * s;
	}
	// em tela cheia, quando gira (tontura / fita) aproxima um pouco para nao aparecer canto vazio
	const cobre = cheia ? 1 + 0.08 * tonto + 0.03 * vhs : 1;

	const conteudo = (mudo: boolean) => (
		<div style={{position: 'absolute', left: 0, top: 0, width: area.w, height: area.h, transform: `scale(${area.escala})`, transformOrigin: '0 0'}}>
			<div
				style={{
					position: 'absolute',
					inset: 0,
					transform: `translateX(${pose.dx * W}px) rotate(${pose.giro}deg) scale(${zoom * pose.zoom * cobre})`,
					transformOrigin: `50% ${rostoY}px`,
				}}
			>
				<OffthreadVideo
					src={staticFile('base.mp4')}
					muted={mudo}
					trimBefore={fixo ? Math.max(0, fixo.quadro - fixo.render) : undefined}
					style={{position: 'absolute', left: video.left, top: video.top, width: 1920 * video.s, height: 1080 * video.s, maxWidth: 'none'}}
				/>
			</div>
		</div>
	);

	const quadro = (
		<div
			style={{
				position: 'absolute',
				left: faixa ? 0 : caixa.x,
				top: faixa ? 0 : caixa.y,
				width: caixa.w,
				height: caixa.h,
				borderRadius: cheia || faixa ? 0 : 44,
				overflow: 'hidden',
				background: '#000',
				WebkitMaskImage: cheia ? MASCARA_TOPO : undefined,
				maskImage: cheia ? MASCARA_TOPO : undefined,
				// tela cheia / faixa: quando balanca, aproxima um pouco para os cantos nunca mostrarem o fundo
				// (faixa: 1,11 cobre o giro de 3,5 graus + 18 px para o lado dentro do recorte da faixa)
				transform: `translateX(${anda + tremeVhs}px) rotate(${giro}deg) scale(${cheia ? 1 + 0.15 * tonto + 0.015 * vhs : faixa ? 1 + 0.11 * tonto + 0.015 * vhs : 1})`,
				boxShadow: cheia || faixa ? 'none' : '0 40px 90px rgba(0,0,0,0.7), 0 0 0 3px rgba(255,255,255,0.16)',
				filter: tonto > 0.01 ? `blur(${1.8 * tonto * (0.5 + 0.5 * Math.sin(t * 9))}px)` : undefined,
			}}
		>
			{conteudo(false)}
			{tonto > 0.01 && (
				<div style={{position: 'absolute', inset: 0, opacity: 0.42 * tonto, transform: `translateX(${28 * Math.sin(t * 2.3) * tonto}px)`, mixBlendMode: 'screen', filter: 'hue-rotate(50deg)'}}>
					{conteudo(true)}
				</div>
			)}
			{vhs > 0.01 && (
				<>
					<div style={{position: 'absolute', inset: 0, opacity: 0.5 * vhs, backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.45) 0px, rgba(0,0,0,0.45) 2px, rgba(0,0,0,0) 2px, rgba(0,0,0,0) 5px)'}} />
					<div
						style={{
							position: 'absolute',
							left: 0,
							right: 0,
							top: ((t * 1100) % (caixa.h + 160)) - 80,
							height: 70,
							opacity: 0.55 * vhs,
							backgroundImage: `url(${staticFile('grao.png')})`,
							backgroundSize: '128px 128px',
							backgroundPosition: `${Math.floor(random(`vb${frame}`) * 128)}px 0px`,
							mixBlendMode: 'screen',
							filter: 'contrast(3) brightness(1.4)',
						}}
					/>
					<div
						style={{
							position: 'absolute',
							// dentro da area segura do TikTok (o celular corta ~48 px de cada lado)
							left: cheia ? 70 : faixa ? 80 : 30,
							top: cheia ? 790 : faixa ? 40 : 26,
							fontFamily: MONO,
							fontWeight: 800,
							fontSize: 30,
							color: '#fff',
							opacity: vhs * (Math.floor(t * 6) % 2 ? 1 : 0.5),
							textShadow: '2px 0 0 rgba(255,0,80,0.8), -2px 0 0 rgba(0,200,255,0.8)',
						}}
					>
						◀◀ REW
					</div>
				</>
			)}
		</div>
	);
	// faixa: as faixas pretas de cima e de baixo ficam SEMPRE pretas: o podcast balancando (tontura) ou tremendo (fita) fica recortado dentro da faixa
	return faixa ? (
		<div style={{position: 'absolute', left: caixa.x, top: caixa.y, width: caixa.w, height: caixa.h, overflow: 'hidden', background: '#000'}}>{quadro}</div>
	) : (
		quadro
	);
};
