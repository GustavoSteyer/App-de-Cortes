import React from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame} from 'remotion';
import {ARCHIVO} from '../fontes';
import {Bruto, clamp01, FPS, lin, mola, Som, suave, ta} from '../tempo';
import {Cena, Pilula} from './Comum';
import {Icone} from './Icones';

// TERRENO (cortes de financas, 16/10/2026): "eu gosto de investir em imovel. Nao da pra roubar um terreno, ne? Vou
// levar pra minha casa o meu terreno?": a FOTO de um terreno vazio; um ladraozinho chega com uma corda e puxa, puxa...
// e o terreno nao sai do lugar; no "casa" a corda arrebenta e ele cai para tras. Etiqueta "NAO DA PRA ROUBAR".
const VERM = '255,59,48';

const tempoTerreno = (e: Bruto) => ({
	ini: ta(e.idx) - 0.08,
	imovel: ta(e.imovel),
	chega: ta(e.chega),
	puxa: ta(e.roubar),
	cai: ta(e.cai),
	fim: ta(e.fim_idx),
});

export const sonsTerreno = (e: Bruto): Som[] => {
	const fx = tempoTerreno(e);
	return [
		{t: fx.ini, nome: 'whoosh_curto', vol: 0.35},
		{t: fx.chega, nome: 'swish', vol: 0.35},
		{t: fx.puxa, nome: 'estica', vol: 0.3},
		{t: fx.cai, nome: 'baque', vol: 0.45},
		{t: fx.fim, nome: 'whoosh_curto', vol: 0.25},
	];
};

const FOTO = {x: 80, y: 222, w: 720, h: 358};

export const Terreno: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoTerreno(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 13, stiffness: 150, mass: 0.8});
	const kb = lin(t, fx.ini, fx.fim + 0.3);
	// ladrao: chega correndo pela direita, puxa (inclina para tras, balancando) e cai no "casa"
	const chega = mola(t, fx.chega, {damping: 15, stiffness: 160, mass: 0.7});
	const puxando = t >= fx.puxa && t < fx.cai;
	const forca = puxando ? suave(lin(t, fx.puxa, fx.puxa + 0.25)) : 0;
	const caiu = suave(lin(t, fx.cai, fx.cai + 0.45));
	const balanca = puxando ? Math.sin(t * 22) * 4 : 0;
	const ladraoX = 1160 - 260 * chega + 40 * forca + 140 * caiu;
	const ladraoGiro = -16 * forca + balanca * forca - 70 * caiu;
	const ladraoOp = t >= fx.chega ? clamp01(chega * 3) * (1 - lin(t, fx.cai + 0.25, fx.cai + 0.5)) : 0;
	const tremeFoto = puxando ? Math.sin(t * 60) * 2 * forca : 0;
	// corda: da borda da foto ate a mao do ladrao (some quando arrebenta)
	const maoX = ladraoX - 60;
	const maoY = 524;
	const cordaOk = t >= fx.chega + 0.15 && t < fx.cai;
	const etiqueta = mola(t, fx.puxa, {damping: 11, stiffness: 220, mass: 0.6});
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: 'radial-gradient(ellipse 600px 330px at 50% 440px, rgba(5,8,7,0.5) 0%, rgba(5,8,7,0.25) 65%, rgba(5,8,7,0) 100%)', opacity: clamp01(sp * 2)}} />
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
					transform: `translateX(${tremeFoto}px) perspective(1400px) translateY(${(1 - sp) * 110}px) rotateX(${(1 - sp) * -55}deg) scale(${0.7 + 0.3 * sp})`,
					filter: sp < 0.6 ? `blur(${(0.6 - sp) * 18}px)` : undefined,
				}}
			>
				<Img src={staticFile(`fotos/${e.foto}`)} style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1 + 0.03 * kb})`}} />
				<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(0deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0) 40%)'}} />
				<div style={{position: 'absolute', left: 22, top: 20}}>
					<Pilula texto={e.rotulo ?? 'IMÓVEL'} t0={fx.imovel} tam={32} />
				</div>
			</div>
			{/* corda */}
			{cordaOk && (
				<svg width={1080} height={760} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
					{/* contorno escuro + corda clara (aparece em cima de qualquer fundo) */}
					{['#20170f', '#d9cdb8'].map((cor, k) => (
						<path
							key={k}
							d={`M ${FOTO.x + FOTO.w - 6} ${FOTO.y + 250} Q ${(FOTO.x + FOTO.w + maoX) / 2} ${FOTO.y + 270 + 30 * (1 - forca)} ${maoX} ${maoY}`}
							stroke={cor}
							strokeWidth={k ? 8 : 15}
							strokeLinecap="round"
							fill="none"
							style={k ? undefined : {filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.6))'}}
						/>
					))}
				</svg>
			)}
			{/* ladrao */}
			{ladraoOp > 0 && (
				<div
					style={{
						position: 'absolute',
						left: ladraoX - 100,
						top: 400,
						width: 200,
						height: 220,
						opacity: ladraoOp,
						transform: `rotate(${ladraoGiro}deg)`,
						transformOrigin: '50% 100%',
					}}
				>
					<div style={{filter: 'drop-shadow(0 0 3px #000) drop-shadow(0 0 10px rgba(0,0,0,0.8))'}}>
						<Icone nome="ladrao" tam={200} cor="#f2f2f4" brilho="rgba(255,255,255,0.35)" />
					</div>
					{puxando && (
						<div style={{position: 'absolute', left: 10, top: -44, fontFamily: ARCHIVO, fontSize: 52, color: '#fff', textShadow: '0 4px 12px rgba(0,0,0,0.8)', transform: `rotate(${-ladraoGiro}deg)`}}>
							!!
						</div>
					)}
				</div>
			)}
			{/* "NAO DA PRA ROUBAR" */}
			{t >= fx.puxa && (
				<div style={{position: 'absolute', left: FOTO.x, width: FOTO.w, top: FOTO.y + FOTO.h - 96, display: 'flex', justifyContent: 'center'}}>
					<div
						style={{
							display: 'flex',
							alignItems: 'center',
							gap: 12,
							padding: '12px 26px',
							borderRadius: 20,
							background: 'rgba(30,6,6,0.85)',
							border: `3px solid rgb(${VERM})`,
							boxShadow: `0 16px 30px rgba(0,0,0,0.5), 0 0 30px rgba(${VERM},0.5)`,
							transform: `scale(${1.4 - 0.4 * etiqueta})`,
							opacity: clamp01(etiqueta * 3),
						}}
					>
						<Icone nome="cadeado" tam={40} cor="#ffffff" traco={7} brilho="rgba(255,255,255,0.3)" />
						<div style={{fontFamily: ARCHIVO, fontSize: 38, color: '#fff'}}>NÃO DÁ PRA ROUBAR</div>
					</div>
				</div>
			)}
		</Cena>
	);
};
