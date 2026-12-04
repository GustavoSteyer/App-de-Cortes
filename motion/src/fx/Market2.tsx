import React from 'react';
import {random, useCurrentFrame} from 'remotion';
import {ARCHIVO} from '../fontes';
import {Bruto, clamp01, FPS, lin, mola, Som, suave, tremida} from '../tempo';
import {AMARELO, BRANCO, CINZA, LARANJA, Moeda, Moldura, num, str, Texto, tOpc, VERMELHO} from './Economia';
import {cabeL, fimE, fimSom, fora, iniE, itens, OURO_ESC, pop, Svg, VERDE_NOTA} from './Market1';

// EFEITOS NOVOS de 03/12/2026 — parte 2 (ep. 1 de finanças, podcast de mercado). Cada um DESENHA a coisa falada.
//   aviao        -> avião no meio; cada item (avião, turbina, hangar...) ganha uma etiqueta e um selo vermelho "marca"
//                   (padrão "NÃO É DELA"); no "fica" acende a rede de rotas (o que a empresa realmente tem)
//                   {"tipo":"aviao","idx","rotulo","itens":[{"idx","texto"}] (1-4),"marca","fica":{"idx","texto"},"fim_idx"}
//   jornal       -> jornal antigo (com "ano" e "manchete") entra girando; ao lado o gráfico despenca na "queda" e,
//                   na "volta", sobe de novo (quem saiu perdeu a volta)
//                   {"tipo":"jornal","idx","rotulo","ano","manchete","queda":{"idx","texto"},"volta":{"idx","texto"},"fim_idx"}
//   cesta        -> ovos (cada um com um nome) caem na MESMA cesta; no "quebra" a cesta cai e os ovos racham
//                   {"tipo":"cesta","idx","rotulo","cesta","ovos":[{"idx","texto"}] (1-3),"quebra":{"idx","texto"},"fim_idx"}
//   pizza        -> pizza de verdade cortada em fatias pelo "valor" (%); cada fatia acende e sai um pouco para fora
//                   {"tipo":"pizza","idx","rotulo","fatias":[{"idx","valor","texto"}] (1-4),"fim_idx"}
//   contracheque -> contracheque; no "desconto" aparece a linha vermelha e as moedas saem direto para o "destino"
//                   (prédio do banco) antes de chegar na pessoa
//                   {"tipo":"contracheque","idx","rotulo","salario","desconto":{"idx","texto"},"destino":{"idx","texto"},"fim_idx"}
//   processo     -> pilha de papéis do processo crescendo + calendário contando os "anos"; no "martelo" o martelo do
//                   juiz bate
//                   {"tipo":"processo","idx","rotulo","pilha","anos":{"idx","ate","sufixo"},"martelo":{"idx","texto"},"fim_idx"}

const sub = (o: Bruto | undefined) => (o && typeof o === 'object' ? {t: tOpc(o.idx), texto: str(o.texto)} : null);
const ok = (x: {t: number} | null): x is {t: number; texto: string} => !!x && x.t < Infinity;

// ================================================================ AVIÃO (nada é dela, só a rede)
const tAviao = (e: Bruto) => {
	const ini = iniE(e);
	return {ini, itens: itens(e.itens, ini, 4), marca: str(e.marca, 'NÃO É DELA'), fica: sub(e.fica), fim: fimE(e)};
};
export const sonsAviao = (e: Bruto): Som[] => {
	const fx = tAviao(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh', vol: 0.28}];
	fx.itens.forEach((i) => i.t < Infinity && s.push({t: i.t, nome: 'cartao2', vol: 0.28}, {t: i.t + 0.45, nome: 'impacto_leve', vol: 0.24}));
	if (ok(fx.fica)) s.push({t: fx.fica.t, nome: 'energia', vol: 0.28}, {t: fx.fica.t + 0.6, nome: 'brilho', vol: 0.25});
	return fimSom(s, fx.fim);
};
const POS_AV = [
	[230, 300, 430, 430],
	[850, 300, 690, 400],
	[230, 600, 470, 500],
	[850, 600, 640, 470],
];
export const Aviao: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tAviao(e);
	const voa = Math.sin(t * 2.2) * 6;
	const fica = ok(fx.fica) ? fx.fica : null;
	const rede = fica ? suave(lin(t, fica.t, fica.t + 1.2)) : 0;
	const cidades = [
		[140, 430],
		[300, 250],
		[540, 230],
		[780, 250],
		[940, 430],
		[780, 640],
		[300, 640],
	];
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				{rede > 0 &&
					cidades.map(([x, y], k) => {
						const d = `M 540 450 Q ${(540 + x) / 2} ${Math.min(y, 450) - 80} ${x} ${y}`;
						return (
							<g key={k} opacity={rede}>
								<path d={d} fill="none" stroke={LARANJA} strokeWidth={4} strokeDasharray="10 8" pathLength={100} strokeDashoffset={100 - 100 * rede} />
								<circle cx={x} cy={y} r={11 * rede} fill={LARANJA} stroke="#fff" strokeWidth={3} />
							</g>
						);
					})}
				<g transform={`translate(0,${voa}) translate(540,450) scale(${1 - 0.25 * rede}) translate(-540,-450)`}>
					<path d="M 300 440 Q 300 410 340 405 L 720 400 Q 790 402 815 430 Q 790 462 720 465 L 340 465 Q 300 462 300 440 Z" fill="#eef2f7" stroke="#fff" strokeWidth={3} />
					<path d="M 330 405 L 290 330 L 330 330 L 390 405 Z" fill="#c43a3a" />
					<path d="M 480 455 L 400 560 L 450 560 L 590 455 Z" fill="#cfd6e0" stroke="#fff" strokeWidth={2} />
					<path d="M 480 410 L 430 350 L 465 350 L 560 410 Z" fill="#b8c1cd" />
					<ellipse cx={470} cy={515} rx={38} ry={17} fill="#7d8796" stroke="#fff" strokeWidth={2} />
					<path d="M 770 410 Q 790 412 805 430 L 770 430 Z" fill="#1b2a40" />
					{Array.from({length: 11}).map((_, k) => (
						<circle key={k} cx={400 + k * 32} cy={425} r={6} fill="#1b2a40" />
					))}
					<line x1={340} x2={780} y1={448} y2={448} stroke={LARANJA} strokeWidth={6} />
				</g>
				{fx.itens.map((it, k) => {
					if (t < it.t) return null;
					const [x, y, ax, ay] = POS_AV[k];
					return <line key={k} x1={x} y1={y + 20} x2={ax} y2={ay + voa} stroke={CINZA} strokeWidth={3} strokeDasharray="6 6" opacity={clamp01(pop(t, it.t) * 2) * (1 - rede)} />;
				})}
			</Svg>
			{fx.itens.map((it, k) => {
				const [x, y] = POS_AV[k];
				if (rede > 0.5) return null;
				return (
					<React.Fragment key={k}>
						<Texto t={t} t0={it.t} x={x} y={y} texto={it.texto} tam={cabeL(it.texto, 300, 34)} caixa borda={CINZA} />
						<div style={{position: 'absolute', left: x - 150, width: 300, top: y + 24, display: 'flex', justifyContent: 'center', opacity: t >= it.t + 0.45 ? 1 : 0, transform: `rotate(-6deg) scale(${t >= it.t + 0.45 ? 1.4 - 0.4 * pop(t, it.t + 0.45) : 1})`}}>
							<div style={{fontFamily: ARCHIVO, fontSize: cabeL(fx.marca, 280, 26), color: VERMELHO, border: `4px solid ${VERMELHO}`, borderRadius: 8, padding: '2px 12px', background: 'rgba(20,0,0,0.75)', whiteSpace: 'nowrap'}}>{fx.marca}</div>
						</div>
					</React.Fragment>
				);
			})}
			{fica && <Texto t={t} t0={fica.t + 0.4} x={540} y={712} texto={fica.texto} tam={cabeL(fica.texto, 900, 48)} caixa />}
		</Moldura>
	);
};

// ================================================================ JORNAL (crash e a volta)
const tJornal = (e: Bruto) => ({ini: iniE(e), ano: str(e.ano), manchete: str(e.manchete), queda: sub(e.queda), volta: sub(e.volta), fim: fimE(e)});
export const sonsJornal = (e: Bruto): Som[] => {
	const fx = tJornal(e);
	const s: Som[] = [{t: fx.ini, nome: 'pagina', vol: 0.32}, {t: fx.ini + 0.4, nome: 'baque', vol: 0.22}];
	if (ok(fx.queda)) s.push({t: fx.queda.t, nome: 'risco', vol: 0.3}, {t: fx.queda.t + 0.9, nome: 'zero', vol: 0.22});
	if (ok(fx.volta)) s.push({t: fx.volta.t, nome: 'estica', vol: 0.28}, {t: fx.volta.t + 1.4, nome: 'brilho', vol: 0.25});
	return fimSom(s, fx.fim);
};
const quebra = (s: string, max: number) => {
	const l: string[] = [];
	s.split(/\s+/).filter(Boolean).forEach((w) => {
		if (l.length && (l[l.length - 1] + ' ' + w).length <= max) l[l.length - 1] += ' ' + w;
		else l.push(w);
	});
	return l.slice(0, 3);
};
export const Jornal: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tJornal(e);
	const ent = mola(t, fx.ini, {damping: 13, stiffness: 120, mass: 0.8});
	const linhas = quebra(fx.manchete.toUpperCase(), 11);
	const fsM = Math.min(52, Math.floor(330 / (Math.max(1, ...linhas.map((x) => x.length)) * 0.64)));
	const q = ok(fx.queda) ? suave(lin(t, fx.queda.t, fx.queda.t + 1.0)) : 0;
	const v = ok(fx.volta) ? suave(lin(t, fx.volta.t, fx.volta.t + 1.6)) : 0;
	const A = [570, 320];
	const B = [740, 600];
	const C = [1000, 270];
	const pq = [A[0] + (B[0] - A[0]) * q, A[1] + (B[1] - A[1]) * q];
	const pv = [B[0] + (C[0] - B[0]) * v, B[1] + (C[1] - B[1]) * v];
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<g transform={`translate(275,450) rotate(${-5 - (1 - ent) * 400}) scale(${0.2 + 0.8 * ent}) translate(-275,-450)`}>
					<rect x={90} y={255} width={370} height={400} fill="#efe6cf" stroke="#b9a983" strokeWidth={3} />
					<text x={275} y={300} textAnchor="middle" fontFamily="Georgia, serif" fontSize={34} fontWeight="bold" fill="#1a1a1a">
						{`DIÁRIO${fx.ano ? ' · ' + fx.ano : ''}`}
					</text>
					<line x1={110} x2={440} y1={314} y2={314} stroke="#1a1a1a" strokeWidth={3} />
					{linhas.map((l, k) => (
						<text key={k} x={275} y={370 + k * (fsM + 6)} textAnchor="middle" fontFamily={ARCHIVO} fontSize={fsM} fill="#111">
							{l}
						</text>
					))}
					{Array.from({length: 6}).map((_, k) => (
						<g key={k}>
							<rect x={110} y={545 + k * 16} width={150} height={7} fill="#9b927d" />
							<rect x={290} y={545 + k * 16} width={150} height={7} fill="#9b927d" />
						</g>
					))}
				</g>
				<line x1={555} x2={555} y1={260} y2={630} stroke={CINZA} strokeWidth={3} />
				<line x1={555} x2={1010} y1={630} y2={630} stroke={CINZA} strokeWidth={3} />
				{q > 0 && <line x1={A[0]} y1={A[1]} x2={pq[0]} y2={pq[1]} stroke={VERMELHO} strokeWidth={10} strokeLinecap="round" />}
				{v > 0 && <line x1={B[0]} y1={B[1]} x2={pv[0]} y2={pv[1]} stroke={LARANJA} strokeWidth={10} strokeLinecap="round" />}
				{v > 0 && <line x1={555} x2={1010} y1={A[1]} y2={A[1]} stroke={BRANCO} strokeWidth={2} strokeDasharray="10 8" opacity={0.6 * v} />}
				{q > 0 && <circle cx={pq[0]} cy={pq[1]} r={10} fill={VERMELHO} />}
				{v > 0 && <circle cx={pv[0]} cy={pv[1]} r={12} fill={LARANJA} stroke="#fff" strokeWidth={3} />}
			</Svg>
			{ok(fx.queda) && (!ok(fx.volta) || t < fx.volta.t) && <Texto t={t} t0={fx.queda.t + 0.6} x={540} y={712} texto={fx.queda.texto} tam={cabeL(fx.queda.texto, 900, 48)} caixa cor={VERMELHO} borda={VERMELHO} />}
			{ok(fx.volta) && <Texto t={t} t0={fx.volta.t + 0.3} x={540} y={712} texto={fx.volta.texto} tam={cabeL(fx.volta.texto, 900, 48)} caixa />}
		</Moldura>
	);
};

// ================================================================ CESTA (todos os ovos na mesma cesta)
const tCesta = (e: Bruto) => {
	const ini = iniE(e);
	return {ini, cesta: str(e.cesta), ovos: itens(e.ovos, ini, 3), quebra: sub(e.quebra), fim: fimE(e)};
};
export const sonsCesta = (e: Bruto): Som[] => {
	const fx = tCesta(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	fx.ovos.forEach((o) => o.t < Infinity && s.push({t: o.t + 0.45, nome: 'junta', vol: 0.26}));
	if (ok(fx.quebra)) s.push({t: fx.quebra.t, nome: 'baque', vol: 0.32}, {t: fx.quebra.t + 0.35, nome: 'risco', vol: 0.3});
	return fimSom(s, fx.fim);
};
const POS_OVO = [
	[450, 455],
	[630, 455],
	[540, 440],
];
const POS_ROT = [
	[200, 380],
	[880, 380],
	[540, 268],
];
export const Cesta: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tCesta(e);
	const qb = ok(fx.quebra) ? suave(lin(t, fx.quebra.t, fx.quebra.t + 0.45)) : 0;
	const tr = ok(fx.quebra) ? tremida(t, fx.quebra.t + 0.4, 12, 0.5) : {x: 0, y: 0};
	const ordem = fx.ovos.map((o, k) => ({...o, k})).sort((a, b) => (a.k === 2 ? -1 : b.k === 2 ? 1 : 0));
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<g transform={`translate(${tr.x},${tr.y + qb * 40}) rotate(${qb * 16},540,560)`}>
					<path d="M 370 470 Q 540 240 710 470" fill="none" stroke={'hsl(30,52%,35%)'} strokeWidth={16} />
					{ordem.map((o) => {
						const [x, y] = POS_OVO[o.k];
						if (t < o.t) return null;
						const c = suave(lin(t, o.t, o.t + 0.45));
						const yy = 150 + (y - 150) * c * c;
						return (
							<g key={o.k}>
								<ellipse cx={x} cy={yy} rx={46} ry={58} fill={qb > 0.6 ? '#f2d9c4' : '#fbf3e4'} stroke="#d8c6a8" strokeWidth={3} />
								{qb > 0.6 && <path d={`M ${x - 40} ${yy - 6} L ${x - 18} ${yy - 22} L ${x - 4} ${yy - 2} L ${x + 14} ${yy - 24} L ${x + 40} ${yy - 4}`} fill="none" stroke={VERMELHO} strokeWidth={5} />}
							</g>
						);
					})}
					<path d="M 345 470 L 735 470 L 700 620 Q 540 650 380 620 Z" fill={'hsl(30,45%,45%)'} stroke={'hsl(28,54%,27%)'} strokeWidth={5} />
					{[500, 540, 580].map((y) => (
						<path key={y} d={`M ${355 + (y - 470) * 0.23} ${y} Q 540 ${y + 18} ${725 - (y - 470) * 0.23} ${y}`} fill="none" stroke={'hsl(28,54%,27%)'} strokeWidth={4} opacity={0.7} />
					))}
					<rect x={340} y={458} width={400} height={22} rx={10} fill={'hsl(30,52%,35%)'} />
				</g>
				{qb > 0.6 &&
					fx.ovos.map((o, k) => {
						const [x] = POS_OVO[k];
						const sp = suave(lin(t, fx.quebra!.t + 0.4, fx.quebra!.t + 1.2));
						return <ellipse key={k} cx={x + 20 + k * 10} cy={655} rx={30 + 40 * sp} ry={8 + 6 * sp} fill={AMARELO} opacity={0.85} />;
					})}
				{fx.ovos.map((o, k) => {
					if (t < o.t + 0.45 || qb > 0.6) return null;
					const [lx, ly] = POS_ROT[k];
					const [x, y] = POS_OVO[k];
					return <line key={k} x1={lx} y1={ly + 10} x2={x} y2={y - 40} stroke={CINZA} strokeWidth={3} strokeDasharray="6 6" />;
				})}
			</Svg>
			{fx.cesta && <Texto t={t} t0={fx.ini + 0.2} x={540 + tr.x} y={585 + qb * 50} texto={fx.cesta} tam={cabeL(fx.cesta, 300, 42)} cor="#fff" />}
			{fx.ovos.map((o, k) => {
				const [lx, ly] = POS_ROT[k];
				return <Texto key={k} t={t} t0={o.t + 0.35} x={lx} y={ly} texto={o.texto} tam={cabeL(o.texto, 260, 34)} caixa cor={qb > 0.6 ? VERMELHO : '#fff'} borda={qb > 0.6 ? VERMELHO : LARANJA} />;
			})}
			{ok(fx.quebra) && <Texto t={t} t0={fx.quebra.t + 0.5} x={540} y={712} texto={fx.quebra.texto} tam={cabeL(fx.quebra.texto, 900, 48)} caixa cor={VERMELHO} borda={VERMELHO} />}
		</Moldura>
	);
};

// ================================================================ PIZZA (divisão em %)
const CORES_PIZZA = [LARANJA, '#4fc3ff', AMARELO, '#ff6fae'];
const tPizza = (e: Bruto) => {
	const ini = iniE(e);
	const f = itens(e.fatias, ini, 4).map((x) => ({...x, valor: Math.max(1, num(x.x.valor, 25))}));
	return {ini, fatias: f, fim: fimE(e)};
};
export const sonsPizza = (e: Bruto): Som[] => {
	const fx = tPizza(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	fx.fatias.forEach((f) => f.t < Infinity && s.push({t: f.t, nome: 'deslize', vol: 0.28}, {t: f.t + 0.3, nome: 'cartao2', vol: 0.22}));
	return fimSom(s, fx.fim);
};
const ponto = (cx: number, cy: number, r: number, a: number) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
export const Pizza: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tPizza(e);
	const CX = 540;
	const CY = 455;
	const R = 205;
	const tot = fx.fatias.reduce((a, f) => a + f.valor, 0) || 1;
	let a0 = -Math.PI / 2;
	const fat = fx.fatias.map((f, k) => {
		const a1 = a0 + (f.valor / tot) * Math.PI * 2;
		const r = {...f, a0, a1, mid: (a0 + a1) / 2, k};
		a0 = a1;
		return r;
	});
	const ent = mola(t, fx.ini, {damping: 14, stiffness: 130, mass: 0.8});
	const peps = Array.from({length: 14}).map((_, k) => {
		const a = random(`pa${k}`) * Math.PI * 2;
		const d = 40 + random(`pd${k}`) * (R - 75);
		return ponto(CX, CY, d, a);
	});
	const fatia = (f: (typeof fat)[number], r: number) => {
		const [x0, y0] = ponto(0, 0, r, f.a0);
		const [x1, y1] = ponto(0, 0, r, f.a1);
		const big = f.a1 - f.a0 > Math.PI ? 1 : 0;
		return `M 0 0 L ${x0} ${y0} A ${r} ${r} 0 ${big} 1 ${x1} ${y1} Z`;
	};
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<ellipse cx={CX} cy={CY + R + 22} rx={R * 0.9} ry={20} fill="rgba(0,0,0,0.45)" />
				<g transform={`translate(${CX},${CY}) scale(${0.5 + 0.5 * ent}) rotate(${(1 - ent) * -90}) translate(${-CX},${-CY})`}>
					<circle cx={CX} cy={CY} r={R + 18} fill={'hsl(33,57%,51%)'} stroke={'hsl(30,62%,33%)'} strokeWidth={4} />
					<circle cx={CX} cy={CY} r={R} fill={'hsl(46,90%,63%)'} />
					{peps.map(([x, y], k) => (
						<circle key={k} cx={x} cy={y} r={17} fill="#b8332a" stroke="#8a1f18" strokeWidth={2} />
					))}
					{fat.map((f) => {
						if (t < f.t) return null;
						const p = pop(t, f.t);
						const [dx, dy] = ponto(0, 0, 24 * p, f.mid);
						return (
							<g key={f.k} transform={`translate(${CX + dx},${CY + dy})`}>
								<path d={fatia(f, R + 18)} fill={CORES_PIZZA[f.k]} opacity={0.2 * clamp01(p * 2)} />
								<path d={fatia(f, R + 18)} fill="none" stroke={CORES_PIZZA[f.k]} strokeWidth={7} opacity={clamp01(p * 2)} />
							</g>
						);
					})}
					{fat.length > 1 &&
						fat.map((f) => {
							if (t < f.t) return null;
							const [x, y] = ponto(CX, CY, R + 18, f.a0);
							return <line key={`c${f.k}`} x1={CX} y1={CY} x2={x} y2={y} stroke={'hsl(34,70%,21%)'} strokeWidth={5} />;
						})}
				</g>
			</Svg>
			{fat.map((f) => {
				const [x, y] = ponto(CX, CY, R * 0.5, f.mid);
				const tx = f.texto;
				return (
					<React.Fragment key={f.k}>
						<Texto t={t} t0={f.t + 0.15} x={x} y={y + 4} texto={`${f.valor}%`} tam={60} cor="#fff" />
						{tx && <Texto t={t} t0={f.t + 0.35} x={x} y={y + 62} texto={tx} tam={cabeL(tx, 190, 30)} caixa borda={CORES_PIZZA[f.k]} />}
					</React.Fragment>
				);
			})}
		</Moldura>
	);
};

// ================================================================ CONTRACHEQUE (parcela sai direto para o banco)
const tCheque = (e: Bruto) => ({ini: iniE(e), salario: str(e.salario, 'SALÁRIO'), desconto: sub(e.desconto), destino: sub(e.destino), fim: fimE(e)});
export const sonsContracheque = (e: Bruto): Som[] => {
	const fx = tCheque(e);
	const s: Som[] = [{t: fx.ini, nome: 'pagina', vol: 0.3}];
	if (ok(fx.desconto)) s.push({t: fx.desconto.t, nome: 'escrever', vol: 0.28});
	if (ok(fx.destino)) for (let k = 0; k < 4; k++) s.push({t: fx.destino.t + 0.3 + k * 0.35, nome: 'cartao1', vol: 0.18});
	return fimSom(s, fx.fim);
};
export const Contracheque: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tCheque(e);
	const ent = mola(t, fx.ini, {damping: 13, stiffness: 140, mass: 0.7});
	const tD = ok(fx.desconto) ? fx.desconto.t : Infinity;
	const tB = ok(fx.destino) ? fx.destino.t : tD < Infinity ? tD + 0.8 : Infinity;
	const banco = tB < Infinity ? pop(t, tB) : 0;
	const moedas: React.ReactNode[] = [];
	if (t >= tB + 0.2) {
		for (let k = 0; k < 14; k++) {
			const t0 = tB + 0.2 + k * 0.32;
			const p = lin(t, t0, t0 + 0.8);
			if (p <= 0 || p >= 1) continue;
			const x = 470 + (830 - 470) * p;
			const y = 485 - Math.sin(p * Math.PI) * 120 + (560 - 485) * p;
			moedas.push(<Moeda key={k} x={x} y={y} r={20} />);
		}
	}
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<g transform={`translate(${-(1 - ent) * 300},0)`} opacity={clamp01(ent * 2)}>
					<rect x={110} y={255} width={380} height={420} rx={10} fill="#f7f7f2" stroke="#c9c9bf" strokeWidth={3} />
					<rect x={110} y={255} width={380} height={64} rx={10} fill="#2d3a55" />
					<text x={300} y={298} textAnchor="middle" fontFamily={ARCHIVO} fontSize={32} fill="#fff">
						CONTRACHEQUE
					</text>
					<text x={135} y={364} fontFamily={ARCHIVO} fontSize={cabeL(fx.salario, 190, 26)} fill="#2d3a55">
						{fx.salario}
					</text>
					{[350, 395].map((y, k) => (
						<g key={y}>
							{k > 0 && <rect x={135} y={y} width={180} height={14} rx={4} fill="#b9b9b0" />}
							<rect x={355} y={y} width={110} height={14} rx={4} fill={k === 0 ? VERDE_NOTA : '#b9b9b0'} />
						</g>
					))}
					{[560, 600, 640].map((y) => (
						<rect key={y} x={135} y={y} width={330} height={12} rx={4} fill="#dcdcd4" />
					))}
				</g>
				{banco > 0 && (
					<g transform={`translate(840,470) scale(${banco}) translate(-840,-470)`}>
						<path d="M 700 380 L 840 300 L 980 380 Z" fill="#cfd6e0" stroke="#fff" strokeWidth={3} />
						{[730, 790, 850, 910].map((x) => (
							<rect key={x} x={x} y={395} width={26} height={170} fill="#e6eaf0" />
						))}
						<rect x={700} y={380} width={280} height={16} fill="#b8c1cd" />
						<rect x={690} y={565} width={300} height={22} fill="#b8c1cd" />
					</g>
				)}
				{moedas}
			</Svg>
			{ok(fx.desconto) && <Texto t={t} t0={tD} x={300} y={500} texto={fx.desconto.texto} tam={cabeL(fx.desconto.texto, 320, 32)} caixa cor={VERMELHO} borda={VERMELHO} />}
			{ok(fx.destino) && <Texto t={t} t0={tB + 0.15} x={840} y={290} texto={fx.destino.texto} tam={cabeL(fx.destino.texto, 300, 38)} caixa />}
			{ok(fx.destino) && <Texto t={t} t0={tB + 0.15} x={840} y={520} texto="$" tam={70} cor={OURO_ESC} />}
		</Moldura>
	);
};

// ================================================================ PROCESSO (papelada, anos e martelo)
const tProc = (e: Bruto) => ({
	ini: iniE(e),
	pilha: str(e.pilha),
	anos: e.anos && typeof e.anos === 'object' ? {t: tOpc(e.anos.idx), ate: num(e.anos.ate, 0), suf: str(e.anos.sufixo, ' ANOS')} : null,
	martelo: sub(e.martelo),
	fim: fimE(e),
});
export const sonsProcesso = (e: Bruto): Som[] => {
	const fx = tProc(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	for (let k = 0; k < 6; k++) s.push({t: fx.ini + 0.3 + k * 0.35, nome: 'pagina', vol: 0.16});
	if (fx.anos && fx.anos.t < Infinity) s.push({t: fx.anos.t, nome: 'rebobinar', vol: 0.2});
	if (ok(fx.martelo)) s.push({t: fx.martelo.t + 0.25, nome: 'baque', vol: 0.36}, {t: fx.martelo.t + 0.3, nome: 'impacto_leve', vol: 0.25});
	return fimSom(s, fx.fim);
};
export const Processo: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tProc(e);
	const tA = fx.anos?.t ?? Infinity;
	const tM = ok(fx.martelo) ? fx.martelo.t : Infinity;
	const fimCresce = tA < Infinity ? tA + 2.5 : fx.ini + 2.5;
	const N = Math.round(4 + 22 * suave(lin(t, fx.ini + 0.2, fimCresce)));
	const BASE = 650;
	const ano = fx.anos ? Math.round(fx.anos.ate * suave(lin(t, tA, tA + 2.2))) : 0;
	const bate = tM < Infinity ? lin(t, tM, tM + 0.25) : 0;
	const angM = tM < Infinity ? (t < tM + 0.25 ? -50 + 50 * bate * bate : -50 * (1 - mola(t, tM + 0.6, {damping: 16, stiffness: 120, mass: 0.8})) * 0.6) : -50;
	const tr = tM < Infinity ? tremida(t, tM + 0.25, 10, 0.35) : {x: 0, y: 0};
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<g transform={`translate(${tr.x},${tr.y})`}>
					{Array.from({length: N}).map((_, k) => (
						<rect key={k} x={300 + (random(`px${k}`) - 0.5) * 18} y={BASE - (k + 1) * 11} width={250} height={11} fill={k % 4 === 3 ? '#e8d9a8' : '#f2f2ec'} stroke="#a9a99c" strokeWidth={1.5} transform={`rotate(${(random(`pr${k}`) - 0.5) * 4},425,${BASE - k * 11})`} />
					))}
					<rect x={280} y={BASE} width={290} height={14} rx={4} fill="#5e4630" />
				</g>
				{fx.anos && tA < Infinity && t >= tA && (
					<g opacity={clamp01(pop(t, tA) * 2)}>
						<rect x={680} y={250} width={240} height={200} rx={16} fill="#f7f7f2" stroke="#fff" strokeWidth={3} />
						<rect x={680} y={250} width={240} height={56} rx={16} fill={VERMELHO} />
						<circle cx={730} cy={250} r={9} fill="#333" />
						<circle cx={870} cy={250} r={9} fill="#333" />
						{t < tA + 2.2 && <rect x={690} y={310 + ((t * 6) % 1) * 120} width={220} height={6} fill="#ccc" opacity={0.7} />}
					</g>
				)}
				{tM < Infinity && t >= tM - 0.1 && (
					<g opacity={clamp01((t - tM + 0.1) * 6)}>
						<rect x={720} y={600} width={200} height={40} rx={8} fill={'hsl(27,40%,30%)'} stroke={'hsl(28,44%,17%)'} strokeWidth={3} />
						<g transform={`rotate(${angM},960,560)`}>
							<rect x={780} y={548} width={180} height={22} rx={8} fill={'hsl(30,52%,35%)'} />
							<rect x={740} y={500} width={70} height={110} rx={14} fill={'hsl(30,45%,45%)'} stroke={'hsl(29,59%,23%)'} strokeWidth={4} />
						</g>
					</g>
				)}
			</Svg>
			{fx.pilha && <Texto t={t} t0={fx.ini + 0.3} x={425} y={295} texto={fx.pilha} tam={cabeL(fx.pilha, 300, 38)} caixa borda={CINZA} />}
			{fx.anos && tA < Infinity && <Texto t={t} t0={tA} x={800} y={425} texto={`${ano}${fx.anos.suf}`} tam={cabeL(`${fx.anos.ate}${fx.anos.suf}`, 220, 50)} cor="#222" />}
			{ok(fx.martelo) && <Texto t={t} t0={tM + 0.3} x={540} y={712} texto={fx.martelo.texto} tam={cabeL(fx.martelo.texto, 900, 48)} caixa cor={VERMELHO} borda={VERMELHO} />}
		</Moldura>
	);
};
