import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ARCHIVO} from '../fontes';
import {Bruto, clamp01, FPS, lin, mola, Som, suave, ta, tfim} from '../tempo';
import {Cena, Clarao, Estrelas} from './Comum';
import {Icone} from './Icones';

// "nao to dizendo que isso e RUIM, pelo contrario, isso e BOM": uma chave (interruptor) que sai do RUIM (vermelho,
// com X) e vira para o BOM (laranja, com check) no "bom". 17/10/2026: "ruim_txt"/"bom_txt" trocam as palavras.
export const sonsChave = (e: Bruto): Som[] => [
	{t: ta(e.idx), nome: 'cartao1', vol: 0.45},
	{t: ta(e.vira), nome: 'clique', vol: 0.7}, // o clique dele (CapCut): pediu de volta (16/10/2026)
	{t: ta(e.bom), nome: 'ding', vol: 0.45}, // som de "concluido": pediu de volta (16/10/2026)
	{t: tfim(e.fim_idx), nome: 'whoosh_curto', vol: 0.25},
];

const TX = 190;
const TW = 700;
const TY = 470;
const TH = 190;

export const Chave: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const ini = ta(e.idx);
	const tVira = ta(e.vira);
	const tBom = ta(e.bom);
	const sp = mola(t, ini, {damping: 13, stiffness: 170, mass: 0.6});
	const anda = suave(lin(t, tVira, tBom)); // a bolinha anda do RUIM para o BOM
	const pousa = mola(t, tBom, {damping: 9, stiffness: 260, mass: 0.5});
	const bom = t >= tBom;
	const kx = TX + TH / 2 + (TW - TH) * anda;
	const raio = TH / 2 - 14;
	const verm = 1 - anda;
	return (
		<Cena ini={ini} fim={tfim(e.fim_idx)}>
			<AbsoluteFill style={{opacity: clamp01(sp * 3), transform: `translateY(${(1 - sp) * 60}px) scale(${0.8 + 0.2 * sp})`}}>
				<div style={{position: 'absolute', left: TX - 30, top: 300, fontFamily: ARCHIVO, fontSize: Math.min(70, 400 / ((e.ruim_txt ?? 'RUIM').length * 0.78)), color: `rgba(255,${90 + 120 * anda},${90 + 120 * anda},${0.35 + 0.65 * verm})`, textShadow: verm > 0.5 ? '0 0 30px rgba(255,40,40,0.7)' : 'none'}}>
					{e.ruim_txt ?? 'RUIM'}
				</div>
				<div
					style={{
						position: 'absolute',
						right: 1080 - (TX + TW) - 30,
						top: 300,
						fontFamily: ARCHIVO,
						fontSize: Math.min(70, 400 / ((e.bom_txt ?? 'BOM').length * 0.78)) * (bom ? 1 + 0.15 * (1 - pousa) + 0.05 : 1),
						color: bom ? '#ffb27a' : 'rgba(255,255,255,0.35)',
						textShadow: bom ? '0 0 34px rgba(255,120,40,0.9)' : 'none',
					}}
				>
					{e.bom_txt ?? 'BOM'}
				</div>
				{/* trilho */}
				<div
					style={{
						position: 'absolute',
						left: TX,
						top: TY,
						width: TW,
						height: TH,
						borderRadius: TH / 2,
						background: `linear-gradient(90deg, rgba(255,50,50,${0.25 * verm}), rgba(255,120,40,${0.3 * anda}))`,
						border: '2px solid rgba(255,255,255,0.22)',
						boxShadow: `inset 0 6px 20px rgba(0,0,0,0.5), 0 0 ${40 * anda}px rgba(255,110,40,${0.5 * anda})`,
						backdropFilter: 'blur(16px)',
					}}
				/>
				{/* bolinha */}
				<div
					style={{
						position: 'absolute',
						left: kx - raio,
						top: TY + TH / 2 - raio,
						width: raio * 2,
						height: raio * 2,
						borderRadius: raio,
						background: bom ? 'linear-gradient(160deg, #ffc27a, #ff6a1f)' : `linear-gradient(160deg, rgba(255,${90 + 100 * anda},90,1), rgba(${230 - 20 * anda},${40 + 60 * anda},40,1))`,
						boxShadow: `0 12px 30px rgba(0,0,0,0.5), 0 0 40px ${bom ? 'rgba(255,120,40,0.9)' : 'rgba(255,40,40,0.6)'}`,
						transform: `scale(${bom ? 1.15 - 0.15 * pousa : 1}) rotate(${anda * 360}deg)`,
						display: 'flex',
						alignItems: 'center',
						justifyContent: 'center',
					}}
				>
					<div style={{transform: `rotate(${-anda * 360}deg)`}}>
						<Icone nome={bom ? 'check' : 'xis'} tam={raio * 1.2} traco={11} brilho="rgba(255,255,255,0.6)" />
					</div>
				</div>
				{bom && <Estrelas t0={tBom} x={kx} y={TY + TH / 2} n={12} cor="#ffb02e" raio={300} />}
				<Clarao forca={0.4 * (1 - lin(t, tBom, tBom + 0.3)) * (bom ? 1 : 0)} y={TY + TH / 2} />
			</AbsoluteFill>
		</Cena>
	);
};
