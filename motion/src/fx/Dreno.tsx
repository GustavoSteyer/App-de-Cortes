import React from 'react';
import {AbsoluteFill, Img, random, staticFile, useCurrentFrame} from 'remotion';
import {ARCHIVO, MONO} from '../fontes';
import {Bruto, clamp01, FPS, lin, mola, saiRapido, Som, ta, tremida} from '../tempo';
import {Cena, Pilula} from './Comum';

// DRENO (cortes de financas, 16/10/2026): "tirou todo o dinheiro que eu tinha em CDB..., nessas caixinhas,
// cofrinho, porquinho": a FOTO do porquinho e, ao lado, uma barra para cada lugar onde o dinheiro estava; cada uma
// aparece na palavra e esvazia (fica vermelha, "R$ 0"). No "porquinho" o porquinho treme e as moedas voam para fora.
// Nenhum valor em reais aparece.
const VERMELHO = '#ff3b30';
const VERM = '255,59,48';

const tempoDreno = (e: Bruto) => ({
	ini: ta(e.idx) - 0.08,
	itens: (e.itens as Bruto[]).map((x) => ({t: ta(x.idx), rotulo: x.rotulo as string})),
	porquinho: ta(e.porquinho),
	fim: ta(e.fim_idx),
});

export const sonsDreno = (e: Bruto): Som[] => {
	const fx = tempoDreno(e);
	return [
		{t: fx.ini, nome: 'whoosh_curto', vol: 0.35},
		...fx.itens.map((it) => ({t: it.t, nome: 'swish', vol: 0.35})),
		{t: fx.porquinho, nome: 'baque', vol: 0.4},
		{t: fx.porquinho + 0.05, nome: 'whoosh', vol: 0.3},
		{t: fx.fim, nome: 'whoosh_curto', vol: 0.25},
	];
};

const FOTO = {x: 70, y: 226, w: 470, h: 307};
const ESVAZIA = 0.75; // segundos para a barra esvaziar depois que aparece

const Barra: React.FC<{t: number; t0: number; k: number; rotulo: string}> = ({t, t0, k, rotulo}) => {
	if (t < t0) return null;
	const sp = mola(t, t0, {damping: 13, stiffness: 200, mass: 0.55});
	const vazio = saiRapido(lin(t, t0 + 0.2, t0 + 0.2 + ESVAZIA));
	const zerou = vazio > 0.98;
	return (
		<div
			style={{
				position: 'absolute',
				left: 580,
				top: 224 + k * 140,
				width: 430,
				height: 118,
				borderRadius: 24,
				background: zerou ? `rgba(${VERM},0.12)` : 'rgba(255,255,255,0.08)',
				border: `2px solid ${zerou ? `rgba(${VERM},0.65)` : 'rgba(255,178,122,0.55)'}`,
				boxShadow: '0 20px 40px rgba(0,0,0,0.45)',
				backdropFilter: 'blur(14px)',
				opacity: clamp01(sp * 3),
				transform: `translateX(${(1 - sp) * 150}px)`,
			}}
		>
			<div style={{position: 'absolute', left: 24, top: 12, fontFamily: ARCHIVO, fontSize: 40, color: '#fff'}}>{rotulo}</div>
			<div style={{position: 'absolute', right: 24, top: 20, fontFamily: MONO, fontWeight: 800, fontSize: 28, color: zerou ? VERMELHO : 'rgba(255,255,255,0.55)'}}>{zerou ? 'R$ 0' : 'R$ ••••'}</div>
			<div style={{position: 'absolute', left: 24, right: 24, top: 74, height: 22, borderRadius: 11, background: 'rgba(255,255,255,0.1)', overflow: 'hidden'}}>
				<div
					style={{
						width: `${100 * (1 - vazio)}%`,
						height: '100%',
						borderRadius: 11,
						background: vazio < 0.6 ? 'linear-gradient(90deg, #ff6a1f, #ffb27a)' : `linear-gradient(90deg, ${VERMELHO}, #ff7a6e)`,
						boxShadow: vazio < 0.6 ? '0 0 14px rgba(255,110,40,0.8)' : `0 0 14px rgba(${VERM},0.8)`,
					}}
				/>
			</div>
		</div>
	);
};

// moedas saindo do porquinho (desenhadas: douradas, sem valor escrito)
const Moedas: React.FC<{t: number; t0: number}> = ({t, t0}) => {
	const p = (t - t0) / 0.9;
	if (p < 0 || p > 1) return null;
	return (
		<>
			{Array.from({length: 9}, (_, k) => {
				const ang = -Math.PI / 2 + (random(`ma${k}`) - 0.5) * 1.6;
				const vel = 380 + 260 * random(`mv${k}`);
				const x = FOTO.x + FOTO.w * 0.42 + Math.cos(ang) * vel * p;
				const y = FOTO.y + FOTO.h * 0.3 + Math.sin(ang) * vel * p + 520 * p * p; // sobe e cai
				const tam = 34 + 14 * random(`mt${k}`);
				return (
					<div
						key={k}
						style={{
							position: 'absolute',
							left: x - tam / 2,
							top: y - tam / 2,
							width: tam,
							height: tam,
							borderRadius: tam / 2,
							background: 'radial-gradient(circle at 35% 30%, #fff3b0, #ffd34d 45%, #c99a1e 100%)',
							boxShadow: '0 0 14px rgba(255,211,77,0.7)',
							transform: `scaleX(${Math.abs(Math.cos(p * 14 + k))})`,
							opacity: 1 - Math.pow(p, 2),
						}}
					/>
				);
			})}
		</>
	);
};

export const Dreno: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoDreno(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 13, stiffness: 150, mass: 0.8});
	const kb = lin(t, fx.ini, fx.fim + 0.3);
	const treme = tremida(t, fx.porquinho, 16);
	const vazio = lin(t, fx.porquinho, fx.porquinho + 0.6);
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: 'radial-gradient(ellipse 600px 330px at 50% 440px, rgba(5,8,7,0.55) 0%, rgba(5,8,7,0.28) 65%, rgba(5,8,7,0) 100%)', opacity: clamp01(sp * 2)}} />
			<div
				style={{
					position: 'absolute',
					left: FOTO.x,
					top: FOTO.y,
					width: FOTO.w,
					height: FOTO.h,
					borderRadius: 34,
					overflow: 'hidden',
					border: '3px solid rgba(255,178,122,0.9)',
					boxShadow: '0 40px 80px rgba(0,0,0,0.55), 0 0 60px rgba(255,110,40,0.4)',
					opacity: clamp01(sp * 3),
					transform: `translate(${treme.x}px, ${treme.y}px) perspective(1400px) translateY(${(1 - sp) * 110}px) rotateX(${(1 - sp) * -55}deg) scale(${0.7 + 0.3 * sp})`,
					filter: sp < 0.6 ? `blur(${(0.6 - sp) * 18}px)` : undefined,
				}}
			>
				{/* a foto inteira (sem cortar o porquinho): zoom bem leve */}
				<Img
					src={staticFile(`fotos/${e.foto}`)}
					style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1 + 0.03 * kb})`, filter: `saturate(${1 - 0.6 * vazio}) brightness(${1 - 0.15 * vazio})`}}
				/>
				<div style={{position: 'absolute', left: 20, top: 20}}>
					<Pilula texto={e.rotulo ?? 'PORQUINHO'} t0={fx.porquinho} tam={30} />
				</div>
			</div>
			<Moedas t={t} t0={fx.porquinho} />
			{fx.itens.map((it, k) => (
				<Barra key={k} t={t} t0={it.t} k={k} rotulo={it.rotulo} />
			))}
		</Cena>
	);
};
