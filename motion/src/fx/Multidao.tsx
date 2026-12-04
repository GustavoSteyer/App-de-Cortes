import React from 'react';
import {AbsoluteFill, random, useCurrentFrame} from 'remotion';
import {Bruto, clamp01, FPS, lin, mola, Som, suave, ta} from '../tempo';
import {Cena, Pilula} from './Comum';
import {Icone} from './Icones';

// "E ai TODO MUNDO VEIO naquela tonica": varios bonequinhos aparecem, cada um apontando para um lado; no "veio"
// todos viram para o MESMO lado e ficam da mesma cor.
export const sonsMultidao = (e: Bruto): Som[] => [
	{t: ta(e.idx), nome: 'cartao1', vol: 0.3},
	{t: ta(e.idx) + 0.07, nome: 'cartao2', vol: 0.3},
	{t: ta(e.idx) + 0.14, nome: 'cartao3', vol: 0.3},
	{t: ta(e.veio), nome: 'whoosh', vol: 0.3},
	{t: ta(e.fim_idx), nome: 'whoosh_curto', vol: 0.25},
];

const COLS = 5;
const LINHAS = 3;

export const Multidao: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const ini = ta(e.idx);
	const tVeio = ta(e.veio);
	return (
		<Cena ini={ini} fim={ta(e.fim_idx)}>
			<AbsoluteFill>
				<div style={{position: 'absolute', left: 0, width: 1080, top: 200, display: 'flex', justifyContent: 'center'}}>
					<Pilula texto={e.rotulo} t0={ini} tam={34} />
				</div>
				{Array.from({length: COLS * LINHAS}, (_, k) => {
					const c = k % COLS;
					const l = Math.floor(k / COLS);
					const x = 160 + c * 190;
					const y = 320 + l * 150;
					const dist = Math.hypot(c - (COLS - 1) / 2, l - 1);
					const sp = mola(t, ini + dist * 0.045, {damping: 12, stiffness: 220, mass: 0.5});
					const vira = suave(lin(t, tVeio + dist * 0.04, tVeio + dist * 0.04 + 0.3));
					const angIni = (random(`m${k}`) * 360 + 90) % 360;
					const ang = angIni + (360 - angIni) * vira; // todos acabam apontando para a direita (0 grau)
					const laranja = vira;
					return (
						<div
							key={k}
							style={{
								position: 'absolute',
								left: x - 70 + 22 * vira,
								top: y - 70,
								width: 140,
								height: 150,
								transform: `scale(${0.3 + 0.7 * sp})`,
								opacity: clamp01(sp * 3),
							}}
						>
							<Icone nome="pessoa" tam={112} cor={laranja > 0.5 ? '#ffb27a' : '#ffffff'} brilho={laranja > 0.5 ? 'rgba(255,120,40,0.9)' : 'rgba(255,255,255,0.3)'} />
							<svg width={70} height={34} viewBox="-30 -15 60 30" style={{position: 'absolute', left: 21, top: 112, transform: `rotate(${ang}deg)`, overflow: 'visible'}}>
								<path d="M-22 0 L18 0 M8 -10 L20 0 L8 10" stroke={laranja > 0.5 ? '#ff8a3d' : 'rgba(255,255,255,0.8)'} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
							</svg>
						</div>
					);
				})}
			</AbsoluteFill>
		</Cena>
	);
};
