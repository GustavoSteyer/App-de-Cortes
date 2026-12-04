import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ARCHIVO, MONO} from '../fontes';
import {Bruto, clamp01, FPS, lin, mola, Som, suave, ta, tb} from '../tempo';
import {Cena, Clarao, Pilula} from './Comum';

// "Pois bem, VOLTANDO LA ATRAS": uma linha do tempo de
// editor (trilhas com clipes, regua, agulha) que corre para tras ate "LA ATRAS"; no "o que eu entendi?" sobe um "?".
// O podcast ganha linhas de fita VHS enquanto volta (no Corte).
export const tempoRebobinar = (e: Bruto) => ({ini: ta(e.idx), volta: ta(e.voltando), para: tb(e.atras), pergunta: ta(e.pergunta), fim: ta(e.fim_idx)});

export const sonsRebobinar = (e: Bruto): Som[] => {
	const r = tempoRebobinar(e);
	return [
		// 20/10/2026: ele não gostou dos sons antigos (cartao2 + fita rebobinando + baque): agora só sons "de ar"
		{t: r.ini, nome: 'whoosh_curto', vol: 0.3},
		{t: r.volta, nome: 'whoosh', vol: 0.35},
		{t: r.para, nome: 'impacto_leve', vol: 0.3},
		{t: r.pergunta, nome: 'clique', vol: 0.4},
		{t: r.fim, nome: 'whoosh_curto', vol: 0.25},
	];
};

const PX = 60;
const PY = 225;
const PW = 960;
const PH = 440;
const AGULHA = 640; // x da agulha dentro do painel
// 20/10/2026: clipes em tons neutros (antes laranja/azul/roxo/verde/amarelo, "muito colorido");
// só a agulha, o "?" e o "LÁ ATRÁS" ficam na cor do tema
const CORES = ['#8a8f99', '#5d626b', '#b4b8bf', '#6f747d', '#9ea2a9'];
// clipes: [trilha, inicio, largura, cor] — trilhas cheias de -2400 ate +800 (a linha nunca fica vazia ao voltar)
const LARGURAS = [260, 180, 300, 220, 340, 200, 280, 240, 190, 320];
const CLIPES: [number, number, number, number][] = [0, 1, 2].flatMap((tr) => {
	const lista: [number, number, number, number][] = [];
	let x = -2400 - tr * 70;
	let k = tr * 3;
	while (x < 800) {
		const w = LARGURAS[k % LARGURAS.length];
		lista.push([tr, x, w, (k * 7 + tr) % 5]);
		x += w + 24 + ((k * 37) % 3) * 30;
		k += 1;
	}
	return lista;
});

export const Rebobinar: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const r = tempoRebobinar(e);
	const sp = mola(t, r.ini, {damping: 14, stiffness: 170, mass: 0.6});
	const p = suave(lin(t, r.volta, r.para)); // quanto ja voltou
	const vel = Math.sin(Math.PI * lin(t, r.volta, r.para)); // rapidez (para o borrao)
	const desloca = 1500 * p; // o conteudo anda para a direita = o tempo volta
	const parou = t >= r.para;
	const bate = mola(t, r.para, {damping: 10, stiffness: 240, mass: 0.5});
	const seg = Math.max(0, Math.round(9 * 60 * (1 - p)));
	const tc = `${String(Math.floor(seg / 60)).padStart(2, '0')}:${String(seg % 60).padStart(2, '0')}:${String(Math.floor(((1 - p) * 990) % 30)).padStart(2, '0')}`;
	const pisca = !parou && Math.floor(t * 8) % 2 === 0;
	const pergunta = mola(t, r.pergunta, {damping: 10, stiffness: 220, mass: 0.5});
	return (
		<Cena ini={r.ini} fim={r.fim}>
			<AbsoluteFill style={{opacity: clamp01(sp * 3), transform: `translateY(${(1 - sp) * 70}px) scale(${0.85 + 0.15 * sp})`}}>
				<div
					style={{
						position: 'absolute',
						left: PX,
						top: PY,
						width: PW,
						height: PH,
						borderRadius: 30,
						background: 'rgba(12,8,22,0.72)',
						border: '2px solid rgba(255,255,255,0.16)',
						boxShadow: '0 40px 80px rgba(0,0,0,0.5)',
						backdropFilter: 'blur(16px)',
						overflow: 'hidden',
					}}
				>
					{/* cabecalho: simbolo de voltar + contador */}
					<div style={{position: 'absolute', left: 28, top: 22, display: 'flex', alignItems: 'center', gap: 16}}>
						<svg width={70} height={40} viewBox="0 0 70 40" style={{opacity: pisca || parou ? 1 : 0.35, filter: 'drop-shadow(0 0 10px rgba(255,120,40,0.9))'}}>
							<path d="M34 4 L4 20 L34 36 Z M66 4 L36 20 L66 36 Z" fill="#ff8a3d" />
						</svg>
						<div style={{fontFamily: ARCHIVO, fontSize: 34, color: '#fff', letterSpacing: '0.04em'}}>VOLTANDO</div>
					</div>
					<div style={{position: 'absolute', right: 28, top: 26, fontFamily: MONO, fontWeight: 800, fontSize: 30, color: '#ffb27a', letterSpacing: '0.06em'}}>{tc}</div>
					{/* regua */}
					<div
						style={{
							position: 'absolute',
							left: 0,
							right: 0,
							top: 88,
							height: 34,
							backgroundImage: 'linear-gradient(90deg, rgba(255,255,255,0.45) 2px, transparent 2px), linear-gradient(90deg, rgba(255,255,255,0.18) 1px, transparent 1px)',
							backgroundSize: '200px 34px, 40px 16px',
							backgroundRepeat: 'repeat-x',
							backgroundPosition: `${desloca % 200}px 0px, ${desloca % 40}px 18px`,
						}}
					/>
					{/* trilhas com clipes */}
					<div style={{position: 'absolute', left: 0, right: 0, top: 136, height: 270, filter: vel > 0.05 ? `blur(${6 * vel}px)` : undefined}}>
						{[0, 1, 2].map((k) => (
							<div key={k} style={{position: 'absolute', left: 0, right: 0, top: k * 90, height: 72, background: 'rgba(255,255,255,0.04)'}} />
						))}
						{CLIPES.map(([tr, x0, w, c], k) => (
							<div
								key={k}
								style={{
									position: 'absolute',
									left: AGULHA + x0 + desloca,
									top: tr * 90 + 6,
									width: w - 10,
									height: 60,
									borderRadius: 12,
									background: `linear-gradient(180deg, ${CORES[c]}, ${CORES[c]}bb)`,
									boxShadow: '0 2px 8px rgba(0,0,0,0.35)',
								}}
							/>
						))}
						{/* marcas na regua do mundo: AGORA (onde comecou) e LA ATRAS (onde para) */}
					</div>
					<div style={{position: 'absolute', left: AGULHA + desloca - 60, top: 410 - 28, fontFamily: MONO, fontWeight: 800, fontSize: 22, color: 'rgba(255,255,255,0.75)', letterSpacing: '0.1em'}}>
						AGORA
					</div>
					{/* agulha */}
					<div style={{position: 'absolute', left: AGULHA - 2, top: 80, width: 4, height: 340, background: '#ff6a1f', boxShadow: '0 0 18px #ff6a1f'}} />
					<div style={{position: 'absolute', left: AGULHA - 16, top: 70, width: 32, height: 26, borderRadius: 6, background: '#ff6a1f', boxShadow: '0 0 18px #ff6a1f'}} />
				</div>
				{/* LA ATRAS chegando e parando debaixo da agulha */}
				{parou && (
					<div style={{position: 'absolute', left: PX + AGULHA - 180, top: PY + PH - 34, transform: `scale(${0.6 + 0.4 * bate})`, transformOrigin: '50% 0%'}}>
						<Pilula texto="LÁ ATRÁS" t0={r.para} tam={34} />
					</div>
				)}
				{t >= r.pergunta && (
					<div
						style={{
							position: 'absolute',
							left: PX + AGULHA + 40,
							top: PY - 40,
							fontFamily: ARCHIVO,
							fontSize: 120,
							color: '#ffb27a',
							textShadow: '0 0 30px rgba(255,120,40,0.9)',
							transform: `scale(${0.3 + 0.7 * pergunta}) rotate(${(1 - pergunta) * -30 + 8}deg)`,
							opacity: clamp01(pergunta * 3),
						}}
					>
						?
					</div>
				)}
				<Clarao forca={0.35 * (1 - lin(t, r.para, r.para + 0.25)) * (parou ? 1 : 0)} y={PY + 260} />
			</AbsoluteFill>
		</Cena>
	);
};
