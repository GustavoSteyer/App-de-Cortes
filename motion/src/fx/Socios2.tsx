import React from 'react';
import {useCurrentFrame} from 'remotion';
import {ARCHIVO} from '../fontes';
import {cabe, Bruto, clamp01, FPS, lin, mola, Som, suave, ta, tfim} from '../tempo';
import {AMARELO, Boneco, BRANCO, CINZA, LARANJA, Moldura, sombra, str, Texto, tOpc, VERMELHO} from './Economia';

// EFEITOS NOVOS 2 de 02/12/2026 (episódio 2 de finanças): versões novas dos 3 formatos que mais se repetiam. Ele aprovou: "aprovo os 3".
// Usam os MESMOS campos de antes (trocar só o "tipo" no efeitos.json):
//   trilha -> (campos do "degraus") trilha horizontal com marcos; o bonequinho corre de um marco para o outro e o último tem bandeira.
//             {"tipo":"trilha","idx","rotulo","itens":[{"idx","texto"}] (2 a 4),"fim_idx"}
//   duelo  -> (campos da "balanca") dois cartões frente a frente; no "pesa_idx" o escolhido ("pesa": esq|dir) cresce aceso e o outro apaga.
//             {"tipo":"duelo","idx","rotulo","esq":{"idx","rotulo"},"dir":{"idx","rotulo"},"pesa","pesa_idx","texto":{"idx","texto"},"fim_idx"}
//   postit -> (campos do "mandato") quadro com post-its colados um por vez; "cor": bom (aceso) | ruim (vermelho) | neutro (amarelo).
//             {"tipo":"postit","idx","rotulo","anos":[{"idx","rotulo","cor"}] (até 4),"fim_idx"}
const lista = (v: unknown): Bruto[] => (Array.isArray(v) ? (v as Bruto[]) : []);

// ================================================================ TRILHA
const tempoTri = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	const itens = lista(e.itens)
		.slice(0, 4)
		.map((x, k) => ({t: Math.max(tOpc(x.idx), ini + 0.25 * k), texto: str(x.texto ?? x.rotulo)}));
	return {ini, itens, fim: tfim(e.fim_idx)};
};

export const sonsTrilha = (e: Bruto): Som[] => {
	const fx = tempoTri(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	fx.itens.forEach((x, k) => x.t < Infinity && s.push({t: x.t + 0.3, nome: k === fx.itens.length - 1 ? 'ding' : 'clique', vol: 0.28}));
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

export const Trilha: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoTri(e);
	if (t < fx.ini || t > fx.fim + 0.35 || !fx.itens.length) return null;
	const n = fx.itens.length;
	const X0 = 170;
	const X1 = 910;
	const Y = 470;
	const px = (k: number) => (n === 1 ? 540 : X0 + ((X1 - X0) * k) / (n - 1));
	let atual = -1;
	fx.itens.forEach((x, k) => {
		if (t >= x.t) atual = k;
	});
	// bonequinho: parte do começo da trilha e corre (arco) até o marco atual
	const de = atual > 0 ? px(atual - 1) : X0 - 80;
	const para = atual >= 0 ? px(atual) : X0 - 80;
	const pr = atual >= 0 ? suave(lin(t, fx.itens[atual].t + 0.05, fx.itens[atual].t + 0.55)) : 0;
	const bx = de + (para - de) * pr;
	const by = Y - Math.sin(Math.PI * pr) * 70;
	const alcanca = atual >= 0 ? 1 : 0;
	const ate = atual < 0 ? X0 - 80 : px(atual);
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				<line x1={X0 - 80} y1={Y} x2={X1 + 40} y2={Y} stroke={CINZA} strokeWidth={8} strokeLinecap="round" strokeDasharray="2 18" />
				<line x1={X0 - 80} y1={Y} x2={ate} y2={Y} stroke={LARANJA} strokeWidth={10} strokeLinecap="round" opacity={alcanca} style={{filter: `drop-shadow(0 0 8px ${LARANJA})`}} />
				{fx.itens.map((x, k) => {
					const p = mola(t, x.t, {damping: 12, stiffness: 190, mass: 0.6});
					const aceso = k === atual;
					const feito = k < atual;
					const r = 30;
					return (
						<g key={k} transform={`translate(${px(k)},${Y}) scale(${0.55 + 0.45 * clamp01(p)})`}>
							<circle r={r + (aceso ? 6 : 0)} fill={aceso ? LARANJA : feito ? BRANCO : 'rgba(255,255,255,0.2)'} stroke="#fff" strokeWidth={5} style={aceso ? {filter: `drop-shadow(0 0 16px ${LARANJA})`} : undefined} />
							{k === n - 1 && n > 1 ? (
								<g>
									<line x1={-6} y1={-18} x2={-6} y2={16} stroke="#111" strokeWidth={5} strokeLinecap="round" />
									<path d="M -6 -18 L 18 -10 L -6 -2 Z" fill="#111" />
								</g>
							) : (
								<text y={11} textAnchor="middle" fontFamily={ARCHIVO} fontSize={32} fill="#111">
									{k + 1}
								</text>
							)}
						</g>
					);
				})}
				<Boneco x={bx} y={by + 4} s={1.15} />
			</svg>
			{fx.itens.map((x, k) => {
				const p = mola(t, x.t + 0.1, {damping: 14, stiffness: 190, mass: 0.6});
				if (p <= 0) return null;
				const acima = k % 2 === 0;
				return (
					<div
						key={k}
						style={{
							position: 'absolute',
							left: px(k) - 150,
							width: 300,
							top: acima ? Y - 235 : Y + 62,
							height: 130,
							display: 'flex',
							alignItems: acima ? 'flex-end' : 'flex-start',
							justifyContent: 'center',
							textAlign: 'center',
							fontFamily: ARCHIVO,
							fontSize: x.texto.length > 18 ? 28 : 33,
							lineHeight: 1.08,
							color: k === atual ? '#fff' : 'rgba(255,255,255,0.78)',
							textShadow: sombra,
							opacity: clamp01(p * 2),
							transform: `translateY(${(acima ? 1 : -1) * 16 * (1 - p)}px)`,
						}}
					>
						{x.texto}
					</div>
				);
			})}
		</Moldura>
	);
};

// ================================================================ DUELO
const tempoDuelo = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	return {
		ini,
		esq: {t: e.esq?.idx !== undefined ? ta(e.esq.idx) : ini + 0.2, rotulo: str(e.esq?.rotulo)},
		dir: {t: e.dir?.idx !== undefined ? ta(e.dir.idx) : ini + 0.4, rotulo: str(e.dir?.rotulo)},
		pesa: str(e.pesa, '') === 'esq' ? -1 : str(e.pesa, '') === 'dir' ? 1 : 0,
		pesaT: tOpc(e.pesa_idx),
		texto: e.texto ? {t: tOpc(e.texto.idx), texto: str(e.texto.texto)} : null,
		fim: tfim(e.fim_idx),
	};
};

export const sonsDuelo = (e: Bruto): Som[] => {
	const fx = tempoDuelo(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}, {t: fx.esq.t, nome: 'swish', vol: 0.28}, {t: fx.dir.t, nome: 'swish', vol: 0.28}];
	if (fx.pesaT < Infinity && fx.pesa !== 0) s.push({t: fx.pesaT, nome: 'baque', vol: 0.32}, {t: fx.pesaT + 0.3, nome: 'ding', vol: 0.22});
	if (fx.texto && fx.texto.t < Infinity) s.push({t: fx.texto.t, nome: 'clique', vol: 0.25});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

const Cartao: React.FC<{x: number; texto: string; p: number; ganha: number; perde: number; lado: number}> = ({x, texto, p, ganha, perde, lado}) => {
	const W = 410;
	const H = 270;
	const esc = (0.82 + 0.18 * clamp01(p)) * (1 + 0.1 * ganha - 0.06 * perde);
	return (
		<div
			style={{
				position: 'absolute',
				left: x - W / 2,
				top: 300,
				width: W,
				height: H,
				borderRadius: 30,
				padding: 24,
				boxSizing: 'border-box',
				display: 'flex',
				alignItems: 'center',
				justifyContent: 'center',
				textAlign: 'center',
				fontFamily: ARCHIVO,
				fontSize: cabe(texto, W - 60, texto.length > 18 ? 40 : 50),
				lineHeight: 1.05,
				color: '#fff',
				textShadow: sombra,
				background: ganha > 0.5 ? 'rgba(255,138,61,0.30)' : 'rgba(20,16,34,0.84)',
				border: `5px solid ${ganha > 0.5 ? LARANJA : 'rgba(255,255,255,0.45)'}`,
				boxShadow: ganha > 0.01 ? `0 0 ${50 * ganha}px ${LARANJA}` : '0 20px 40px rgba(0,0,0,0.5)',
				opacity: clamp01(p * 2) * (1 - 0.45 * perde),
				transform: `translateX(${lado * 200 * (1 - clamp01(p))}px) scale(${esc})`,
			}}
		>
			{texto}
		</div>
	);
};

export const Duelo: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoDuelo(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const pE = mola(t, fx.esq.t, {damping: 13, stiffness: 160, mass: 0.7});
	const pD = mola(t, fx.dir.t, {damping: 13, stiffness: 160, mass: 0.7});
	const g = fx.pesaT < Infinity ? suave(lin(t, fx.pesaT, fx.pesaT + 0.4)) : 0;
	const ganhaE = fx.pesa === -1 ? g : 0;
	const ganhaD = fx.pesa === 1 ? g : 0;
	const vs = clamp01(Math.min(pE, pD) * 2) * (1 - 0.7 * g);
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Cartao x={290} texto={fx.esq.rotulo} p={pE} ganha={ganhaE} perde={ganhaD} lado={-1} />
			<Cartao x={790} texto={fx.dir.rotulo} p={pD} ganha={ganhaD} perde={ganhaE} lado={1} />
			<div
				style={{
					position: 'absolute',
					left: 540 - 44,
					top: 435 - 44,
					width: 88,
					height: 88,
					borderRadius: 44,
					background: '#15111f',
					border: `4px solid ${AMARELO}`,
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					fontFamily: ARCHIVO,
					fontSize: 44,
					color: AMARELO,
					opacity: vs,
					transform: `scale(${0.7 + 0.3 * vs})`,
				}}
			>
				×
			</div>
			{fx.texto && fx.texto.t < Infinity && <Texto t={t} t0={fx.texto.t} x={540} y={690} texto={fx.texto.texto} tam={42} caixa borda={ganhaE + ganhaD > 0 ? LARANJA : VERMELHO} />}
		</Moldura>
	);
};

// ================================================================ POST-IT
const tempoPost = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	const notas = lista(e.anos)
		.slice(0, 4)
		.map((a, k) => ({t: a.idx !== undefined ? ta(a.idx) : ini + 0.3 + 0.4 * k, texto: str(a.rotulo ?? a.texto), cor: str(a.cor, 'neutro')}));
	return {ini, notas, fim: tfim(e.fim_idx)};
};

export const sonsPostit = (e: Bruto): Som[] => {
	const fx = tempoPost(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	fx.notas.forEach((x) => x.t < Infinity && s.push({t: x.t, nome: 'pagina', vol: 0.3}, {t: x.t + 0.18, nome: 'clique', vol: 0.25}));
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

const GIROS = [-4, 3, -2.5, 4.5];
export const Postit: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoPost(e);
	if (t < fx.ini || t > fx.fim + 0.35 || !fx.notas.length) return null;
	const n = fx.notas.length;
	const dois = n === 4;
	const W = dois ? 400 : n === 3 ? 310 : 400;
	const H = dois ? 200 : 300;
	const pos = (k: number) => {
		if (dois) return {x: 540 + (k % 2 === 0 ? -215 : 215), y: 270 + Math.floor(k / 2) * 225};
		const total = n * W + (n - 1) * 24;
		return {x: 540 - total / 2 + W / 2 + k * (W + 24), y: 330};
	};
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<div style={{position: 'absolute', left: 90, top: 252, width: 900, height: dois ? 443 : 363, borderRadius: 26, background: 'rgba(30,22,16,0.7)', border: '3px solid rgba(255,255,255,0.18)'}} />
			{fx.notas.map((x, k) => {
				const p = mola(t, x.t, {damping: 11, stiffness: 200, mass: 0.6});
				if (p <= 0) return null;
				const c = pos(k);
				const cor = x.cor === 'ruim' ? '#ff7a6e' : x.cor === 'bom' ? '#ff9d5c' : '#ffe27a';
				return (
					<div
						key={k}
						style={{
							position: 'absolute',
							left: c.x - W / 2,
							top: c.y - 10,
							width: W,
							height: H,
							background: cor,
							borderRadius: 8,
							boxShadow: '0 18px 30px rgba(0,0,0,0.5)',
							padding: '40px 20px 16px 20px',
							boxSizing: 'border-box',
							display: 'flex',
							alignItems: 'center',
							justifyContent: 'center',
							textAlign: 'center',
							fontFamily: ARCHIVO,
							// 03/12/2026: a letra encolhe até a MAIOR palavra caber no papel
							fontSize: Math.min(x.texto.length > 20 ? 30 : x.texto.length > 12 ? 36 : 44, Math.floor((W - 48) / (Math.max(...x.texto.split(' ').map((w) => w.length)) * 0.76))),
							lineHeight: 1.05,
							color: '#1a1410',
							opacity: clamp01(p * 3),
							transform: `rotate(${GIROS[k % 4] * (0.4 + 0.6 * clamp01(p))}deg) scale(${1.35 - 0.35 * clamp01(p)})`,
						}}
					>
						<div style={{position: 'absolute', top: 10, left: W / 2 - 13, width: 26, height: 26, borderRadius: 13, background: 'radial-gradient(circle at 35% 30%, #fff 0%, #d33 45%, #811 100%)', boxShadow: '0 3px 5px rgba(0,0,0,0.5)'}} />
						{x.texto}
					</div>
				);
			})}
		</Moldura>
	);
};
