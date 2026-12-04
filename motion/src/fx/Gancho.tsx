import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ARCHIVO, CANETA, MONO} from '../fontes';
import {Bruto, clamp01, FPS, lin, mola, saiRapido, Som, suave, ta, tb, tremida} from '../tempo';
import {CarroEletrico} from './Icones';

// GANCHO: "O carro eletrico nunca foi uma agenda de montadora, sempre foi uma agenda de
// governo" -> carro eletrico com bateria entra; uma agenda abre e escreve "Montadora"; risca e carimba "NUNCA";
// a pagina vira e a camera mergulha nela ate o clarao do "GOVERNO." em 3D.
const ESTRADA_Y = 650;
const CARRO_L = 500;
const CARRO_A = (CARRO_L * 170) / 400;

export const sonsGancho = (e: Bruto): Som[] => [
	{t: 0, nome: 'carro_vento', vol: 0.5},
	{t: ta(e.eletrico), nome: 'carga', vol: 0.35}, // 3 bips da bateria: ele gosta (16/10/2026), igual ao teste 3
	{t: ta(e.agenda), nome: 'livro', vol: 0.5},
	{t: ta(e.agenda) + 0.25, nome: 'pagina', vol: 0.35},
	{t: ta(e.escreve), nome: 'escrever', vol: 0.35},
	{t: tb(e.montadora), nome: 'risco', vol: 0.45},
	{t: tb(e.montadora) + 0.1, nome: 'baque', vol: 0.55},
	{t: ta(e.ele), nome: 'whoosh_curto', vol: 0.3},
	{t: ta(e.agenda2), nome: 'pagina', vol: 0.4},
];

const Agenda: React.FC<{e: Bruto; t: number}> = ({e, t}) => {
	const tAg = ta(e.agenda);
	const tAbre = tAg + 0.25;
	const tEsc = ta(e.escreve);
	const tRisco = tb(e.montadora);
	const tCarimbo = tRisco + 0.1;
	const tEle = ta(e.ele);
	const tVira = ta(e.agenda2);
	const tFim = ta(e.fim_idx);

	const chega = mola(t, tAg, {damping: 14, stiffness: 150, mass: 0.8});
	const meio = suave(lin(t, tEle, tEle + 0.45)); // vai para o meio e cresce
	const mergulho = Math.pow(lin(t, tVira + 0.16, tFim), 2.2); // camera entra na pagina
	const cx = 800 + (540 - 800) * meio + (1 - chega) * 600;
	const escala = (0.85 + 0.15 * chega) * (1 + 0.2 * meio) * (1 + 6 * mergulho);
	const treme = tremida(t, tCarimbo, 12);
	const capa = 168 * saiRapido(lin(t, tAbre, tAbre + 0.42)); // capa abre para cima
	const vira = 170 * suave(lin(t, tVira, tVira + 0.3)); // a pagina escrita vira
	const escrita = lin(t, tEsc, tRisco - 0.08);
	const risco = lin(t, tRisco, tRisco + 0.16);
	const carimbo = mola(t, tCarimbo, {damping: 11, stiffness: 260, mass: 0.6});

	const L = 420;
	const A = 460;
	const pagina = (estilo: React.CSSProperties, conteudo: React.ReactNode) => (
		<div
			style={{
				position: 'absolute',
				inset: 0,
				borderRadius: 16,
				background: '#f6f1e7',
				backgroundImage: 'repeating-linear-gradient(180deg, rgba(0,0,0,0) 0px, rgba(0,0,0,0) 52px, rgba(80,120,200,0.28) 52px, rgba(80,120,200,0.28) 54px)',
				boxShadow: 'inset 0 0 40px rgba(120,90,40,0.18)',
				overflow: 'hidden',
				...estilo,
			}}
		>
			<div style={{position: 'absolute', left: 58, top: 0, bottom: 0, width: 3, background: 'rgba(230,60,60,0.45)'}} />
			<div style={{position: 'absolute', left: 78, top: 70, fontFamily: MONO, fontWeight: 800, fontSize: 24, letterSpacing: '0.18em', color: '#5a5f7a'}}>
				AGENDA DE:
			</div>
			{conteudo}
		</div>
	);
	return (
		<div
			style={{
				position: 'absolute',
				left: cx - L / 2,
				top: 455 - A / 2,
				width: L,
				height: A,
				transform: `translate(${treme.x}px, ${treme.y}px) scale(${escala}) rotate(${(1 - chega) * -14 - 3 * (1 - meio)}deg)`,
				transformOrigin: '50% 45%',
				opacity: clamp01(chega * 3),
				filter: mergulho > 0 ? `blur(${14 * mergulho}px)` : undefined,
				perspective: 1600,
			}}
		>
			{/* folha de baixo (em branco) */}
			{pagina({boxShadow: '0 30px 60px rgba(0,0,0,0.5)'}, null)}
			{/* folha escrita: "Montadora", riscada, carimbo NUNCA. Vira para cima na 2a "agenda" */}
			<div style={{position: 'absolute', inset: 0, transformOrigin: '50% 0%', transform: `rotateX(${vira}deg)`, backfaceVisibility: 'hidden'}}>
				{pagina(
					{},
					<>
						<div
							style={{
								position: 'absolute',
								left: 72,
								top: 156,
								fontFamily: CANETA,
								fontSize: 74,
								color: '#22306e',
								clipPath: `inset(0 ${100 - 100 * escrita}% 0 0)`,
							}}
						>
							{e.texto}
						</div>
						<svg width={L} height={A} style={{position: 'absolute', inset: 0}}>
							<path
								d="M60 212 C 140 202, 250 220, 392 204"
								stroke="#e8262b"
								strokeWidth={10}
								strokeLinecap="round"
								fill="none"
								pathLength={1}
								strokeDasharray={1}
								strokeDashoffset={1 - risco}
								opacity={0.92}
							/>
						</svg>
						{t >= tCarimbo && (
							<div
								style={{
									position: 'absolute',
									left: 104,
									top: 268,
									padding: '8px 22px',
									border: '7px solid #e01f26',
									borderRadius: 14,
									fontFamily: ARCHIVO,
									fontSize: 54,
									letterSpacing: '0.08em',
									color: '#e01f26',
									transform: `rotate(-12deg) scale(${2.2 - 1.2 * carimbo})`,
									opacity: clamp01(carimbo * 3) * 0.9,
									mixBlendMode: 'multiply',
								}}
							>
								{e.carimbo}
							</div>
						)}
					</>,
				)}
			</div>
			{/* capa da agenda: abre para cima (presa em cima, como bloco de espiral) */}
			<div
				style={{
					position: 'absolute',
					inset: 0,
					transformOrigin: '50% 0%',
					transform: `rotateX(${capa}deg)`,
					opacity: 1 - lin(capa, 110, 150),
					borderRadius: 16,
					background: 'linear-gradient(160deg, #2b1f3d 0%, #140e20 100%)',
					boxShadow: '0 30px 60px rgba(0,0,0,0.55), inset 0 0 0 2px rgba(255,255,255,0.08)',
					backfaceVisibility: 'hidden',
				}}
			>
				<div style={{position: 'absolute', top: 0, bottom: 0, right: 62, width: 26, background: 'linear-gradient(90deg, #ff6a1f, #ff9a4d)', boxShadow: '0 0 18px rgba(255,110,40,0.6)'}} />
				<div style={{position: 'absolute', left: 40, top: 120, fontFamily: MONO, fontWeight: 800, fontSize: 40, letterSpacing: '0.3em', color: '#ffb27a'}}>AGENDA</div>
				<div style={{position: 'absolute', left: 40, top: 176, width: 150, height: 3, background: 'rgba(255,178,122,0.6)'}} />
			</div>
			{/* espiral em cima */}
			{Array.from({length: 9}, (_, k) => (
				<div
					key={k}
					style={{
						position: 'absolute',
						left: 36 + k * 41,
						top: -16,
						width: 18,
						height: 34,
						borderRadius: 9,
						border: '4px solid #cfd3dc',
						boxShadow: '0 2px 4px rgba(0,0,0,0.5)',
					}}
				/>
			))}
		</div>
	);
};

export const Gancho: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const tFim = ta(e.fim_idx);
	if (t > tFim) return null;
	const tEle = ta(e.ele);

	// carro: entra pela esquerda (ja no 1o quadro), para; no "Ele" sai pela esquerda
	const entra = saiRapido(lin(t, 0, 0.55));
	const sai = Math.pow(lin(t, tEle, tEle + 0.38), 2);
	const carroX = -200 + 490 * entra - 900 * sai; // ja aparece a frente do carro no 1o quadro
	const vel = (1 - entra) + sai; // rastros de velocidade
	const carga = lin(t, ta(e.eletrico), ta(e.eletrico) + 0.3);
	const badge = mola(t, ta(e.eletrico), {damping: 12, stiffness: 220, mass: 0.5});
	const estrada = saiRapido(lin(t, 0, 0.3));

	return (
		<AbsoluteFill>
			{/* estrada */}
			<div
				style={{
					position: 'absolute',
					left: 60,
					width: 960,
					top: ESTRADA_Y,
					height: 4,
					transform: `scaleX(${estrada})`,
					transformOrigin: '0% 50%',
					background: 'linear-gradient(90deg, rgba(255,140,60,0), #ffb27a 25%, #fff 50%, #ffb27a 75%, rgba(255,140,60,0))',
					boxShadow: '0 0 30px 6px rgba(255,110,40,0.45)',
					opacity: 1 - lin(t, tEle, tEle + 0.3),
				}}
			/>
			{/* rastros de velocidade atras do carro */}
			{vel > 0.02 &&
				[0, 1, 2, 3, 4].map((k) => (
					<div
						key={k}
						style={{
							position: 'absolute',
							left: carroX - CARRO_L / 2 - 240 - k * 40,
							top: ESTRADA_Y - CARRO_A + 40 + k * 32,
							width: 220 + 60 * (k % 2),
							height: 4,
							borderRadius: 2,
							background: 'linear-gradient(90deg, rgba(255,178,122,0), rgba(255,220,190,0.9))',
							opacity: Math.min(1, vel * 1.5) * 0.8,
						}}
					/>
				))}
			{/* carro eletrico */}
			<div style={{position: 'absolute', left: carroX - CARRO_L / 2, top: ESTRADA_Y - CARRO_A + 2}}>
				<CarroEletrico larg={CARRO_L} carga={carga} />
			</div>
			{/* selo de bateria carregando */}
			{badge > 0 && sai < 0.5 && (
				<div
					style={{
						position: 'absolute',
						left: carroX - 100,
						top: ESTRADA_Y - CARRO_A - 120,
						transform: `scale(${1.25 * (0.4 + 0.6 * badge)})`,
						opacity: clamp01(badge * 3) * (1 - sai * 2),
						display: 'flex',
						alignItems: 'center',
						gap: 12,
						padding: '12px 18px',
						borderRadius: 18,
						background: 'rgba(12,8,22,0.7)',
						border: '2px solid rgba(255,178,122,0.8)',
						boxShadow: '0 0 30px rgba(255,110,40,0.5)',
					}}
				>
					<div style={{position: 'relative', width: 110, height: 52, borderRadius: 10, border: '4px solid #fff', padding: 5, display: 'flex', gap: 5}}>
						{[0, 1, 2].map((k) => (
							<div
								key={k}
								style={{
									flex: 1,
									borderRadius: 4,
									background: lin(t, ta(e.eletrico) + k * 0.1, ta(e.eletrico) + k * 0.1 + 0.05) > 0.5 ? 'linear-gradient(180deg, #ffd25a, #ff8a3d)' : 'rgba(255,255,255,0.12)',
									boxShadow: lin(t, ta(e.eletrico) + k * 0.1, ta(e.eletrico) + k * 0.1 + 0.05) > 0.5 ? '0 0 12px #ffb02e' : 'none',
								}}
							/>
						))}
						<div style={{position: 'absolute', right: -12, top: 14, width: 8, height: 16, borderRadius: 2, background: '#fff'}} />
					</div>
					<svg width={34} height={46} viewBox="0 0 100 100">
						<path d="M56 6 L22 56 L46 56 L40 94 L78 40 L54 40 Z" fill="#ffd25a" style={{filter: 'drop-shadow(0 0 8px #ffb02e)'}} />
					</svg>
				</div>
			)}
			<Agenda e={e} t={t} />
		</AbsoluteFill>
	);
};
