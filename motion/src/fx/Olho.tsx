import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Bruto, clamp01, FPS, lin, mola, Som, ta} from '../tempo';
import {Cena} from './Comum';
import {Icone} from './Icones';

// "E eu ASSISTINDO tudo isso, TENTANDO ACOMPANHAR, MEIO BEBADO": um olho abre; coisas passam voando e a pupila tenta
// seguir; no "meio bebado" a pupila vira espiral e o olho balanca (o podcast tambem fica tonto, no Corte).
export const tempoOlho = (e: Bruto) => ({ini: ta(e.idx), tudo: ta(e.tudo), tentando: ta(e.tentando), bebado: ta(e.bebado), fim: ta(e.fim_idx)});

export const sonsOlho = (e: Bruto): Som[] => {
	const o = tempoOlho(e);
	return [
		{t: o.ini, nome: 'brilho', vol: 0.2},
		{t: o.tudo, nome: 'whoosh_curto', vol: 0.2},
		{t: o.tudo + 0.35, nome: 'whoosh_curto', vol: 0.18},
		{t: o.tentando, nome: 'whoosh_curto', vol: 0.18},
		{t: o.bebado, nome: 'tontura', vol: 0.35},
		{t: o.fim, nome: 'whoosh_curto', vol: 0.25},
	];
};

const CX = 540;
const CY = 450;
// coisas que passam: [icone, altura, quando entra (s depois do "tudo"), velocidade px/s]
const COISAS: [string, number, number, number][] = [
	['carro', 250, 0, 1700],
	['celular', 660, 0.25, 1500],
	['bateria', 280, 0.55, 1800],
	['raio', 640, 0.8, 1600],
	['chip', 260, 1.05, 1700],
	['carro', 650, 1.3, 1900],
];

export const Olho: React.FC<{e: Bruto}> = ({e}) => {
	const frame = useCurrentFrame();
	const t = frame / FPS;
	const o = tempoOlho(e);
	const abre = mola(t, o.ini, {damping: 15, stiffness: 160, mass: 0.6});
	const tonto = lin(t, o.bebado, o.bebado + 0.3);
	// a pupila segue a coisa que esta passando agora
	let alvoX = 0;
	let alvoY = 0;
	const posicoes = COISAS.map(([, y, q, v]) => {
		const x = 1180 - (t - o.tudo - q) * v;
		return {x, y, ativa: t >= o.tudo + q && x > -200 && x < 1280 && t < o.bebado};
	});
	const ativa = posicoes.filter((p) => p.ativa).sort((a, b) => Math.abs(a.x - CX) - Math.abs(b.x - CX))[0];
	if (ativa) {
		alvoX = Math.max(-75, Math.min(75, (ativa.x - CX) * 0.2));
		alvoY = Math.max(-30, Math.min(30, (ativa.y - CY) * 0.15));
	}
	const balanca = tonto * Math.sin(t * 2 * Math.PI * 0.8);
	const sombra = tonto * 22 * Math.sin(t * 2 * Math.PI * 1.1);
	const olho = (deslocX: number, opac: number, matiz: number) => (
		<svg
			width={600}
			height={340}
			viewBox="-300 -170 600 340"
			style={{
				position: 'absolute',
				left: CX - 300 + deslocX,
				top: CY - 170,
				overflow: 'visible',
				opacity: opac,
				transform: `rotate(${10 * balanca}deg) scale(${1 + 0.05 * tonto * Math.sin(t * 7)})`,
				filter: `hue-rotate(${matiz}deg) drop-shadow(0 0 22px rgba(255,120,40,0.6))`,
			}}
		>
			<defs>
				<radialGradient id={`gIris${matiz}`} cx="0.45" cy="0.4" r="0.6">
					<stop offset="0%" stopColor="#ffd25a" />
					<stop offset="55%" stopColor="#ff6a1f" />
					<stop offset="100%" stopColor="#5b2bd6" />
				</radialGradient>
				<clipPath id={`gOlho${matiz}`}>
					<path d={`M-270 0 Q0 ${-200 * abre} 270 0 Q0 ${200 * abre} -270 0 Z`} />
				</clipPath>
			</defs>
			<path d={`M-270 0 Q0 ${-200 * abre} 270 0 Q0 ${200 * abre} -270 0 Z`} fill="#f4f0ea" stroke="#fff" strokeWidth={8} />
			<g clipPath={`url(#gOlho${matiz})`}>
				<g transform={`translate(${alvoX * (1 - tonto)}, ${alvoY * (1 - tonto)})`}>
					<circle r={92} fill={`url(#gIris${matiz})`} />
					{tonto < 0.5 ? (
						<circle r={40} fill="#0d0816" />
					) : (
						<path
							d={Array.from({length: 60}, (_, k) => {
								const a = k * 0.42;
								const r = 3 + k * 1.15;
								return `${k ? 'L' : 'M'}${Math.cos(a) * r} ${Math.sin(a) * r}`;
							}).join(' ')}
							stroke="#0d0816"
							strokeWidth={9}
							fill="none"
							strokeLinecap="round"
							transform={`rotate(${t * 520})`}
						/>
					)}
					<circle cx={-26} cy={-30} r={14} fill="#fff" opacity={0.9} />
				</g>
			</g>
		</svg>
	);
	return (
		<Cena ini={o.ini} fim={o.fim}>
			<AbsoluteFill style={{opacity: clamp01(abre * 3)}}>
				{posicoes.map((p, k) =>
					p.ativa ? (
						<div
							key={k}
							style={{
								position: 'absolute',
								left: p.x - 80,
								top: p.y - 60,
								width: 160,
								height: 120,
								borderRadius: 24,
								background: 'rgba(255,255,255,0.08)',
								border: '2px solid rgba(255,255,255,0.25)',
								backdropFilter: 'blur(10px)',
								display: 'flex',
								alignItems: 'center',
								justifyContent: 'center',
								filter: 'blur(1.5px)',
							}}
						>
							<Icone nome={COISAS[k][0]} tam={86} traco={6} />
						</div>
					) : null,
				)}
				{tonto > 0 && olho(sombra, 0.45 * tonto, 60)}
				{olho(0, 1, 0)}
			</AbsoluteFill>
		</Cena>
	);
};
