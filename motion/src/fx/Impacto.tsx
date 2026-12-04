import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame} from 'remotion';
import {ARCHIVO, MONO} from '../fontes';
import {Bruto, clamp01, FPS, Som, suave, ta, tremida, W} from '../tempo';
import {Clarao, Estrelas, Rastro} from './Comum';

// 19/10/2026: palavra comprida (ex. VENDERAM UM SONHO) diminui sozinha para caber
const tamAuto = (b: Bruto) => b.tam ?? Math.min(136, 940 / (String(b.texto).replace(/[.]+$/, '').length * 0.78));
type TImpacto = {ini: number; batidas: number[]; fim: number; texto: string; sub: string};
// 17/10/2026: NUNCA ponto final na palavra gigante
export const tempoImpacto = (e: Bruto): TImpacto => ({ini: ta(e.idx), batidas: e.batidas.map(ta), fim: ta(e.fim_idx), texto: String(e.texto).replace(/[.]+$/, ''), sub: e.sub ?? ''});

export const sonsImpacto = (e: Bruto): Som[] => {
	const fx = tempoImpacto(e);
	return [
		{t: fx.ini - 0.55, nome: 'riser', vol: 0.3},
		{t: fx.ini, nome: 'impacto', vol: 0.7},
		...fx.batidas.map((b) => ({t: b, nome: 'impacto_leve', vol: 0.5})),
		{t: fx.fim - 0.25, nome: 'whoosh', vol: 0.4},
	];
};

// EFEITO 1 — palavra gigante de impacto sobre o chao quadriculado em 3D (o "NENHUM." da referencia).
// Entra com clarao na palavra falada; cada "batida" (a palavra repetida) da outro soco de luz; sai com zoom e desfoque.
// 16/10/2026: "quando aparece o motion do governo em tela cheia, nunca mais faca isso; coloque ele no
// mesmo lugar dos outros". Antes cobria a tela toda (fundo colorido + chao ate o fim da tela); agora fica na area
// dos efeitos (x 40-1040, y 120-760, como os outros), por cima do podcast: palavra 3D, chao pequeno, clarao redondo.
const PALAVRA_Y = 420;
const HORIZONTE = 540;
const CHAO_ALT = 240;
// a saida comeca um pouco antes do "fim" (a palavra seguinte) e "voa" para a camera
export const SAIDA_ANTES = 0.12;
export const SAIDA_DUR = 0.27;

// o chao some para os lados e para baixo (um "palco" pequeno embaixo da palavra, sem borda reta)
const MASCARA_CHAO = 'radial-gradient(ellipse 470px 100% at 50% 0%, #000 45%, rgba(0,0,0,0) 100%)';
const Chao: React.FC<{t: number}> = ({t}) => (
	<div
		style={{
			position: 'absolute',
			left: 0,
			top: HORIZONTE,
			width: W,
			height: CHAO_ALT,
			overflow: 'hidden',
			perspective: 1200,
			perspectiveOrigin: '50% 0%',
			WebkitMaskImage: MASCARA_CHAO,
			maskImage: MASCARA_CHAO,
		}}
	>
		<div
			style={{
				position: 'absolute',
				left: -1500,
				top: 0,
				width: 4080,
				height: 1100,
				transformOrigin: '50% 0%',
				transform: 'rotateX(78deg)',
				backgroundImage:
					'linear-gradient(to right, rgba(255,120,55,0.85) 3px, transparent 3px), linear-gradient(to bottom, rgba(255,120,55,0.85) 3px, transparent 3px)',
				backgroundSize: '140px 140px',
				backgroundPosition: `30px ${(t * 300) % 140}px`,
				WebkitMaskImage: 'linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 18%)',
				maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 18%)',
				filter: 'drop-shadow(0 0 6px rgba(255,90,30,0.9))',
			}}
		/>
	</div>
);

export const Impacto: React.FC<{e: Bruto}> = ({e: bruto}) => {
	const fx = tempoImpacto(bruto);
	const frame = useCurrentFrame();
	const t = frame / FPS;
	if (t < fx.ini - 0.001 || t > fx.fim - SAIDA_ANTES + SAIDA_DUR) return null;
	const loc = t - fx.ini;
	const larguraTraco = Math.min(880, fx.texto.length * (tamAuto(bruto)) * 0.66);
	const dur = fx.fim - SAIDA_ANTES + SAIDA_DUR - fx.ini;
	const f0 = frame - Math.round(fx.ini * FPS);

	// entrada
	const sp = spring({frame: f0, fps: FPS, config: {damping: 13, stiffness: 170, mass: 0.7}});
	const escala = 1.75 - 0.75 * sp;
	const desfoque = interpolate(f0, [0, 7], [24, 0], {extrapolateRight: 'clamp'});
	const opac = interpolate(f0, [0, 2], [0, 1], {extrapolateRight: 'clamp'});
	const espaco = 0.32 - 0.31 * sp;

	// batidas (a palavra repetida): soco, brilho passando, luz
	let pulso = 1;
	let separa = Math.max(0, 16 * (1 - f0 / 9));
	let clarao = interpolate(loc, [0, 0.33], [1, 0], {extrapolateRight: 'clamp'});
	let brilhoX = -30;
	let rastro = loc / 0.45;
	const treme = tremida(t, fx.ini, 26);
	for (const b of fx.batidas) {
		const pb = (t - b) / 0.25;
		if (pb >= 0 && pb <= 1) {
			pulso = 1 + 0.08 * (1 - suave(pb));
			separa = Math.max(separa, 10 * (1 - pb));
			clarao = Math.max(clarao, 0.5 * (1 - pb));
		}
		const pr = (t - b) / 0.45;
		if (pr >= 0 && pr <= 1) {
			rastro = pr;
			brilhoX = -30 + 160 * pr;
		}
		const tb_ = tremida(t, b, 14);
		treme.x += tb_.x;
		treme.y += tb_.y;
	}

	// saida: "voa" para a camera (aproxima muito, desfoca e some); o podcast aparece por baixo
	const e = clamp01((t - (fx.fim - SAIDA_ANTES)) / SAIDA_DUR);
	const empurra = 1 + 0.07 * clamp01(loc / dur);

	// texto pequeno digitado em cima da palavra
	const letras = Math.floor(clamp01((loc - 0.2) / 0.45) * fx.sub.length);
	const linha = suave((loc - 0.15) / 0.35);

	const texto: React.CSSProperties = {
		fontFamily: ARCHIVO,
		// 16/10/2026: era 158 (a palavra ia de x~55 a ~1025 e o celular corta ~48 px de cada lado); 136 = x~120-960.
		// "tam" no efeitos.json para palavra comprida (ex.: AMORTIZACAO), senao passa da area segura
		fontSize: tamAuto(bruto),
		lineHeight: 1,
		letterSpacing: `${espaco}em`,
		whiteSpace: 'nowrap',
	};
	const face: React.CSSProperties = {
		...texto,
		color: 'transparent',
		backgroundImage: `linear-gradient(105deg, rgba(255,255,255,0) ${brilhoX}%, rgba(255,255,255,0.95) ${brilhoX + 7}%, rgba(255,255,255,0) ${brilhoX + 14}%), linear-gradient(180deg, #ffffff 0%, #fff4e8 45%, #ffb078 100%)`,
		WebkitBackgroundClip: 'text',
		backgroundClip: 'text',
	};
	const caixa: React.CSSProperties = {position: 'absolute', left: 0, width: W, display: 'flex', justifyContent: 'center'};

	return (
		<AbsoluteFill
			style={{
				transform: `translate(${treme.x}px, ${treme.y}px) scale(${empurra * (1 + 2.2 * e * e)})`,
				transformOrigin: `50% ${PALAVRA_Y}px`,
				filter: `blur(${22 * e}px)`,
				opacity: 1 - Math.pow(e, 1.3),
			}}
		>
			{/* sem fundo de tela cheia: so um escuro redondo atras da palavra (legivel por cima do podcast) e o brilho do chao */}
			<AbsoluteFill
				style={{
					background: `radial-gradient(ellipse 560px 300px at 50% ${PALAVRA_Y + 50}px, rgba(7,5,13,0.72) 0%, rgba(7,5,13,0.5) 50%, rgba(7,5,13,0) 100%)`,
					opacity: opac,
				}}
			/>
			{/* 17/10/2026: SEM chão quadriculado, sem linha de horizonte e sem reflexo */}

			{/* texto pequeno + linha (em cima da palavra) */}
			{/* 16/10/2026: 30 -> 40 (pequena demais depois que o efeito diminuiu para a area dos outros) */}
			<div style={{...caixa, top: PALAVRA_Y - 170, alignItems: 'center', gap: 18}}>
				<div style={{width: 70 * linha, height: 4, background: '#ff8a3d', boxShadow: '0 0 12px #ff6a1f'}} />
				<div style={{fontFamily: MONO, fontWeight: 800, fontSize: 40, letterSpacing: '0.2em', color: '#ffb27a', textShadow: '0 2px 10px rgba(0,0,0,0.8)', minWidth: 10}}>
					{fx.sub.slice(0, letras)}
					{letras < fx.sub.length && loc > 0.2 ? <span style={{opacity: frame % 10 < 5 ? 1 : 0}}>▌</span> : null}
				</div>
				<div style={{width: 70 * linha, height: 4, background: '#ff8a3d', boxShadow: '0 0 12px #ff6a1f'}} />
			</div>

			{/* a palavra: extrusao + brilho, separacao de cor (RGB), face com degrade e reflexo no chao */}
			<div
				style={{
					...caixa,
					top: PALAVRA_Y - 80,
					height: 160,
					alignItems: 'center',
					opacity: opac,
					filter: `blur(${desfoque}px)`,
					transform: `perspective(1000px) rotateX(10deg) scale(${escala * pulso})`,
					transformOrigin: '50% 100%',
				}}
			>
				<div style={{position: 'relative'}}>
					<div
						style={{
							...texto,
							color: '#ff7a33',
							textShadow:
								'0 3px 0 #e2521b, 0 6px 0 #b83a12, 0 9px 0 #8a2a0d, 0 12px 0 #5a1a08, 0 18px 26px rgba(0,0,0,0.6), 0 0 40px rgba(255,110,40,0.85), 0 0 120px rgba(255,80,20,0.6)',
						}}
					>
						{fx.texto}
					</div>
					<div style={{...texto, position: 'absolute', left: 0, top: 0, color: 'rgba(255,40,90,0.9)', transform: `translateX(${-separa}px)`, mixBlendMode: 'screen', opacity: clamp01(separa / 5)}}>
						{fx.texto}
					</div>
					<div style={{...texto, position: 'absolute', left: 0, top: 0, color: 'rgba(40,200,255,0.9)', transform: `translateX(${separa}px)`, mixBlendMode: 'screen', opacity: clamp01(separa / 5)}}>
						{fx.texto}
					</div>
					<div style={{...face, position: 'absolute', left: 0, top: 0}}>{fx.texto}</div>
				</div>
			</div>
			{/* efeito opcional SOBRE a palavra (corte 1, "ESTUDAR"): "destaque": "sublinhado" = traço que se desenha embaixo + estrelinhas */}
			{bruto.destaque === 'sublinhado' && (
				<>
					<svg width={W} height={140} style={{position: 'absolute', left: 0, top: PALAVRA_Y + 40, overflow: 'visible', opacity: opac}}>
						<path
							d={`M ${540 - larguraTraco / 2} 50 C ${540 - larguraTraco / 4} 20, ${540 + larguraTraco / 4} 80, ${540 + larguraTraco / 2} 36`}
							fill="none"
							stroke="#ffb27a"
							strokeWidth={14}
							strokeLinecap="round"
							pathLength={1}
							strokeDasharray={1}
							strokeDashoffset={1 - suave(clamp01((loc - 0.35) / 0.4))}
							style={{filter: 'drop-shadow(0 0 14px rgba(255,110,40,0.9))'}}
						/>
					</svg>
					<Estrelas t0={fx.ini + 0.3} x={540} y={PALAVRA_Y} n={16} raio={360} />
				</>
			)}

			<Rastro p={rastro} y={PALAVRA_Y + 10} />
			<Clarao forca={clarao} y={PALAVRA_Y} />
		</AbsoluteFill>
	);
};
