import React from 'react';
import {AbsoluteFill, interpolate, random, staticFile, useCurrentFrame} from 'remotion';
import {ARCHIVO} from '../fontes';
import {clamp01, FPS, LAYOUT, lin, mola, suave} from '../tempo';

const prender = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

// Fundo da referencia: manchas de cor desfocadas que andam devagar + granulado + bordas escuras.
export const Fundo: React.FC<{opacidade?: number}> = ({opacidade = 1}) => {
	const frame = useCurrentFrame();
	const t = frame / FPS;
	const m = (cx: number, cy: number, ax: number, ay: number, vel: number, fase: number) =>
		`${cx + ax * Math.sin(t * vel + fase)}% ${cy + ay * Math.cos(t * vel * 0.8 + fase)}%`;
	const manchas = [
		`radial-gradient(circle at ${m(28, 22, 8, 6, 0.55, 0)}, rgba(255,72,24,0.95) 0%, rgba(255,72,24,0) 42%)`,
		`radial-gradient(circle at ${m(82, 30, 6, 8, 0.45, 2)}, rgba(40,60,255,0.9) 0%, rgba(40,60,255,0) 45%)`,
		`radial-gradient(circle at ${m(62, 68, 10, 6, 0.38, 4)}, rgba(140,40,230,0.75) 0%, rgba(140,40,230,0) 45%)`,
		`radial-gradient(circle at ${m(18, 84, 8, 5, 0.5, 1)}, rgba(255,30,70,0.8) 0%, rgba(255,30,70,0) 40%)`,
	].join(',');
	return (
		<AbsoluteFill style={{opacity: opacidade}}>
			<AbsoluteFill style={{backgroundColor: '#07050d', backgroundImage: manchas}} />
			<Grao />
			<AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 50%, rgba(0,0,0,0.7) 100%)'}} />
		</AbsoluteFill>
	);
};

export const Grao: React.FC<{forca?: number}> = ({forca = 0.1}) => {
	const frame = useCurrentFrame();
	return (
		<AbsoluteFill
			style={{
				backgroundImage: `url(${staticFile('grao.png')})`,
				backgroundSize: '256px 256px',
				backgroundPosition: `${Math.floor(random(`gx${frame}`) * 256)}px ${Math.floor(random(`gy${frame}`) * 256)}px`,
				opacity: forca,
				mixBlendMode: 'overlay',
			}}
		/>
	);
};

// Clarao de luz no momento da batida. No layout "faixa" os efeitos ficam menores (area segura do TikTok) e o clarao
// grande virava uma "coluna" de luz com borda: la ele e um brilho redondo em volta do efeito, que some antes das
// bordas da area. (16/10/2026: o clarao de tela inteira do "GOVERNO." saiu: nada de efeito em tela cheia.)
export const Clarao: React.FC<{forca: number; cor?: string; y?: number}> = ({forca, cor = '255,150,70', y = 960}) => {
	if (forca <= 0.001) return null;
	const compacto = LAYOUT === 'faixa';
	const brilho = compacto
		? `radial-gradient(circle at 50% ${y}px, rgba(255,255,255,${0.9 * forca}) 0px, rgba(${cor},${0.7 * forca}) 170px, rgba(${cor},${0.25 * forca}) 330px, rgba(${cor},0) 470px)`
		: `radial-gradient(circle at 50% ${y}px, rgba(255,255,255,${forca}) 0%, rgba(${cor},${0.85 * forca}) 600px, rgba(${cor},0) 1300px)`;
	return (
		<AbsoluteFill style={{pointerEvents: 'none'}}>
			<AbsoluteFill
				style={{
					background: brilho,
					mixBlendMode: 'screen',
				}}
			/>
			<div
				style={{
					position: 'absolute',
					left: compacto ? 90 : -200,
					right: compacto ? 90 : -200,
					top: y - 6,
					height: 12,
					background: `linear-gradient(90deg, rgba(${cor},0), rgba(255,255,255,${forca}), rgba(${cor},0))`,
					filter: 'blur(3px)',
					boxShadow: `0 0 60px 20px rgba(${cor},${0.6 * forca})`,
					mixBlendMode: 'screen',
				}}
			/>
		</AbsoluteFill>
	);
};

// Rastro de luz que risca a tela na horizontal (como o que passa no "Opus 5.5" e no "PLUGIN" da referencia)
export const Rastro: React.FC<{p: number; y: number}> = ({p, y}) => {
	if (p <= 0 || p >= 1) return null;
	const x = -1300 + p * 2600;
	return (
		<div
			style={{
				position: 'absolute',
				left: x,
				top: y - 5,
				width: 1300,
				height: 10,
				background: 'linear-gradient(90deg, rgba(255,120,40,0), rgba(255,160,80,0.9) 70%, #fff 92%, rgba(255,255,255,0))',
				filter: 'blur(1.5px)',
				boxShadow: '0 0 40px 8px rgba(255,120,40,0.55)',
				mixBlendMode: 'screen',
			}}
		/>
	);
};

// Palavra GIGANTE de impacto (o estilo do "GOVERNO."/"NENHUM."): extrusao 3D, brilho, separacao RGB na batida,
// face com degrade e um brilho que passa. Entra no tempo t0 com "soco" (de grande e desfocada para o lugar).
const PALETAS = {
	laranja: {
		lado: ['#ff7a33', '#e2521b', '#b83a12', '#8a2a0d', '#5a1a08'],
		brilho: ['rgba(255,110,40,0.85)', 'rgba(255,80,20,0.6)'],
		face: 'linear-gradient(180deg, #ffffff 0%, #fff4e8 45%, #ffb078 100%)',
	},
	vermelho: {
		lado: ['#ff3b30', '#d1261d', '#a3180f', '#7a0f08', '#4d0703'],
		brilho: ['rgba(255,50,40,0.9)', 'rgba(255,30,20,0.6)'],
		face: 'linear-gradient(180deg, #ffffff 0%, #fff6d6 45%, #ffd34d 100%)',
	},
};

export const PalavraGigante: React.FC<{
	texto: string;
	tam: number;
	t0: number;
	batidas?: number[];
	cor?: keyof typeof PALETAS;
	inclina?: boolean;
	origem?: string;
}> = ({texto, tam, t0, batidas = [], cor = 'laranja', inclina = true, origem = '50% 100%'}) => {
	const frame = useCurrentFrame();
	const t = frame / FPS;
	if (t < t0) return null;
	const f0 = (t - t0) * FPS;
	const k = tam / 158;
	const pal = PALETAS[cor];
	const sp = mola(t, t0);
	const escala = 1.75 - 0.75 * sp;
	const desfoque = interpolate(f0, [0, 7], [24 * k, 0], prender);
	const opac = interpolate(f0, [0, 2], [0, 1], prender);
	const espaco = 0.32 - 0.31 * sp;
	let pulso = 1;
	let separa = Math.max(0, 16 * k * (1 - f0 / 9));
	let brilhoX = -30 + 160 * lin(t, t0 + 0.05, t0 + 0.5);
	for (const b of batidas) {
		const pb = (t - b) / 0.25;
		if (pb >= 0 && pb <= 1) {
			pulso = 1 + 0.08 * (1 - suave(pb));
			separa = Math.max(separa, 10 * k * (1 - pb));
		}
		const pr = (t - b) / 0.45;
		if (pr >= 0 && pr <= 1) brilhoX = -30 + 160 * pr;
	}
	const base: React.CSSProperties = {fontFamily: ARCHIVO, fontSize: tam, lineHeight: 1, letterSpacing: `${espaco}em`, whiteSpace: 'nowrap'};
	const sombra = [1, 2, 3, 4].map((n) => `0 ${3 * n * k}px 0 ${pal.lado[n]}`).join(', ');
	const camada = (estilo: React.CSSProperties) => <div style={{...base, position: 'absolute', left: 0, top: 0, ...estilo}}>{texto}</div>;
	return (
		<div
			style={{
				position: 'relative',
				display: 'inline-block',
				opacity: opac,
				filter: `blur(${desfoque}px)`,
				transform: `${inclina ? 'perspective(1000px) rotateX(10deg) ' : ''}scale(${escala * pulso})`,
				transformOrigin: origem,
			}}
		>
			<div style={{...base, color: pal.lado[0], textShadow: `${sombra}, 0 ${18 * k}px ${26 * k}px rgba(0,0,0,0.6), 0 0 ${40 * k}px ${pal.brilho[0]}, 0 0 ${120 * k}px ${pal.brilho[1]}`}}>
				{texto}
			</div>
			{separa > 0.2 && camada({color: 'rgba(255,40,90,0.9)', transform: `translateX(${-separa}px)`, mixBlendMode: 'screen', opacity: clamp01(separa / 5)})}
			{separa > 0.2 && camada({color: 'rgba(40,200,255,0.9)', transform: `translateX(${separa}px)`, mixBlendMode: 'screen', opacity: clamp01(separa / 5)})}
			{camada({
				color: 'transparent',
				backgroundImage: `linear-gradient(105deg, rgba(255,255,255,0) ${brilhoX}%, rgba(255,255,255,0.95) ${brilhoX + 7}%, rgba(255,255,255,0) ${brilhoX + 14}%), ${pal.face}`,
				WebkitBackgroundClip: 'text',
				backgroundClip: 'text',
			})}
		</div>
	);
};

// Etiqueta (pilula escura com bolinha laranja) que se escreve sozinha
export const Pilula: React.FC<{texto: string; t0: number; tam?: number; cor?: string}> = ({texto, t0, tam = 30, cor = '#ff8a3d'}) => {
	const t = useCurrentFrame() / FPS;
	if (t < t0) return null;
	const sp = mola(t, t0, {damping: 14, stiffness: 200, mass: 0.5});
	const letras = Math.ceil(lin(t, t0 + 0.05, t0 + 0.05 + texto.length * 0.025) * texto.length);
	return (
		<div
			style={{
				display: 'inline-flex',
				alignItems: 'center',
				gap: 14,
				padding: `${tam * 0.38}px ${tam * 0.8}px`,
				borderRadius: 999,
				background: 'rgba(12,8,22,0.72)',
				border: '1.5px solid rgba(255,255,255,0.2)',
				boxShadow: '0 12px 30px rgba(0,0,0,0.45)',
				transform: `scale(${0.6 + 0.4 * sp})`,
				opacity: clamp01(sp * 2),
				fontFamily: ARCHIVO,
				fontSize: tam,
				letterSpacing: '0.04em',
				color: '#fff',
				whiteSpace: 'nowrap',
			}}
		>
			<span style={{width: tam * 0.36, height: tam * 0.36, borderRadius: 99, background: cor, boxShadow: `0 0 12px ${cor}`}} />
			<span>
				{texto.slice(0, letras)}
				<span style={{opacity: 0}}>{texto.slice(letras)}</span>
			</span>
		</div>
	);
};

// Estrelinhas explodindo para fora (na batida da palavra)
export const Estrelas: React.FC<{t0: number; x: number; y: number; n?: number; cor?: string; raio?: number}> = ({
	t0,
	x,
	y,
	n = 14,
	cor = '#ffd34d',
	raio = 420,
}) => {
	const t = useCurrentFrame() / FPS;
	const p = (t - t0) / 0.9;
	if (p < 0 || p > 1) return null;
	return (
		<>
			{Array.from({length: n}, (_, k) => {
				const ang = (k / n) * Math.PI * 2 + random(`ea${k}`) * 0.5;
				const dist = raio * (0.55 + 0.45 * random(`ed${k}`)) * (1 - Math.pow(1 - p, 3));
				const tam = 18 + 22 * random(`et${k}`);
				return (
					<svg
						key={k}
						width={tam}
						height={tam}
						viewBox="-10 -10 20 20"
						style={{
							position: 'absolute',
							left: x + Math.cos(ang) * dist - tam / 2,
							top: y + Math.sin(ang) * dist * 0.6 - tam / 2,
							opacity: 1 - p,
							transform: `rotate(${p * 280 + k * 40}deg)`,
							filter: `drop-shadow(0 0 6px ${cor})`,
						}}
					>
						<path d="M0 -10 L2.9 -3.1 L9.5 -3.1 L4.2 1.2 L6.2 8.1 L0 4 L-6.2 8.1 L-4.2 1.2 L-9.5 -3.1 L-2.9 -3.1 Z" fill={cor} />
					</svg>
				);
			})}
		</>
	);
};

// Uma "cena" na area de cima: aparece em ini e sai em fim (sobe, desfoca e some). fim = Infinity: fica ate o fim.
export const Cena: React.FC<{ini: number; fim: number; saida?: number; children: React.ReactNode}> = ({ini, fim, saida = 0.3, children}) => {
	const t = useCurrentFrame() / FPS;
	if (t < ini || t > fim + saida) return null;
	const e = lin(t, fim, fim + saida);
	return (
		<AbsoluteFill
			style={{
				transform: `translateY(${-90 * e * e}px) scale(${1 + 0.12 * e})`,
				filter: e > 0 ? `blur(${14 * e}px)` : undefined,
				opacity: 1 - Math.pow(e, 1.3),
			}}
		>
			{children}
		</AbsoluteFill>
	);
};

// estilo "vidro" dos cartoes (ativo = aceso em laranja)
export const vidro = (ativo = 0, raio = 30): React.CSSProperties => ({
	borderRadius: raio,
	background: `rgba(${ativo > 0 ? '255,110,40' : '255,255,255'},${0.07 + 0.05 * ativo})`,
	border: `2px solid rgba(${ativo > 0.5 ? '255,145,70' : '255,255,255'},${0.2 + 0.75 * ativo})`,
	boxShadow: `0 30px 60px rgba(0,0,0,0.45), 0 0 ${50 * ativo}px rgba(255,100,30,${0.55 * ativo})`,
	backdropFilter: 'blur(16px)',
	overflow: 'hidden',
});
