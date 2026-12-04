import React from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame} from 'remotion';
import {ARCHIVO} from '../fontes';
import {Bruto, clamp01, FPS, lin, mola, Som, suave, ta, tremida} from '../tempo';
import {Clarao, PalavraGigante, Pilula} from './Comum';
import {Icone} from './Icones';

// "entre o que eu tava PROTESTANDO e o que o PESSOAL tava FALANDO, eu vi uma DISTANCIA GIGANTESCA": dois espacos vazios;
// o da esquerda recebe uma placa de protesto balancando (ou uma foto, se esq = "foto"), o da direita os baloes de
// fala; na "distancia" eles se afastam com uma seta esticando no meio e o "GIGANTESCA" bate embaixo. Fica ate o fim.
// 16/10/2026: o whisper escreveu "testando", mas ele fala "PROTESTANDO" (ele percebeu; conferido no audio).
export const tempoDistancia = (e: Bruto) => ({
	ini: ta(e.idx),
	testando: ta(e.esq_idx),
	pessoal: ta(e.pessoal),
	falando: ta(e.falando),
	distancia: ta(e.distancia),
	gigantesca: ta(e.gigantesca),
});

export const sonsDistancia = (e: Bruto): Som[] => {
	const d = tempoDistancia(e);
	return [
		{t: d.ini, nome: 'cartao1', vol: 0.3},
		{t: d.ini + 0.08, nome: 'cartao1', vol: 0.3},
		{t: d.testando, nome: 'whoosh_curto', vol: 0.3},
		{t: d.testando + 0.02, nome: 'cartao2', vol: 0.45},
		{t: d.pessoal, nome: 'cartao3', vol: 0.45},
		{t: d.distancia, nome: 'estica', vol: 0.45},
		{t: d.gigantesca, nome: 'impacto', vol: 0.6},
	];
};

const LW = 400;
const LH = 380;
const TOPO = 205;

// placa de protesto (com "!") balancando, com tracinhos de grito saindo dos cantos
const Protesto: React.FC<{t: number; t0: number}> = ({t, t0}) => {
	const sobe = mola(t, t0, {damping: 11, stiffness: 180, mass: 0.6});
	const balanca = 9 * Math.sin((t - t0) * 2 * Math.PI * 2.1);
	const grito = ((t - t0) * 2.1) % 1; // tracinhos pulsando no ritmo da placa
	return (
		<AbsoluteFill style={{background: 'linear-gradient(160deg, rgba(255,70,50,0.38), rgba(255,140,60,0.22))'}}>
			<div
				style={{
					position: 'absolute',
					left: LW / 2 - 120,
					top: 46,
					width: 240,
					height: 290,
					transform: `translateY(${(1 - sobe) * 160}px) rotate(${balanca}deg)`,
					transformOrigin: '50% 100%',
				}}
			>
				{/* cabo */}
				<div style={{position: 'absolute', left: 112, top: 130, width: 16, height: 160, borderRadius: 4, background: 'linear-gradient(90deg, #b5763c, #8a5426)'}} />
				{/* placa */}
				<div
					style={{
						position: 'absolute',
						left: 0,
						top: 0,
						width: 240,
						height: 150,
						borderRadius: 14,
						background: '#f6f1e7',
						border: '5px solid #ffffff',
						boxShadow: '0 16px 30px rgba(0,0,0,0.45), 0 0 30px rgba(255,90,50,0.5)',
						display: 'flex',
						alignItems: 'center',
						justifyContent: 'center',
						fontFamily: ARCHIVO,
						fontSize: 110,
						lineHeight: 1,
						color: '#e8262b',
					}}
				>
					!
				</div>
				{/* tracinhos de grito */}
				{[-1, 1].map((lado) =>
					[0, 1, 2].map((k) => {
						const ang = lado * (35 + k * 25);
						const d = 20 + 26 * grito;
						return (
							<div
								key={`${lado}${k}`}
								style={{
									position: 'absolute',
									left: 120 + lado * 135 + Math.sin((ang * Math.PI) / 180) * d - 3,
									top: 10 - Math.cos((ang * Math.PI) / 180) * d,
									width: 6,
									height: 30,
									borderRadius: 3,
									background: '#ffd25a',
									boxShadow: '0 0 10px #ffb02e',
									transform: `rotate(${ang}deg)`,
									opacity: (1 - grito) * clamp01(sobe * 2),
								}}
							/>
						);
					}),
				)}
			</div>
		</AbsoluteFill>
	);
};

const Espaco: React.FC<{cx: number; t: number; t0: number; tEnche: number; escala: number; children: React.ReactNode}> = ({cx, t, t0, tEnche, escala, children}) => {
	const aparece = mola(t, t0, {damping: 14, stiffness: 200, mass: 0.5});
	const enche = mola(t, tEnche, {damping: 13, stiffness: 160, mass: 0.7});
	return (
		<div style={{position: 'absolute', left: cx - LW / 2, top: TOPO, width: LW, height: LH, transform: `scale(${escala * (0.7 + 0.3 * aparece)})`, opacity: clamp01(aparece * 3)}}>
			{/* espaco vazio tracejado com "?" */}
			<div
				style={{
					position: 'absolute',
					inset: 0,
					borderRadius: 32,
					border: '3px dashed rgba(255,255,255,0.35)',
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					fontFamily: ARCHIVO,
					fontSize: 110,
					color: 'rgba(255,255,255,0.25)',
					opacity: 1 - enche,
				}}
			>
				?
			</div>
			{t >= tEnche && (
				<div
					style={{
						position: 'absolute',
						inset: 0,
						borderRadius: 32,
						overflow: 'hidden',
						border: '3px solid rgba(255,150,80,0.95)',
						boxShadow: '0 30px 60px rgba(0,0,0,0.5), 0 0 50px rgba(255,110,40,0.45)',
						transform: `perspective(1200px) rotateY(${(1 - enche) * 80}deg)`,
						opacity: clamp01(enche * 3),
					}}
				>
					{children}
				</div>
			)}
		</div>
	);
};

export const Distancia: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const d = tempoDistancia(e);
	if (t < d.ini) return null;
	const afasta = suave(lin(t, d.distancia, d.gigantesca + 0.1));
	const escala = 1 - 0.18 * afasta;
	const esq = 255 - 70 * afasta;
	const dir = 825 + 70 * afasta;
	const treme = tremida(t, d.gigantesca, 16);
	// seta esticando entre os dois
	const xa = esq + (LW / 2) * escala + 14;
	const xb = dir - (LW / 2) * escala - 14;
	const meio = (xa + xb) / 2;
	const meia = ((xb - xa) / 2) * afasta;
	const ySeta = TOPO + LH / 2;
	return (
		<AbsoluteFill style={{transform: `translate(${treme.x}px, ${treme.y}px)`}}>
			<Espaco cx={esq} t={t} t0={d.ini} tEnche={d.testando} escala={escala}>
				{e.esq === 'foto' ? (
					<>
						<Img src={staticFile(`fotos/${e.foto}`)} style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1 + 0.03 * lin(t, d.testando, d.testando + 6)})`}} />
						<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(0deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0) 45%)'}} />
					</>
				) : (
					<Protesto t={t} t0={d.testando} />
				)}
				<div style={{position: 'absolute', left: 0, right: 0, bottom: 22, display: 'flex', justifyContent: 'center'}}>
					<Pilula texto={e.esq_rotulo} t0={d.testando + 0.15} tam={30} />
				</div>
			</Espaco>
			<Espaco cx={dir} t={t} t0={d.ini + 0.08} tEnche={d.pessoal} escala={escala}>
				<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(160deg, rgba(79,107,255,0.35), rgba(155,92,255,0.25))', display: 'flex', alignItems: 'center', justifyContent: 'center', paddingBottom: 40}}>
					<Icone nome="balao" tam={230} traco={5} />
				</div>
				<div style={{position: 'absolute', left: 0, right: 0, bottom: 22, display: 'flex', justifyContent: 'center'}}>
					<Pilula texto="FALANDO" t0={d.falando} tam={32} />
				</div>
			</Espaco>
			{afasta > 0.01 && (
				<div style={{position: 'absolute', left: meio - meia, top: ySeta - 22, width: meia * 2, height: 44}}>
					<div style={{position: 'absolute', left: 18, right: 18, top: 19, height: 6, borderRadius: 3, background: 'linear-gradient(90deg, #ff8a3d, #fff, #ff8a3d)', boxShadow: '0 0 20px rgba(255,120,40,0.9)'}} />
					<svg width={40} height={44} viewBox="0 0 40 44" style={{position: 'absolute', left: 0, top: 0}}>
						<path d="M30 4 L6 22 L30 40" stroke="#ffb27a" strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
					</svg>
					<svg width={40} height={44} viewBox="0 0 40 44" style={{position: 'absolute', right: 0, top: 0}}>
						<path d="M10 4 L34 22 L10 40" stroke="#ffb27a" strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
					</svg>
				</div>
			)}
			<div style={{position: 'absolute', left: 0, width: 1080, top: 604, display: 'flex', justifyContent: 'center'}}>
				<PalavraGigante texto="GIGANTESCA" tam={96} t0={d.gigantesca} />
			</div>
			<Clarao forca={0.5 * (1 - lin(t, d.gigantesca, d.gigantesca + 0.3)) * (t >= d.gigantesca ? 1 : 0)} y={652} />
		</AbsoluteFill>
	);
};
