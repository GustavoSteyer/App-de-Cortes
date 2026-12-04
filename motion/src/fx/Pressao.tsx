import React from 'react';
import {AbsoluteFill, random, useCurrentFrame} from 'remotion';
import {ARCHIVO} from '../fontes';
import {Bruto, clamp01, FPS, lin, mola, Som, suave, ta, tremida} from '../tempo';
import {Cena, Clarao} from './Comum';

// "colocamos aqui uma PRESSAO aonde eu OBRIGO todo mundo": medidor de pressao; o ponteiro sobe e bate no vermelho
// na palavra "pressao" (solta vapor), e da outro tranco no "obrigo".
export const tempoPressao = (e: Bruto) => ({ini: ta(e.idx), bate: ta(e.pressao), obrigo: ta(e.obrigo), fim: ta(e.fim_idx)});

export const sonsPressao = (e: Bruto): Som[] => {
	const p = tempoPressao(e);
	return [
		{t: p.ini, nome: 'cartao1', vol: 0.35},
		{t: p.bate - 0.85, nome: 'pressao', vol: 0.4},
		{t: p.bate, nome: 'impacto_leve', vol: 0.5},
		{t: p.bate + 0.05, nome: 'vapor', vol: 0.35},
		{t: p.obrigo, nome: 'baque', vol: 0.45},
		{t: p.obrigo + 0.05, nome: 'vapor', vol: 0.25},
		{t: p.fim, nome: 'whoosh_curto', vol: 0.25},
	];
};

const CX = 540;
const CY = 590;
const R = 300;

const ponto = (ang: number, r: number) => [CX + Math.cos((ang * Math.PI) / 180) * r, CY + Math.sin((ang * Math.PI) / 180) * r];
const arco = (a0: number, a1: number, r: number) => {
	const [x0, y0] = ponto(a0, r);
	const [x1, y1] = ponto(a1, r);
	return `M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}`;
};

const Vapor: React.FC<{t: number; t0: number; forca: number}> = ({t, t0, forca}) => {
	const p = (t - t0) / 0.9;
	if (p < 0 || p > 1) return null;
	return (
		<>
			{Array.from({length: 8}, (_, k) => {
				const lado = k % 2 ? 1 : -1;
				const x = CX + lado * (R - 40) + lado * 60 * p * (0.5 + random(`vx${k}`));
				const y = CY - 60 - 220 * p * (0.6 + 0.6 * random(`vy${k}`)) - 30 * k;
				const tam = (60 + 90 * p) * (0.7 + 0.6 * random(`vt${k}`)) * forca;
				return (
					<div
						key={k}
						style={{
							position: 'absolute',
							left: x - tam / 2,
							top: y - tam / 2,
							width: tam,
							height: tam,
							borderRadius: tam,
							background: 'rgba(255,255,255,0.75)',
							filter: 'blur(14px)',
							opacity: (1 - p) * 0.8,
						}}
					/>
				);
			})}
		</>
	);
};

export const Pressao: React.FC<{e: Bruto}> = ({e}) => {
	const frame = useCurrentFrame();
	const t = frame / FPS;
	const p = tempoPressao(e);
	const sp = mola(t, p.ini, {damping: 14, stiffness: 170, mass: 0.6});
	// valor do ponteiro: sobe ate ~55% e na "pressao" bate no maximo (com "estouro"), tremendo
	const sobe = 0.55 * suave(lin(t, p.ini + 0.1, p.bate - 0.02));
	const bateu = mola(t, p.bate, {damping: 7, stiffness: 300, mass: 0.6});
	let v = t < p.bate ? sobe : 0.55 + 0.45 * bateu;
	if (t >= p.bate) v += 0.012 * Math.sin(t * 2 * Math.PI * 17);
	if (t >= p.obrigo) v += 0.04 * Math.max(0, 1 - (t - p.obrigo) / 0.25);
	const ang = -180 + 180 * Math.min(1.03, v);
	const vermelho = t >= p.bate;
	const pulsa = vermelho ? 0.6 + 0.4 * Math.abs(Math.sin((t - p.bate) * Math.PI * 2.2)) : 0;
	const treme1 = tremida(t, p.bate, 16);
	const treme2 = tremida(t, p.obrigo, 20);
	const [nx, ny] = ponto(ang, R - 60);
	const ticks = Array.from({length: 31}, (_, k) => -180 + k * 6);
	return (
		<Cena ini={p.ini} fim={p.fim}>
			<AbsoluteFill
				style={{
					opacity: clamp01(sp * 3),
					transform: `translate(${treme1.x + treme2.x}px, ${treme1.y + treme2.y}px) translateY(${(1 - sp) * 70}px) scale(${0.8 + 0.2 * sp})`,
					transformOrigin: `${CX}px ${CY}px`,
				}}
			>
				<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
					<defs>
						<linearGradient id="gPressao" x1="0" y1="0" x2="1" y2="0">
							<stop offset="0%" stopColor="#3ddc97" />
							<stop offset="55%" stopColor="#ffd25a" />
							<stop offset="100%" stopColor="#ff3b30" />
						</linearGradient>
					</defs>
					<path d={`${arco(-180, 0, R + 30)} L${CX + R + 30} ${CY + 18} L${CX - R - 30} ${CY + 18} Z`} fill="rgba(12,8,22,0.7)" stroke="rgba(255,255,255,0.18)" strokeWidth={2} />
					<path d={arco(-180, 0, R)} fill="none" stroke="url(#gPressao)" strokeWidth={30} strokeLinecap="round" style={{filter: `drop-shadow(0 0 ${12 + 20 * pulsa}px rgba(255,${vermelho ? 50 : 140},40,0.9))`}} />
					{ticks.map((a, k) => {
						const [x0, y0] = ponto(a, R - 34);
						const [x1, y1] = ponto(a, R - (k % 5 === 0 ? 70 : 52));
						return <line key={k} x1={x0} y1={y0} x2={x1} y2={y1} stroke={`rgba(255,255,255,${k % 5 === 0 ? 0.7 : 0.35})`} strokeWidth={k % 5 === 0 ? 5 : 3} />;
					})}
					<line x1={CX} y1={CY} x2={nx} y2={ny} stroke="#ffffff" strokeWidth={12} strokeLinecap="round" style={{filter: 'drop-shadow(0 0 10px rgba(255,140,60,0.9))'}} />
					<circle cx={CX} cy={CY} r={30} fill="#2a2140" stroke="#ff8a3d" strokeWidth={6} />
				</svg>
				<div
					style={{
						position: 'absolute',
						left: 0,
						width: 1080,
						top: CY + 40,
						textAlign: 'center',
						fontFamily: ARCHIVO,
						fontSize: 72,
						letterSpacing: '0.04em',
						color: vermelho ? '#ff4a3d' : '#ffffff',
						textShadow: vermelho ? `0 0 ${20 + 30 * pulsa}px rgba(255,40,40,0.9)` : '0 0 20px rgba(255,140,60,0.5)',
						transform: `scale(${vermelho ? 1 + 0.12 * (1 - bateu) + 0.04 * pulsa : 1})`,
					}}
				>
					{e.rotulo}
				</div>
				<Vapor t={t} t0={p.bate} forca={1} />
				<Vapor t={t} t0={p.obrigo} forca={0.7} />
				<Clarao forca={0.35 * (1 - lin(t, p.bate, p.bate + 0.3)) * (vermelho ? 1 : 0)} cor="255,60,40" y={CY - 100} />
			</AbsoluteFill>
		</Cena>
	);
};
