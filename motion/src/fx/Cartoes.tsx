import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame} from 'remotion';
import {ARCHIVO, MONO} from '../fontes';
import {Bruto, clamp01, FPS, Som, ta} from '../tempo';
import {Clarao} from './Comum';
import {Icone} from './Icones';

// EFEITO 2 — um cartao para cada palavra (como "Tipografia, grid, ritmo..." da referencia), em cima do podcast
// (que fica no quadro de cantos redondos). Cada cartao entra NA palavra falada; na palavra final os 3 viram 1 so
// (a "conta": tecnologia + celular + bateria = carro). Ele aprovou este formato (16/10/2026).
export const SAIDA_CARTOES = 0.45;

type TCartoes = {
	ini: number;
	itens: {t: number; rotulo: string; icone: string}[];
	final: {t: number; rotulo: string; icone: string};
	fim: number;
};
export const tempoCartoes = (e: Bruto): TCartoes => {
	const itens = e.itens.map((x: Bruto) => ({t: ta(x.idx), rotulo: x.rotulo, icone: x.icone}));
	return {ini: itens[0].t - 0.4, itens, final: {t: ta(e.final.idx), rotulo: e.final.rotulo, icone: e.final.icone}, fim: ta(e.fim_idx)};
};

export const sonsCartoes = (e: Bruto): Som[] => {
	const fx = tempoCartoes(e);
	return [
		...fx.itens.map((it, k) => ({t: it.t, nome: `cartao${k + 1}`, vol: 0.5})),
		{t: fx.final.t - 0.32, nome: 'junta', vol: 0.55},
		{t: fx.fim, nome: 'whoosh_curto', vol: 0.3},
	];
};

const LARG = 320;
const ALT = 400;
const TOPO = 190;
const centroX = (k: number) => 40 + LARG / 2 + k * (LARG + 20);

const Cartao: React.FC<{k: number; rotulo: string; icone: string; ativo: number; frameIni: number}> = ({k, rotulo, icone, ativo, frameIni}) => {
	const frame = useCurrentFrame();
	const f = frame - frameIni;
	if (f < 0) return null;
	const sp = spring({frame: f, fps: FPS, config: {damping: 12, stiffness: 180, mass: 0.6}});
	const flutua = Math.sin(frame / FPS * 2.2 + k * 1.7) * 4;
	return (
		<div
			style={{
				position: 'absolute',
				left: centroX(k) - LARG / 2,
				top: TOPO,
				width: LARG,
				height: ALT,
				opacity: clamp01(f / 3),
				transform: `perspective(900px) translateY(${(1 - sp) * 90 + flutua}px) rotateX(${(1 - sp) * -70}deg) scale(${0.55 + 0.45 * sp})`,
				borderRadius: 30,
				background: `rgba(${ativo > 0 ? '255,110,40' : '255,255,255'},${0.07 + 0.05 * ativo})`,
				border: `2px solid rgba(${ativo > 0.5 ? '255,145,70' : '255,255,255'},${0.2 + 0.75 * ativo})`,
				boxShadow: `0 30px 60px rgba(0,0,0,0.45), 0 0 ${50 * ativo}px rgba(255,100,30,${0.55 * ativo})`,
				backdropFilter: 'blur(16px)',
				overflow: 'hidden',
			}}
		>
			<div style={{position: 'absolute', left: 24, top: 20, fontFamily: MONO, fontWeight: 800, fontSize: 22, letterSpacing: '0.12em', color: '#ff9d5c'}}>
				0{k + 1}
			</div>
			<div style={{position: 'absolute', right: 26, top: 26, width: 10, height: 10, borderRadius: 5, background: ativo > 0.5 ? '#ff8a3d' : 'rgba(255,255,255,0.35)', boxShadow: ativo > 0.5 ? '0 0 12px #ff6a1f' : 'none'}} />
			<div style={{position: 'absolute', left: 0, right: 0, top: 74, display: 'flex', justifyContent: 'center'}}>
				<Icone nome={icone} tam={175} traco={5.5} />
			</div>
			<div style={{position: 'absolute', left: 26, right: 26, top: 300, height: 2, background: 'rgba(255,255,255,0.15)'}} />
			<div style={{position: 'absolute', left: 0, right: 0, top: 322, textAlign: 'center', fontFamily: ARCHIVO, fontSize: Math.min(37, (LARG - 30) / (Math.max(1, rotulo.length) * 0.78)), whiteSpace: 'nowrap', letterSpacing: '0.01em', color: '#fff'}}>
				{rotulo}
			</div>
		</div>
	);
};

export const Cartoes: React.FC<{e: Bruto}> = ({e}) => {
	const fx = tempoCartoes(e);
	const frame = useCurrentFrame();
	const t = frame / FPS;
	if (t < fx.ini || t > fx.fim + SAIDA_CARTOES) return null;

	// os 3 cartoes vao para o meio e somem na palavra final
	const m = clamp01((t - (fx.final.t - 0.14)) / 0.26);
	const mm = m * m;
	const atual = fx.itens.reduce((acc, it, k) => (t >= it.t ? k : acc), -1);

	// cartao grande (a "conta")
	const fG = frame - Math.round(fx.final.t * FPS);
	const spG = spring({frame: Math.max(0, fG), fps: FPS, config: {damping: 11, stiffness: 160, mass: 0.7}});
	const sai = clamp01((t - fx.fim) / SAIDA_CARTOES);
	const brilho = clamp01((t - fx.final.t - 0.1) / 0.6);

	return (
		<AbsoluteFill>
			{m < 1 &&
				fx.itens.map((it, k) => {
					// o cartao ativo acende; os anteriores apagam devagar
					const desde = k < fx.itens.length - 1 ? t - fx.itens[k + 1].t : -1;
					const ativo = k === atual ? 1 : k < atual ? clamp01(1 - desde / 0.2) : 0;
					return (
						<div
							key={k}
							style={{
								position: 'absolute',
								inset: 0,
								transform: `translateX(${(540 - centroX(k)) * mm}px) scale(${1 - 0.6 * mm})`,
								transformOrigin: `${centroX(k)}px ${TOPO + ALT / 2}px`,
								opacity: 1 - m,
							}}
						>
							<Cartao k={k} rotulo={it.rotulo} icone={it.icone} ativo={ativo} frameIni={Math.round(it.t * FPS)} />
						</div>
					);
				})}

			{fG >= 0 && (
				<div
					style={{
						position: 'absolute',
						left: 40,
						top: 190,
						width: 1000,
						height: 430,
						borderRadius: 38,
						background: 'linear-gradient(135deg, rgba(255,120,40,0.22), rgba(60,70,255,0.16))',
						border: '2px solid rgba(255,150,80,0.95)',
						boxShadow: '0 40px 80px rgba(0,0,0,0.5), 0 0 70px rgba(255,100,30,0.55)',
						backdropFilter: 'blur(18px)',
						overflow: 'hidden',
						opacity: clamp01(fG / 3) * (1 - sai),
						transform: `perspective(1100px) translateY(${-150 * sai * sai}px) rotateY(${(1 - spG) * -40}deg) scale(${0.5 + 0.5 * spG})`,
						filter: `blur(${12 * sai}px)`,
					}}
				>
					<div style={{position: 'absolute', left: 0, right: 0, top: 36, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12}}>
						{/* a "conta" usa os icones dos proprios cartoes (16/10/2026: antes era fixo chip + celular + bateria) */}
						{fx.itens.map((it, k) => (
							<React.Fragment key={k}>
								{k > 0 && <span style={{fontFamily: ARCHIVO, fontSize: 58, color: '#ff9d5c'}}>+</span>}
								<Icone nome={it.icone} tam={118} traco={6} />
							</React.Fragment>
						))}
						<span style={{fontFamily: ARCHIVO, fontSize: 70, color: '#ffffff', margin: '0 8px'}}>=</span>
						<div style={{transform: `scale(${0.6 + 0.4 * spG})`}}>
							<Icone nome={fx.final.icone} tam={235} traco={5} />
						</div>
					</div>
					<div
						style={{
							position: 'absolute',
							left: 0,
							right: 0,
							top: 300,
							textAlign: 'center',
							fontFamily: ARCHIVO,
							fontSize: Math.min(74, 940 / (Math.max(1, fx.final.rotulo.length) * 0.78)),
							whiteSpace: 'nowrap',
							letterSpacing: '0.02em',
							color: 'transparent',
							backgroundImage: 'linear-gradient(180deg, #ffffff 0%, #ffd2ad 60%, #ff9450 100%)',
							WebkitBackgroundClip: 'text',
							backgroundClip: 'text',
							filter: 'drop-shadow(0 0 18px rgba(255,110,40,0.7))',
						}}
					>
						{fx.final.rotulo}
					</div>
					<div
						style={{
							position: 'absolute',
							inset: 0,
							background: `linear-gradient(105deg, rgba(255,255,255,0) ${-30 + 160 * brilho}%, rgba(255,255,255,0.28) ${-22 + 160 * brilho}%, rgba(255,255,255,0) ${-14 + 160 * brilho}%)`,
							mixBlendMode: 'screen',
						}}
					/>
				</div>
			)}
			{fG >= 0 && <Clarao forca={0.6 * interpolate(fG / FPS, [0, 0.3], [1, 0], {extrapolateRight: 'clamp'})} y={390} />}
		</AbsoluteFill>
	);
};
