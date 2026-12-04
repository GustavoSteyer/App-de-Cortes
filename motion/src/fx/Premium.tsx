import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ARCHIVO, MONO} from '../fontes';
import {Bruto, clamp01, FPS, lin, mola, Som, suave, ta} from '../tempo';
import {Cena, Clarao, Estrelas} from './Comum';
import {Icone} from './Icones';

// PREMIUM (cortes de financas, 16/10/2026): "se voce mandar mais X pra ca, voce pode virar um cliente premium...
// ganha mais ponto, mais milha, beneficios, gerentes": a barra de NIVEL DA CONTA enche (+ R$ X entrando), o cartao
// PREMIUM gira e entra no "cliente" e um selo aparece em cada vantagem dita. No "caramba" o cartao brilha.
// Serve para qualquer "lista de vantagens" (itens: idx, rotulo, icone).
const tempoPremium = (e: Bruto) => ({
	ini: ta(e.idx) - 0.08,
	mais: ta(e.mais),
	cartao: ta(e.cartao),
	itens: (e.itens as Bruto[]).map((x) => ({t: ta(x.idx), rotulo: x.rotulo as string, icone: x.icone as string})),
	brilho: ta(e.brilho),
	fim: ta(e.fim_idx),
});

export const sonsPremium = (e: Bruto): Som[] => {
	const fx = tempoPremium(e);
	return [
		{t: fx.ini, nome: 'swish', vol: 0.35},
		{t: fx.mais, nome: 'carga', vol: 0.35}, // 3 bips subindo (barra enchendo): ele gosta deste som
		{t: fx.cartao - 0.1, nome: 'whoosh', vol: 0.4},
		{t: fx.cartao + 0.12, nome: 'impacto_leve', vol: 0.35},
		...fx.itens.map((it, k) => ({t: it.t, nome: `cartao${(k % 3) + 1}`, vol: 0.4})),
		{t: fx.brilho, nome: 'brilho', vol: 0.35}, // sininhos: ele gosta (16/10/2026)
		{t: fx.fim, nome: 'whoosh_curto', vol: 0.25},
	];
};

const CARTAO = {x: 84, y: 252, w: 450, h: 284};

const Cartao: React.FC<{t: number; t0: number; brilho: number}> = ({t, t0, brilho}) => {
	const sp = mola(t, t0, {damping: 12, stiffness: 150, mass: 0.8});
	const reflexo = lin(t, t0 + 0.15, t0 + 0.8);
	const brilhoX = brilho > 0 ? -30 + 160 * brilho : -30 + 160 * reflexo;
	const flutua = Math.sin(t * 2.1) * 5;
	return (
		<div
			style={{
				position: 'absolute',
				left: CARTAO.x,
				top: CARTAO.y + flutua,
				width: CARTAO.w,
				height: CARTAO.h,
				borderRadius: 26,
				overflow: 'hidden',
				background: 'linear-gradient(135deg, #1b1d1c 0%, #3a3f3c 48%, #141615 100%)',
				border: '2px solid rgba(255,178,122,0.75)',
				boxShadow: `0 40px 70px rgba(0,0,0,0.6), 0 0 ${40 + 50 * brilho}px rgba(255,110,40,${0.4 + 0.4 * brilho})`,
				opacity: clamp01(sp * 3),
				transform: `perspective(1300px) rotateY(${(1 - sp) * -100}deg) rotateZ(${-4 + 4 * sp}deg) scale(${0.7 + 0.3 * sp + 0.05 * brilho})`,
			}}
		>
			{/* faixa de cor do cartao */}
			<div style={{position: 'absolute', left: -60, top: 150, width: 700, height: 60, transform: 'rotate(-18deg)', background: 'linear-gradient(90deg, rgba(255,110,40,0), rgba(255,140,60,0.35), rgba(255,110,40,0))'}} />
			{/* chip dourado */}
			<div style={{position: 'absolute', left: 38, top: 86, width: 66, height: 50, borderRadius: 10, background: 'linear-gradient(135deg, #f2d27a, #c9a646 55%, #f6dc8c)', boxShadow: 'inset 0 0 0 2px rgba(0,0,0,0.25)'}}>
				<div style={{position: 'absolute', left: 21, top: 0, bottom: 0, width: 2, background: 'rgba(0,0,0,0.25)'}} />
				<div style={{position: 'absolute', left: 43, top: 0, bottom: 0, width: 2, background: 'rgba(0,0,0,0.25)'}} />
				<div style={{position: 'absolute', left: 0, right: 0, top: 24, height: 2, background: 'rgba(0,0,0,0.25)'}} />
			</div>
			{/* estrelinhas no canto */}
			<div style={{position: 'absolute', right: 30, top: 30, display: 'flex', gap: 6}}>
				{[0, 1, 2].map((k) => (
					<Icone key={k} nome="estrela" tam={30} cor="#ffd34d" traco={8} brilho="rgba(255,211,77,0.6)" />
				))}
			</div>
			<div style={{position: 'absolute', left: 38, top: 160, fontFamily: MONO, fontWeight: 500, fontSize: 26, letterSpacing: '0.16em', color: 'rgba(255,255,255,0.7)'}}>•••• •••• ••••</div>
			<div
				style={{
					position: 'absolute',
					left: 36,
					top: 200,
					fontFamily: ARCHIVO,
					fontSize: 50,
					letterSpacing: '0.07em',
					color: 'transparent',
					backgroundImage: 'linear-gradient(180deg, #ffffff 0%, #ffe3c9 55%, #ffa260 100%)',
					WebkitBackgroundClip: 'text',
					backgroundClip: 'text',
					filter: 'drop-shadow(0 0 12px rgba(255,110,40,0.6))',
				}}
			>
				PREMIUM
			</div>
			{/* reflexo passando */}
			<div style={{position: 'absolute', inset: 0, background: `linear-gradient(105deg, rgba(255,255,255,0) ${brilhoX}%, rgba(255,255,255,0.4) ${brilhoX + 7}%, rgba(255,255,255,0) ${brilhoX + 14}%)`, mixBlendMode: 'screen'}} />
		</div>
	);
};

const Selo: React.FC<{t: number; t0: number; k: number; rotulo: string; icone: string}> = ({t, t0, k, rotulo, icone}) => {
	if (t < t0) return null;
	const sp = mola(t, t0, {damping: 12, stiffness: 200, mass: 0.55});
	const check = mola(t, t0 + 0.15, {damping: 10, stiffness: 260, mass: 0.5});
	return (
		<div
			style={{
				position: 'absolute',
				left: 576,
				top: 206 + k * 124,
				width: 436,
				height: 102,
				borderRadius: 26,
				background: 'rgba(255,255,255,0.08)',
				border: '2px solid rgba(255,178,122,0.55)',
				boxShadow: '0 20px 40px rgba(0,0,0,0.45), 0 0 26px rgba(255,110,40,0.3)',
				backdropFilter: 'blur(14px)',
				opacity: clamp01(sp * 3),
				transform: `translateX(${(1 - sp) * 160}px) scale(${0.8 + 0.2 * sp})`,
				display: 'flex',
				alignItems: 'center',
				gap: 18,
				paddingLeft: 16,
			}}
		>
			<div style={{width: 72, height: 72, borderRadius: 36, background: 'rgba(255,140,60,0.22)', border: '2px solid rgba(255,178,122,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
				<Icone nome={icone} tam={46} traco={7} />
			</div>
			<div style={{flex: 1, fontFamily: ARCHIVO, fontSize: 38, color: '#fff', letterSpacing: '0.01em'}}>{rotulo}</div>
			<div style={{marginRight: 18, transform: `scale(${check})`, opacity: clamp01(check * 2)}}>
				<Icone nome="check" tam={44} cor="#ffb27a" traco={11} />
			</div>
		</div>
	);
};

export const Premium: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoPremium(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 14, stiffness: 170, mass: 0.7});
	// barra de nivel: enche ate o "cliente" e sai para cima quando o cartao entra
	const enche = 0.16 + 0.84 * suave(lin(t, fx.mais, fx.cartao - 0.05));
	const saiBarra = suave(lin(t, fx.cartao - 0.05, fx.cartao + 0.3));
	const cheia = t >= fx.cartao - 0.05;
	const chip = mola(t, fx.mais, {damping: 12, stiffness: 200, mass: 0.6});
	const chipVoa = suave(lin(t, fx.mais + 0.45, fx.mais + 0.85));
	const brilho = t >= fx.brilho ? 1 - lin(t, fx.brilho + 0.3, fx.brilho + 0.7) : 0;
	const pb = lin(t, fx.brilho, fx.brilho + 0.6);
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: 'radial-gradient(ellipse 600px 330px at 50% 440px, rgba(5,8,7,0.58) 0%, rgba(5,8,7,0.3) 65%, rgba(5,8,7,0) 100%)', opacity: clamp01(sp * 2)}} />
			{/* NIVEL DA CONTA */}
			{saiBarra < 1 && (
				<div
					style={{
						position: 'absolute',
						left: 120,
						top: 330,
						width: 840,
						height: 200,
						opacity: clamp01(sp * 3) * (1 - saiBarra),
						transform: `translateY(${(1 - sp) * 60 - 140 * saiBarra}px) scale(${1 - 0.15 * saiBarra})`,
						filter: saiBarra > 0 ? `blur(${10 * saiBarra}px)` : undefined,
					}}
				>
					<div style={{position: 'absolute', left: 6, top: 0, fontFamily: MONO, fontWeight: 800, fontSize: 32, letterSpacing: '0.16em', color: '#ffb27a'}}>NÍVEL DA CONTA</div>
					<div style={{position: 'absolute', right: 6, top: -6, display: 'flex', alignItems: 'center', gap: 10, opacity: cheia ? 1 : 0.45}}>
						<Icone nome="estrela" tam={40} cor={cheia ? '#ffd34d' : '#ffffff'} traco={8} />
						<div style={{fontFamily: ARCHIVO, fontSize: 34, color: '#fff'}}>PREMIUM</div>
					</div>
					<div style={{position: 'absolute', left: 0, right: 0, top: 64, height: 62, borderRadius: 31, background: 'rgba(255,255,255,0.08)', border: '2px solid rgba(255,255,255,0.2)', overflow: 'hidden'}}>
						<div
							style={{
								width: `${100 * enche}%`,
								height: '100%',
								borderRadius: 31,
								background: 'linear-gradient(90deg, #ff6a1f, #ffb27a)',
								boxShadow: '0 0 30px rgba(255,110,40,0.8)',
							}}
						/>
					</div>
					{/* "+ R$ X" entrando na barra */}
					{t >= fx.mais && chipVoa < 1 && (
						<div
							style={{
								position: 'absolute',
								left: 520,
								top: -86,
								padding: '8px 22px',
								borderRadius: 999,
								background: 'rgba(12,10,8,0.82)',
								border: '2px solid rgba(255,178,122,0.9)',
								fontFamily: ARCHIVO,
								fontSize: 40,
								color: '#fff',
								transform: `translateY(${130 * chipVoa}px) scale(${(0.5 + 0.5 * chip) * (1 - 0.6 * chipVoa)})`,
								opacity: clamp01(chip * 3) * (1 - chipVoa),
							}}
						>
							+ R$ X
						</div>
					)}
				</div>
			)}
			{/* o cartao e as vantagens */}
			{t >= fx.cartao && <Cartao t={t} t0={fx.cartao} brilho={brilho} />}
			{fx.itens.map((it, k) => (
				<Selo key={k} t={t} t0={it.t} k={k} rotulo={it.rotulo} icone={it.icone} />
			))}
			{t >= fx.brilho && <Estrelas t0={fx.brilho} x={CARTAO.x + CARTAO.w / 2} y={CARTAO.y + CARTAO.h / 2} n={14} cor="#ffd34d" raio={360} />}
			<Clarao forca={0.35 * (1 - pb) * (t >= fx.brilho ? 1 : 0)} y={CARTAO.y + CARTAO.h / 2} />
		</Cena>
	);
};
