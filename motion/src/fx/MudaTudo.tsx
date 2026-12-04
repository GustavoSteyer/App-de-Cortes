import React from 'react';
import {AbsoluteFill, random, useCurrentFrame} from 'remotion';
import {Bruto, clamp01, FPS, lin, mola, Som, ta, tb} from '../tempo';
import {Cena, Clarao, PalavraGigante} from './Comum';
import {CarroEletrico} from './Icones';

// "Isso muda TUDO ... o jeito de voce fazer carro": setas girando + "MUDA TUDO" gigante; embaixo um braco robo
// "solda" um carro que vai se desenhando, com faiscas, e o carro acende no "carro".
export const sonsMudaTudo = (e: Bruto): Som[] => [
	{t: ta(e.muda), nome: 'whoosh_curto', vol: 0.3},
	{t: ta(e.tudo), nome: 'impacto_leve', vol: 0.5},
	{t: ta(e.jeito), nome: 'mecanico', vol: 0.4},
	{t: tb(e.carro), nome: 'brilho', vol: 0.3},
	{t: ta(e.fim_idx), nome: 'whoosh_curto', vol: 0.25},
];

const Setas: React.FC<{t: number; t0: number}> = ({t, t0}) => {
	const sp = mola(t, t0, {damping: 12, stiffness: 160, mass: 0.6});
	const giro = (t - t0) * 260;
	const arco = (a0: number, a1: number) => {
		const r = 160;
		const p = (a: number) => [Math.cos((a * Math.PI) / 180) * r, Math.sin((a * Math.PI) / 180) * r];
		const [x0, y0] = p(a0);
		const [x1, y1] = p(a1);
		const [hx, hy] = p(a1);
		const ang = a1 + 90;
		const cabeca = (d: number, s: number) => [hx + Math.cos(((ang + s) * Math.PI) / 180) * d, hy + Math.sin(((ang + s) * Math.PI) / 180) * d];
		const [ax, ay] = cabeca(34, 150);
		const [bx, by] = cabeca(34, -150 + 180);
		return (
			<g>
				<path d={`M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}`} />
				<path d={`M${ax} ${ay} L${hx} ${hy} L${bx} ${by}`} />
			</g>
		);
	};
	return (
		<svg
			width={420}
			height={420}
			viewBox="-210 -210 420 420"
			style={{
				position: 'absolute',
				left: 540 - 210,
				top: 330 - 210,
				transform: `rotate(${giro}deg) scale(${0.4 + 0.6 * sp})`,
				opacity: clamp01(sp * 3) * 0.9,
				overflow: 'visible',
				filter: 'drop-shadow(0 0 14px rgba(255,120,40,0.9))',
			}}
		>
			<g fill="none" stroke="#ff9a4d" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round">
				{arco(200, 330)}
				{arco(20, 150)}
			</g>
		</svg>
	);
};

// braco robo de 2 partes (cinematica inversa simples: a ponta vai ate o alvo)
const Robo: React.FC<{alvoX: number; alvoY: number; opac: number}> = ({alvoX, alvoY, opac}) => {
	const bx = 170;
	const by = 705;
	const l1 = 230;
	const l2 = 210;
	const dx = alvoX - bx;
	const dy = alvoY - by;
	const d = Math.max(Math.abs(l1 - l2) + 1, Math.min(l1 + l2 - 1, Math.hypot(dx, dy)));
	const a = Math.atan2(dy, dx);
	const q2 = -Math.acos((d * d - l1 * l1 - l2 * l2) / (2 * l1 * l2));
	const q1 = a - Math.atan2(l2 * Math.sin(q2), l1 + l2 * Math.cos(q2));
	const ex = bx + l1 * Math.cos(q1);
	const ey = by + l1 * Math.sin(q1);
	const px = ex + l2 * Math.cos(q1 + q2);
	const py = ey + l2 * Math.sin(q1 + q2);
	return (
		<svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, opacity: opac, overflow: 'visible', filter: 'drop-shadow(0 10px 18px rgba(0,0,0,0.5))'}}>
			<path d={`M${bx - 60} ${by} L${bx - 40} ${by - 40} L${bx + 40} ${by - 40} L${bx + 60} ${by} Z`} fill="#2a2140" stroke="#ff9a4d" strokeWidth={4} />
			<line x1={bx} y1={by - 30} x2={ex} y2={ey} stroke="#e9e4f2" strokeWidth={30} strokeLinecap="round" />
			<line x1={bx} y1={by - 30} x2={ex} y2={ey} stroke="#ff8a3d" strokeWidth={8} strokeLinecap="round" opacity={0.8} />
			<line x1={ex} y1={ey} x2={px} y2={py} stroke="#e9e4f2" strokeWidth={22} strokeLinecap="round" />
			<circle cx={bx} cy={by - 30} r={22} fill="#2a2140" stroke="#ff9a4d" strokeWidth={5} />
			<circle cx={ex} cy={ey} r={18} fill="#2a2140" stroke="#ff9a4d" strokeWidth={5} />
			<circle cx={px} cy={py} r={10} fill="#fff" style={{filter: 'drop-shadow(0 0 10px #ffd25a)'}} />
		</svg>
	);
};

export const MudaTudo: React.FC<{e: Bruto}> = ({e}) => {
	const frame = useCurrentFrame();
	const t = frame / FPS;
	const ini = ta(e.muda);
	const fim = ta(e.fim_idx);
	const tJeito = ta(e.jeito);
	const tCarroFim = tb(e.carro);
	const desenho = lin(t, tJeito, tCarroFim);
	const acende = lin(t, tCarroFim - 0.05, tCarroFim + 0.25);
	const roboOpac = clamp01(lin(t, tJeito - 0.1, tJeito + 0.15)) * (1 - lin(t, tCarroFim + 0.1, tCarroFim + 0.3));
	// a ponta do robo passa por cima do carro (da traseira para a frente) enquanto ele e desenhado
	const alvoX = 500 + 320 * desenho;
	const alvoY = 515 + 30 * Math.sin(desenho * Math.PI * 3);
	const soldando = t > tJeito + 0.15 && t < tCarroFim;
	return (
		<Cena ini={ini} fim={fim}>
			<AbsoluteFill>
				<Setas t={t} t0={ini} />
				<div style={{position: 'absolute', left: 0, width: 1080, top: 330 - 62, display: 'flex', justifyContent: 'center'}}>
					<PalavraGigante texto={e.texto} tam={112} t0={ta(e.tudo)} />
				</div>
				{t >= tJeito - 0.1 && (
					<div style={{position: 'absolute', left: 640 - 230, top: 700 - 196, opacity: clamp01(lin(t, tJeito - 0.1, tJeito + 0.1))}}>
						<CarroEletrico larg={460} desenho={desenho} carga={acende} raio={false} />
					</div>
				)}
				{roboOpac > 0 && <Robo alvoX={alvoX} alvoY={alvoY} opac={roboOpac} />}
				{soldando &&
					Array.from({length: 10}, (_, k) => {
						const vida = (frame + k * 3) % 9;
						const ang = random(`fa${k}-${Math.floor((frame + k * 3) / 9)}`) * Math.PI;
						const dist = vida * 9;
						return (
							<div
								key={k}
								style={{
									position: 'absolute',
									left: alvoX + Math.cos(ang) * dist,
									top: alvoY + Math.sin(ang) * dist * 0.8 + vida * 2,
									width: 6,
									height: 6,
									borderRadius: 3,
									background: '#fff3b0',
									boxShadow: '0 0 10px 3px #ffb02e',
									opacity: 1 - vida / 9,
								}}
							/>
						);
					})}
				<Clarao forca={0.45 * (1 - lin(t, tCarroFim, tCarroFim + 0.3)) * (t >= tCarroFim ? 1 : 0)} y={600} />
			</AbsoluteFill>
		</Cena>
	);
};
