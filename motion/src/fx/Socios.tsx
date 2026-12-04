import React from 'react';
import {random, useCurrentFrame} from 'remotion';
import {ARCHIVO, MONO} from '../fontes';
import {cabe, Bruto, clamp01, FPS, lin, mola, Som, suave, ta, tfim} from '../tempo';
import {AMARELO, Boneco, BRANCO, CINZA, LARANJA, Moeda, Moldura, num, sombra, str, Texto, tOpc, VERMELHO} from './Economia';

// EFEITOS NOVOS de 02/12/2026 (episódio 2 de finanças: Os Sócios com o Primo Pobre e a Nathalia Arcuri). Ele aprovou: "pode usar todos".
// Cada um MOSTRA a coisa acontecendo. Destaque em LARANJA (#ff8a3d): nos cortes de finanças vira verde sozinho.
// Todo texto vem do efeitos.json (nunca escrever o que a pessoa não disse).
//
//   degraus   -> escada de 2 a 4 degraus que sobem um por vez (na palavra de cada um), com o bonequinho pulando
//                para o degrau novo; o último fica aceso.
//                {"tipo":"degraus","idx","rotulo","itens":[{"idx","texto"}],"fim_idx"}
//   bolo      -> bolo de andares: cada andar cai em cima do outro na palavra dele, com a etiqueta ao lado;
//                "topo_idx" = velinha acesa + texto grande embaixo.
//                {"tipo":"bolo","idx","rotulo","andares":[{"idx","texto"}],"topo_idx","topo_texto","fim_idx"}
//   carrinho  -> carrinho de mercado; cada item cai dentro e a etiqueta dele entra na lista ao lado com a variação
//                ("+15%" vermelho, "-5%" aceso); "total" = caixa embaixo.
//                {"tipo":"carrinho","idx","rotulo","itens":[{"idx","texto","variacao","icone":"ovo|alface|carne|garrafa|caixa"}],
//                 "total":{"idx","texto"},"fim_idx"}
//   agenda    -> folhinha de parede: os dias vão sendo ocupados e as folhas viram mês a mês até o ano "ate"
//                (chega no "ate_idx"); "texto" = caixa embaixo.
//                {"tipo":"agenda","idx","rotulo","de":2026,"ate":2028,"ate_idx","texto":{"idx","texto"},"fim_idx"}
//   labirinto -> labirinto visto de cima; a bolinha ("peca_texto") anda perdida e volta dos becos; no "saida_idx"
//                o caminho certo acende e ela corre até a saída ("saida_texto").
//                {"tipo":"labirinto","idx","rotulo","peca_texto","saida_idx","saida_texto","fim_idx"}
//   sorteio   -> globo de loteria girando com as bolinhas; elas saem uma a uma para as 6 casas do bilhete;
//                "chance" = caixa embaixo.
//                {"tipo":"sorteio","idx","rotulo","numeros":[..],"saem_idx","chance":{"idx","texto"},"fim_idx"}
//   broto     -> terra vista de lado: embaixo a raiz cresce e o contador passa os meses, em cima NADA; no "sobe_idx"
//                o bambu dispara para cima ("sobe_texto").
//                {"tipo":"broto","idx","rotulo","ate":24,"ate_idx","unidade":"MÊS","sobe_idx","sobe_texto","fim_idx"}
//   corrente  -> bonequinho preso por corrente a uma bola de ferro ("bola_texto"); contador de anos ("anos");
//                no "quebra_idx" a corrente arrebenta e ele pula ("quebra_texto").
//                {"tipo":"corrente","idx","rotulo","bola_texto","anos":{"idx","ate","sufixo"},"quebra_idx","quebra_texto","fim_idx"}
// Área dos efeitos: x 40-1040, conteúdo entre y~230 e ~720 (o rótulo fica em y 186).

const VERDE_OK = LARANJA; // "bom" (vira verde nos cortes de finanças)
const lista = (v: unknown): Bruto[] => (Array.isArray(v) ? (v as Bruto[]) : []);

// ================================================================ DEGRAUS (escada de prioridades)
const tempoDeg = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	const itens = lista(e.itens).slice(0, 4).map((x, k) => ({t: Math.max(tOpc(x.idx), ini + 0.15 * k), texto: str(x.texto)}));
	return {ini, itens, fim: tfim(e.fim_idx)};
};

export const sonsDegraus = (e: Bruto): Som[] => {
	const fx = tempoDeg(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	fx.itens.forEach((x, k) => {
		if (x.t < Infinity) s.push({t: x.t, nome: 'junta', vol: 0.28}, {t: x.t + 0.35, nome: k === fx.itens.length - 1 ? 'ding' : 'clique', vol: 0.25});
	});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

export const Degraus: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoDeg(e);
	if (t < fx.ini || t > fx.fim + 0.35 || !fx.itens.length) return null;
	const n = fx.itens.length;
	const BASE = 690;
	const LARG = Math.min(260, 820 / n);
	const X0 = 540 - (LARG * n) / 2;
	const ALT = (k: number) => (n > 1 ? 150 + (k * 200) / (n - 1) : 170);
	// degrau atual = o último que já entrou
	let atual = -1;
	fx.itens.forEach((x, k) => {
		if (t >= x.t) atual = k;
	});
	// posição do bonequinho: pula do degrau anterior para o atual (arco)
	const topo = (k: number) => ({x: X0 + LARG * k + LARG / 2, y: BASE - ALT(k)});
	let bx = X0 - 60;
	let by = BASE;
	if (atual >= 0) {
		const de = atual > 0 ? topo(atual - 1) : {x: X0 - 60, y: BASE};
		const para = topo(atual);
		const p = suave(lin(t, fx.itens[atual].t + 0.1, fx.itens[atual].t + 0.55));
		bx = de.x + (para.x - de.x) * p;
		by = de.y + (para.y - de.y) * p - Math.sin(Math.PI * p) * 90;
	}
	const andando = atual < 0 ? t * 9 : 0;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				<line x1={X0 - 120} y1={BASE} x2={X0 + LARG * n + 40} y2={BASE} stroke={CINZA} strokeWidth={4} strokeLinecap="round" />
				{fx.itens.map((x, k) => {
					const p = mola(t, x.t, {damping: 14, stiffness: 160, mass: 0.7});
					if (p <= 0) return null;
					const h = ALT(k) * clamp01(p);
					const aceso = k === atual;
					const passou = k < atual;
					return (
						<g key={k}>
							<rect
								x={X0 + LARG * k + 6}
								y={BASE - h}
								width={LARG - 12}
								height={h}
								rx={14}
								fill={aceso ? 'rgba(255,138,61,0.28)' : 'rgba(255,255,255,0.1)'}
								stroke={aceso ? LARANJA : passou ? BRANCO : CINZA}
								strokeWidth={aceso ? 5 : 3}
								style={aceso ? {filter: `drop-shadow(0 0 18px ${LARANJA})`} : undefined}
							/>
							<circle cx={X0 + LARG * k + LARG / 2} cy={BASE - h + 44} r={26} fill={aceso ? LARANJA : passou ? BRANCO : CINZA} />
							<text x={X0 + LARG * k + LARG / 2} y={BASE - h + 55} textAnchor="middle" fontFamily={ARCHIVO} fontSize={30} fill="#111">
								{k + 1}
							</text>
						</g>
					);
				})}
				<Boneco x={bx} y={by} s={1.05} cor={atual >= 0 ? '#fff' : BRANCO} passo={andando} />
			</svg>
			{fx.itens.map((x, k) => {
				const p = mola(t, x.t + 0.15, {damping: 14, stiffness: 190, mass: 0.6});
				if (p <= 0) return null;
				const h = ALT(k);
				return (
					<div
						key={k}
						style={{
							position: 'absolute',
							left: X0 + LARG * k + 10,
							width: LARG - 20,
							top: BASE - h + 84,
							display: 'flex',
							justifyContent: 'center',
							textAlign: 'center',
							fontFamily: ARCHIVO,
							fontSize: cabe(x.texto, LARG - 30, n > 3 ? 24 : 28),
							lineHeight: 1.1,
							color: k === atual ? '#fff' : 'rgba(255,255,255,0.8)',
							textShadow: sombra,
							opacity: clamp01(p * 2),
							transform: `scale(${0.7 + 0.3 * p})`,
						}}
					>
						{x.texto}
					</div>
				);
			})}
		</Moldura>
	);
};

// ================================================================ BOLO (bolo de andares: a história crescendo)
const tempoBolo = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	const andares = lista(e.andares).slice(0, 4).map((x, k) => ({t: Math.max(tOpc(x.idx), ini + 0.2 * k), texto: str(x.texto)}));
	return {ini, andares, topo: tOpc(e.topo_idx), topoTexto: str(e.topo_texto), fim: tfim(e.fim_idx)};
};

export const sonsBolo = (e: Bruto): Som[] => {
	const fx = tempoBolo(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	fx.andares.forEach((x) => x.t < Infinity && s.push({t: x.t + 0.25, nome: 'baque', vol: 0.3}));
	if (fx.topo < Infinity) s.push({t: fx.topo, nome: 'brilho', vol: 0.3}, {t: fx.topo + 0.4, nome: 'sucesso', vol: 0.25});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

const CORES_BOLO = [
	{massa: '#f3dfc0', cobertura: '#ff7aa8'},
	{massa: '#7a4630', cobertura: '#f7efe2'},
	{massa: '#f3dfc0', cobertura: '#ffb347'},
	{massa: '#7a4630', cobertura: '#ff7aa8'},
];

export const Bolo: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoBolo(e);
	if (t < fx.ini || t > fx.fim + 0.35 || !fx.andares.length) return null;
	const CX = 360;
	const PRATO = 600;
	const H = 72;
	const larg = (k: number) => 460 - k * 95;
	const pTopo = mola(t, fx.topo, {damping: 12, stiffness: 170, mass: 0.6});
	const nAnd = fx.andares.length;
	const topoY = PRATO - nAnd * H;
	const chama = 1 + 0.12 * Math.sin(t * 22) + 0.06 * Math.sin(t * 37);
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				{/* prato */}
				<ellipse cx={CX} cy={PRATO + 14} rx={300} ry={30} fill="rgba(255,255,255,0.18)" stroke={BRANCO} strokeWidth={3} />
				{fx.andares.map((x, k) => {
					if (t < x.t) return null;
					// cai de cima e quica
					const p = mola(t, x.t, {damping: 11, stiffness: 150, mass: 0.7});
					const w = larg(k);
					const yFinal = PRATO - (k + 1) * H;
					const y = yFinal - (1 - p) * 320;
					const c = CORES_BOLO[k % CORES_BOLO.length];
					const gotas = [0.12, 0.3, 0.52, 0.7, 0.88];
					return (
						<g key={k} opacity={clamp01(p * 3)} style={{filter: 'drop-shadow(0 8px 14px rgba(0,0,0,0.45))'}}>
							<rect x={CX - w / 2} y={y} width={w} height={H} rx={12} fill={c.massa} />
							<rect x={CX - w / 2} y={y} width={w} height={22} rx={10} fill={c.cobertura} />
							{gotas.map((g) => (
								<ellipse key={g} cx={CX - w / 2 + w * g} cy={y + 24} rx={12} ry={14 + 8 * ((g * 7) % 1)} fill={c.cobertura} />
							))}
						</g>
					);
				})}
				{/* velinha */}
				{fx.topo < Infinity && pTopo > 0 && (
					<g transform={`translate(${CX},${topoY}) scale(${clamp01(pTopo)})`}>
						<rect x={-9} y={-70} width={18} height={70} rx={4} fill="#fff" stroke={LARANJA} strokeWidth={3} />
						<ellipse cx={0} cy={-88} rx={13 * chama} ry={22 * chama} fill={AMARELO} style={{filter: `drop-shadow(0 0 16px ${AMARELO})`}} />
						<ellipse cx={0} cy={-84} rx={6} ry={11} fill="#fff" />
					</g>
				)}
			</svg>
			{/* etiquetas dos andares (à direita, com o tracinho até o andar) */}
			{fx.andares.map((x, k) => {
				const p = mola(t, x.t + 0.3, {damping: 14, stiffness: 190, mass: 0.6});
				if (p <= 0) return null;
				const y = PRATO - (k + 1) * H + H / 2;
				const xi = CX + larg(k) / 2 + 14;
				return (
					<div key={k} style={{position: 'absolute', left: xi, top: y - 24, display: 'flex', alignItems: 'center', opacity: clamp01(p * 2)}}>
						<div style={{width: (690 - xi) * clamp01(p), height: 4, background: k === nAnd - 1 ? LARANJA : BRANCO, borderRadius: 2}} />
						<div
							style={{
								marginLeft: 12,
								fontFamily: ARCHIVO,
								fontSize: 34,
								color: k === nAnd - 1 ? LARANJA : '#fff',
								whiteSpace: 'nowrap',
								textShadow: sombra,
								transform: `translateX(${-30 * (1 - p)}px)`,
							}}
						>
							{x.texto}
						</div>
					</div>
				);
			})}
			{fx.topo < Infinity && <Texto t={t} t0={fx.topo + 0.25} x={540} y={690} texto={fx.topoTexto} tam={46} caixa />}
		</Moldura>
	);
};

// ================================================================ CARRINHO (a SUA inflação)
const ICONES = ['ovo', 'alface', 'carne', 'garrafa', 'caixa'];
const tempoCar = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	const itens = lista(e.itens)
		.slice(0, 4)
		.map((x, k) => ({t: Math.max(tOpc(x.idx), ini + 0.25 * k), texto: str(x.texto), variacao: str(x.variacao), icone: ICONES.includes(x.icone) ? String(x.icone) : ICONES[k % ICONES.length]}));
	return {ini, itens, total: tOpc(e.total?.idx), totalTexto: str(e.total?.texto), fim: tfim(e.fim_idx)};
};

export const sonsCarrinho = (e: Bruto): Som[] => {
	const fx = tempoCar(e);
	const s: Som[] = [{t: fx.ini, nome: 'deslize', vol: 0.3}];
	fx.itens.forEach((x) => x.t < Infinity && s.push({t: x.t + 0.35, nome: 'baque', vol: 0.22}, {t: x.t + 0.5, nome: 'tick_a', vol: 0.25}));
	if (fx.total < Infinity) s.push({t: fx.total, nome: 'ding', vol: 0.28});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

const Mercadoria: React.FC<{icone: string; x: number; y: number; giro?: number}> = ({icone, x, y, giro = 0}) => (
	<g transform={`translate(${x},${y}) rotate(${giro})`}>
		{icone === 'ovo' && (
			<g>
				<rect x={-48} y={-18} width={96} height={36} rx={8} fill="#c9b79a" />
				{[-30, -10, 10, 30].map((ox) => (
					<ellipse key={ox} cx={ox} cy={-22} rx={11} ry={14} fill="#fff6e8" stroke="#e5d6bd" strokeWidth={2} />
				))}
			</g>
		)}
		{icone === 'alface' && (
			<g>
				<circle cx={0} cy={0} r={36} fill="#3fae4f" />
				<circle cx={-16} cy={-8} r={22} fill="#6fd16a" />
				<circle cx={14} cy={-12} r={20} fill="#59c35b" />
				<circle cx={0} cy={8} r={16} fill="#8ee07f" />
			</g>
		)}
		{icone === 'carne' && (
			<g>
				<rect x={-46} y={-26} width={92} height={52} rx={10} fill="#eaeaea" />
				<ellipse cx={0} cy={0} rx={36} ry={18} fill="#c8414a" />
				<path d="M -20 -6 Q 0 6 22 -4" stroke="#f4d0d0" strokeWidth={5} fill="none" />
			</g>
		)}
		{icone === 'garrafa' && (
			<g>
				<rect x={-16} y={-62} width={32} height={18} rx={4} fill="#ddd" />
				<path d="M -16 -44 L 16 -44 L 26 -20 L 26 40 Q 26 48 18 48 L -18 48 Q -26 48 -26 40 L -26 -20 Z" fill="#4fc3ff" opacity={0.85} />
				<rect x={-26} y={0} width={52} height={22} fill="#fff" opacity={0.9} />
			</g>
		)}
		{icone === 'caixa' && (
			<g>
				<rect x={-34} y={-46} width={68} height={92} rx={6} fill={AMARELO} />
				<rect x={-34} y={-12} width={68} height={26} fill="#e0452f" />
			</g>
		)}
	</g>
);

export const Carrinho: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoCar(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const pE = mola(t, fx.ini, {damping: 14, stiffness: 120, mass: 0.8});
	const CX = 300 - 380 * (1 - pE);
	const CY = 520;
	const roda = t * 260;
	const dentro = (k: number) => ({x: CX - 70 + (k % 3) * 70, y: CY - 52 - Math.floor(k / 3) * 34});
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				{/* itens caindo dentro do carrinho (atrás da grade) */}
				{fx.itens.map((x, k) => {
					if (t < x.t) return null;
					const p = suave(lin(t, x.t, x.t + 0.45));
					const d = dentro(k);
					const y = d.y - 220 * (1 - p) * (1 - p);
					return (
						<g key={k} opacity={clamp01(p * 3)}>
							<Mercadoria icone={x.icone} x={d.x} y={y} giro={(1 - p) * (k % 2 ? 40 : -40)} />
						</g>
					);
				})}
				{/* carrinho */}
				<g transform={`translate(${CX},${CY})`}>
					<path d="M -190 -110 L -150 -110 L -110 60 L 120 60 L 150 -70" stroke={BRANCO} strokeWidth={8} fill="none" strokeLinejoin="round" strokeLinecap="round" />
					<path d="M -135 -70 L 160 -70 L 130 30 L -112 30 Z" fill="rgba(255,255,255,0.08)" stroke={BRANCO} strokeWidth={6} strokeLinejoin="round" />
					{[-80, -20, 40, 100].map((x) => (
						<line key={x} x1={x} y1={-70} x2={x - 6} y2={30} stroke={CINZA} strokeWidth={4} />
					))}
					<line x1={-128} y1={-20} x2={152} y2={-20} stroke={CINZA} strokeWidth={4} />
					{[-80, 100].map((x) => (
						<g key={x} transform={`translate(${x},84) rotate(${roda * (1 - pE)})`}>
							<circle r={22} fill="#1d1d24" stroke={BRANCO} strokeWidth={5} />
							<line x1={-14} y1={0} x2={14} y2={0} stroke={BRANCO} strokeWidth={4} />
						</g>
					))}
				</g>
			</svg>
			{/* lista com a variação de cada item */}
			{fx.itens.map((x, k) => {
				const p = mola(t, x.t + 0.4, {damping: 14, stiffness: 190, mass: 0.6});
				if (p <= 0) return null;
				const sobe = x.variacao.trim().startsWith('+');
				const cor = sobe ? VERMELHO : VERDE_OK;
				return (
					<div
						key={k}
						style={{
							position: 'absolute',
							left: 590,
							width: 440,
							top: 262 + k * 92,
							display: 'flex',
							alignItems: 'center',
							justifyContent: 'space-between',
							padding: '12px 22px',
							borderRadius: 16,
							background: 'rgba(12,8,22,0.82)',
							border: `3px solid ${cor}`,
							opacity: clamp01(p * 2),
							transform: `translateX(${80 * (1 - p)}px)`,
						}}
					>
						<span style={{fontFamily: ARCHIVO, fontSize: 32, color: '#fff', whiteSpace: 'nowrap'}}>{x.texto}</span>
						<span style={{fontFamily: MONO, fontWeight: 800, fontSize: 38, color: cor, whiteSpace: 'nowrap'}}>
							{x.variacao} {x.variacao ? (sobe ? '▲' : '▼') : ''}
						</span>
					</div>
				);
			})}
			{fx.total < Infinity && <Texto t={t} t0={fx.total} x={540} y={690} texto={fx.totalTexto} tam={44} caixa />}
		</Moldura>
	);
};

// ================================================================ AGENDA (agenda lotada até 2028)
const MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
const tempoAg = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	const ate = tOpc(e.ate_idx);
	return {
		ini,
		de: Math.round(num(e.de, 2026)),
		ateAno: Math.round(num(e.ate, 2028)),
		ate: ate < Infinity ? Math.max(ate, ini + 1.2) : ini + 3,
		texto: tOpc(e.texto?.idx),
		textoTxt: str(e.texto?.texto),
		fim: tfim(e.fim_idx),
	};
};

export const sonsAgenda = (e: Bruto): Som[] => {
	const fx = tempoAg(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	const n = 7;
	for (let k = 0; k < n; k++) s.push({t: fx.ini + 0.4 + ((fx.ate - fx.ini - 0.4) * k) / n, nome: 'pagina', vol: 0.22});
	s.push({t: fx.ate, nome: 'ding', vol: 0.28});
	if (fx.texto < Infinity) s.push({t: fx.texto, nome: 'clique', vol: 0.25});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

const Folha: React.FC<{mes: string; ano: number; cheio: number; x: number; y: number; giro?: number; op?: number}> = ({mes, ano, cheio, x, y, giro = 0, op = 1}) => {
	const W = 500;
	const COL = 7;
	const LIN = 5;
	const cel = (W - 40) / COL;
	const total = COL * LIN;
	const n = Math.round(total * clamp01(cheio));
	return (
		<div
			style={{
				position: 'absolute',
				left: x - W / 2,
				top: y,
				width: W,
				height: 370,
				borderRadius: 18,
				background: '#fbf8f0',
				boxShadow: '0 20px 40px rgba(0,0,0,0.5)',
				overflow: 'hidden',
				opacity: op,
				transformOrigin: '50% 0%',
				transform: `perspective(900px) rotateX(${giro}deg)`,
			}}
		>
			<div style={{height: 80, background: LARANJA, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18}}>
				<span style={{fontFamily: ARCHIVO, fontSize: 44, color: '#fff'}}>{mes}</span>
				<span style={{fontFamily: MONO, fontWeight: 800, fontSize: 44, color: '#fff'}}>{ano}</span>
			</div>
			<div style={{display: 'flex', flexWrap: 'wrap', padding: 20, gap: 0}}>
				{Array.from({length: total}).map((_, k) => (
					<div key={k} style={{width: cel, height: 50, padding: 4, boxSizing: 'border-box'}}>
						<div
							style={{
								width: '100%',
								height: '100%',
								borderRadius: 8,
								background: k < n ? 'rgba(255,138,61,0.85)' : 'rgba(0,0,0,0.06)',
								display: 'flex',
								alignItems: 'center',
								justifyContent: 'center',
								fontFamily: MONO,
								fontWeight: 800,
								fontSize: 22,
								color: k < n ? '#fff' : '#9a9384',
							}}
						>
							{k + 1 <= 31 ? k + 1 : ''}
						</div>
					</div>
				))}
			</div>
		</div>
	);
};

export const Agenda: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoAg(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const N = Math.max(1, (fx.ateAno - fx.de) * 12 + 1); // meses de JAN/de até JAN/ate
	// o 1º mês enche devagar; depois as folhas voam cada vez mais rápido (fica só o fim)
	const p = lin(t, fx.ini + 0.3, fx.ate);
	const q = Math.pow(p, 1.6) * (N - 1);
	const m = Math.min(N - 1, Math.floor(q));
	const f = q - m;
	const mes = (k: number) => ({mes: MESES[k % 12], ano: fx.de + Math.floor(k / 12)});
	const cheio = m === N - 1 ? 1 : suave(clamp01(f * 1.6));
	const vira = m < N - 1 ? suave(clamp01((f - 0.62) / 0.38)) : 0;
	const chegou = t >= fx.ate;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			{/* argola da folhinha */}
			<div style={{position: 'absolute', left: 340, top: 246, width: 400, height: 20, display: 'flex', justifyContent: 'space-around'}}>
				{[0, 1, 2, 3].map((k) => (
					<div key={k} style={{width: 14, height: 34, borderRadius: 7, background: '#cfd3da', boxShadow: '0 2px 4px rgba(0,0,0,0.6)'}} />
				))}
			</div>
			{m < N - 1 && <Folha {...mes(m + 1)} cheio={0} x={540} y={262} />}
			<Folha {...mes(m)} cheio={cheio} x={540} y={262} giro={-100 * vira} op={1 - 0.6 * vira} />
			{chegou && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 262, display: 'flex', justifyContent: 'center'}}>
					<div style={{width: 500, height: 80, boxShadow: `0 0 ${40 * mola(t, fx.ate)}px ${LARANJA}`, borderRadius: 18}} />
				</div>
			)}
			{fx.texto < Infinity && <Texto t={t} t0={fx.texto} x={540} y={690} texto={fx.textoTxt} tam={44} caixa />}
		</Moldura>
	);
};

// ================================================================ LABIRINTO (você nasce dentro de um labirinto)
const LC = 11; // colunas
const LL = 7; // linhas
const CEL = 52;
type Parede = {d: boolean; b: boolean}; // parede à direita / embaixo
const montarLabirinto = () => {
	const paredes: Parede[][] = Array.from({length: LL}, () => Array.from({length: LC}, () => ({d: true, b: true})));
	const visto = Array.from({length: LL}, () => Array(LC).fill(false));
	const ordem: [number, number][] = [];
	const pilha: [number, number][] = [[0, 0]];
	visto[0][0] = true;
	ordem.push([0, 0]);
	let s = 0;
	while (pilha.length) {
		const [l, c] = pilha[pilha.length - 1];
		const viz = (
			[
				[l - 1, c],
				[l + 1, c],
				[l, c - 1],
				[l, c + 1],
			] as [number, number][]
		).filter(([a, b]) => a >= 0 && b >= 0 && a < LL && b < LC && !visto[a][b]);
		if (!viz.length) {
			pilha.pop();
			if (pilha.length) ordem.push(pilha[pilha.length - 1]);
			continue;
		}
		const [a, b] = viz[Math.floor(random(`lab${s++}`) * viz.length)];
		if (a === l + 1) paredes[l][c].b = false;
		if (a === l - 1) paredes[a][b].b = false;
		if (b === c + 1) paredes[l][c].d = false;
		if (b === c - 1) paredes[a][b].d = false;
		visto[a][b] = true;
		pilha.push([a, b]);
		ordem.push([a, b]);
	}
	// caminho certo (0,0) -> (LL-1, LC-1)
	const aberto = (l: number, c: number, a: number, b: number) =>
		a === l + 1 ? !paredes[l][c].b : a === l - 1 ? !paredes[a][b].b : b === c + 1 ? !paredes[l][c].d : !paredes[a][b].d;
	const pai = new Map<string, [number, number] | null>([['0,0', null]]);
	const fila: [number, number][] = [[0, 0]];
	while (fila.length) {
		const [l, c] = fila.shift() as [number, number];
		if (l === LL - 1 && c === LC - 1) break;
		for (const [a, b] of [
			[l - 1, c],
			[l + 1, c],
			[l, c - 1],
			[l, c + 1],
		] as [number, number][]) {
			if (a < 0 || b < 0 || a >= LL || b >= LC || pai.has(`${a},${b}`) || !aberto(l, c, a, b)) continue;
			pai.set(`${a},${b}`, [l, c]);
			fila.push([a, b]);
		}
	}
	const certo: [number, number][] = [];
	let cur: [number, number] | null = [LL - 1, LC - 1];
	while (cur) {
		certo.unshift(cur);
		cur = pai.get(`${cur[0]},${cur[1]}`) ?? null;
	}
	return {paredes, ordem, certo};
};
const LAB = montarLabirinto();

const tempoLab = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	return {ini, peca: str(e.peca_texto), saida: tOpc(e.saida_idx), saidaTexto: str(e.saida_texto), fim: tfim(e.fim_idx)};
};

export const sonsLabirinto = (e: Bruto): Som[] => {
	const fx = tempoLab(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	if (fx.saida < Infinity) s.push({t: fx.saida, nome: 'riser', vol: 0.25}, {t: fx.saida + 1.3, nome: 'sucesso', vol: 0.25});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

// posição ao longo de uma lista de células (k pode ser fracionário)
const naLista = (cel: [number, number][], k: number, X0: number, Y0: number) => {
	const i = Math.max(0, Math.min(cel.length - 1, Math.floor(k)));
	const j = Math.min(cel.length - 1, i + 1);
	const f = clamp01(k - i);
	const [l1, c1] = cel[i];
	const [l2, c2] = cel[j];
	return {x: X0 + (c1 + (c2 - c1) * f + 0.5) * CEL, y: Y0 + (l1 + (l2 - l1) * f + 0.5) * CEL};
};

export const Labirinto: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoLab(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const X0 = 540 - (LC * CEL) / 2;
	const Y0 = 262;
	// perdida: anda pela ordem da busca (entra nos becos e volta), 6 células por segundo
	const vagando = (Math.min(t, fx.saida) - fx.ini - 0.3) * 6;
	const perdida = naLista(LAB.ordem, Math.max(0, vagando) % LAB.ordem.length, X0, Y0);
	const pS = lin(t, fx.saida + 0.2, fx.saida + 1.4);
	const achou = fx.saida < Infinity && t >= fx.saida;
	const correndo = naLista(LAB.certo, pS * (LAB.certo.length - 1), X0, Y0);
	const bola = achou ? correndo : perdida;
	const caminho = LAB.certo.map(([l, c]) => `${X0 + (c + 0.5) * CEL},${Y0 + (l + 0.5) * CEL}`).join(' ');
	const comp = LAB.certo.length * CEL;
	const pLinha = suave(lin(t, fx.saida, fx.saida + 0.6));
	const brilhoSaida = achou ? mola(t, fx.saida + 1.3) : 0;
	// becos: a bolinha "bate" (tremidinha) quando volta
	const tremor = achou ? 0 : Math.sin(t * 40) * 1.5;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				<rect x={X0 - 8} y={Y0 - 8} width={LC * CEL + 16} height={LL * CEL + 16} rx={14} fill="rgba(10,10,18,0.6)" />
				{/* paredes */}
				<g stroke={BRANCO} strokeWidth={5} strokeLinecap="round">
					<line x1={X0 + CEL} y1={Y0} x2={X0 + LC * CEL} y2={Y0} />
					<line x1={X0} y1={Y0} x2={X0} y2={Y0 + LL * CEL} />
					{LAB.paredes.map((linha, l) =>
						linha.map((p, c) => (
							<g key={`${l}-${c}`}>
								{p.d && !(l === LL - 1 && c === LC - 1) && <line x1={X0 + (c + 1) * CEL} y1={Y0 + l * CEL} x2={X0 + (c + 1) * CEL} y2={Y0 + (l + 1) * CEL} />}
								{p.b && <line x1={X0 + c * CEL} y1={Y0 + (l + 1) * CEL} x2={X0 + (c + 1) * CEL} y2={Y0 + (l + 1) * CEL} />}
							</g>
						)),
					)}
				</g>
				{/* caminho certo acendendo */}
				{achou && (
					<polyline
						points={caminho}
						fill="none"
						stroke={LARANJA}
						strokeWidth={14}
						strokeLinecap="round"
						strokeLinejoin="round"
						strokeDasharray={comp}
						strokeDashoffset={comp * (1 - pLinha)}
						opacity={0.85}
						style={{filter: `drop-shadow(0 0 10px ${LARANJA})`}}
					/>
				)}
				{/* saída */}
				<g transform={`translate(${X0 + LC * CEL + 30},${Y0 + (LL - 0.5) * CEL})`}>
					<circle r={22 + 10 * brilhoSaida} fill={achou ? LARANJA : 'rgba(255,255,255,0.2)'} opacity={0.35 + 0.65 * clamp01(brilhoSaida)} />
					<path d="M -8 -12 L 8 0 L -8 12" stroke="#fff" strokeWidth={5} fill="none" strokeLinecap="round" />
				</g>
				{/* bolinha */}
				<circle cx={bola.x + tremor} cy={bola.y} r={17} fill={achou ? '#fff' : AMARELO} style={{filter: `drop-shadow(0 0 12px ${achou ? LARANJA : AMARELO})`}} />
				{!achou && <text x={bola.x + 26} y={bola.y - 18} fontFamily={ARCHIVO} fontSize={34} fill="#fff" opacity={0.5 + 0.5 * Math.sin(t * 6)}>?</text>}
			</svg>
			{fx.peca && !achou && (
				<div style={{position: 'absolute', left: bola.x - 150, width: 300, top: bola.y - 64, display: 'flex', justifyContent: 'center'}}>
					<span style={{fontFamily: ARCHIVO, fontSize: 24, color: AMARELO, textShadow: sombra, whiteSpace: 'nowrap'}}>{fx.peca}</span>
				</div>
			)}
			{achou && <Texto t={t} t0={fx.saida + 1.2} x={540} y={690} texto={fx.saidaTexto} tam={42} caixa />}
		</Moldura>
	);
};

// ================================================================ SORTEIO (o globo da loteria)
const tempoSort = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	const numeros = (Array.isArray(e.numeros) ? e.numeros : [4, 15, 23, 38, 42, 57]).slice(0, 6).map((n: unknown) => String(n).padStart(2, '0'));
	const saem = tOpc(e.saem_idx);
	return {ini, numeros, saem: saem < Infinity ? saem : ini + 0.8, chance: tOpc(e.chance?.idx), chanceTexto: str(e.chance?.texto), fim: tfim(e.fim_idx)};
};

export const sonsSorteio = (e: Bruto): Som[] => {
	const fx = tempoSort(e);
	const s: Som[] = [{t: fx.ini, nome: 'rebobinar', vol: 0.18}];
	fx.numeros.forEach((_: string, k: number) => s.push({t: fx.saem + k * 0.38, nome: k % 2 ? 'tick_b' : 'tick_a', vol: 0.28}));
	if (fx.chance < Infinity) s.push({t: fx.chance, nome: 'zero', vol: 0.28});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

export const Sorteio: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoSort(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const GX = 540;
	const GY = 352;
	const R = 122;
	const giro = t * 160;
	const n = fx.numeros.length;
	const casa = (k: number) => ({x: 540 + (k - (n - 1) / 2) * 132, y: 588});
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				{/* suporte */}
				<path d={`M ${GX - 90} ${GY + R + 60} L ${GX} ${GY + R - 10} L ${GX + 90} ${GY + R + 60}`} stroke={BRANCO} strokeWidth={10} fill="none" strokeLinecap="round" />
				{/* bolinhas girando dentro do globo */}
				<g>
					{Array.from({length: 16}).map((_, k) => {
						const a = (k * 137.5 + giro * (0.8 + (k % 5) * 0.12)) * (Math.PI / 180);
						const r = R * (0.25 + 0.62 * ((k * 0.37) % 1));
						const x = GX + Math.cos(a) * r;
						const y = GY + Math.sin(a * 1.3) * r * 0.85;
						return <circle key={k} cx={x} cy={y} r={17} fill={k % 3 ? '#fff' : AMARELO} stroke="rgba(0,0,0,0.25)" strokeWidth={2} />;
					})}
				</g>
				<circle cx={GX} cy={GY} r={R} fill="rgba(160,200,255,0.12)" stroke={BRANCO} strokeWidth={6} />
				<ellipse cx={GX - 50} cy={GY - 70} rx={40} ry={18} fill="rgba(255,255,255,0.35)" transform={`rotate(-30 ${GX - 50} ${GY - 70})`} />
				{/* aros girando */}
				<ellipse cx={GX} cy={GY} rx={R} ry={R * Math.abs(Math.cos((giro * Math.PI) / 360))} fill="none" stroke={CINZA} strokeWidth={4} />
				{/* casas do bilhete */}
				{fx.numeros.map((_: string, k: number) => {
					const c = casa(k);
					return <circle key={k} cx={c.x} cy={c.y} r={46} fill="rgba(255,255,255,0.06)" stroke={CINZA} strokeWidth={3} strokeDasharray="8 6" />;
				})}
				{/* bolinhas saindo do globo para as casas */}
				{fx.numeros.map((num: string, k: number) => {
					const t0 = fx.saem + k * 0.38;
					if (t < t0) return null;
					const p = suave(lin(t, t0, t0 + 0.5));
					const c = casa(k);
					const x = GX + (c.x - GX) * p;
					const y = GY + R + (c.y - GY - R) * p - Math.sin(Math.PI * p) * 120;
					const pousou = mola(t, t0 + 0.5, {damping: 10, stiffness: 220, mass: 0.5});
					return (
						<g key={k} transform={`translate(${x},${y}) scale(${0.5 + 0.5 * p + 0.08 * Math.sin(Math.PI * clamp01(pousou))})`}>
							<circle r={42} fill="#fff" stroke={LARANJA} strokeWidth={6} style={{filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.5))'}} />
							<text y={15} textAnchor="middle" fontFamily={MONO} fontWeight={800} fontSize={40} fill="#111">
								{num}
							</text>
						</g>
					);
				})}
			</svg>
			{fx.chance < Infinity && <Texto t={t} t0={fx.chance} x={540} y={690} texto={fx.chanceTexto} tam={42} caixa borda={VERMELHO} />}
		</Moldura>
	);
};

// ================================================================ BROTO (a raiz cresce 2 anos antes de aparecer)
const tempoBroto = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	const ate = tOpc(e.ate_idx);
	return {
		ini,
		ateN: Math.max(1, Math.round(num(e.ate, 24))),
		ate: ate < Infinity ? Math.max(ate, ini + 1) : ini + 2.6,
		unidade: str(e.unidade, 'MÊS'),
		sobe: tOpc(e.sobe_idx),
		sobeTexto: str(e.sobe_texto),
		fim: tfim(e.fim_idx),
	};
};

export const sonsBroto = (e: Bruto): Som[] => {
	const fx = tempoBroto(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	for (let k = 0; k < 8; k++) s.push({t: fx.ini + 0.3 + ((fx.ate - fx.ini - 0.3) * k) / 8, nome: k % 2 ? 'tick_b' : 'tick_a', vol: 0.22});
	if (fx.sobe < Infinity) s.push({t: fx.sobe, nome: 'riser', vol: 0.25}, {t: fx.sobe + 0.7, nome: 'brilho', vol: 0.28});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

// raízes: galhos que descem da semente (x, y relativos), cada um começa num ponto do crescimento
const RAIZES: {d: string; ini: number}[] = [
	{d: 'M 0 0 C 0 40 -10 80 -6 130', ini: 0},
	{d: 'M -4 40 C -40 60 -80 70 -120 110', ini: 0.15},
	{d: 'M 2 50 C 40 70 90 80 130 120', ini: 0.25},
	{d: 'M -6 100 C -30 120 -50 150 -60 175', ini: 0.45},
	{d: 'M -4 110 C 20 130 50 150 70 178', ini: 0.5},
	{d: 'M -90 95 C -120 120 -170 130 -210 150', ini: 0.6},
	{d: 'M 100 100 C 140 120 180 130 220 145', ini: 0.65},
	{d: 'M -40 160 C -60 170 -90 178 -110 180', ini: 0.8},
	{d: 'M 40 165 C 60 172 90 178 120 180', ini: 0.85},
];

export const Broto: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoBroto(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const CHAO = 470;
	const SX = 470;
	const SY = CHAO + 34;
	const p = lin(t, fx.ini + 0.3, fx.ate);
	const n = Math.max(1, Math.ceil(p * fx.ateN));
	const pSobe = fx.sobe < Infinity ? mola(t, fx.sobe, {damping: 15, stiffness: 90, mass: 0.9}) : 0;
	const ALTURA = 200 * pSobe;
	const gomos = 4;
	const balanco = Math.sin(t * 2.4) * 2 * pSobe;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				<defs>
					<linearGradient id="terraBroto" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stopColor="#6b4a2e" />
						<stop offset="1" stopColor="#3a2716" />
					</linearGradient>
				</defs>
				{/* terra */}
				<rect x={140} y={CHAO} width={800} height={205} rx={18} fill="url(#terraBroto)" />
				<rect x={140} y={CHAO - 6} width={800} height={14} rx={7} fill="#5aa04a" />
				{[...Array(14)].map((_, k) => (
					<circle key={k} cx={170 + ((k * 151) % 760)} cy={CHAO + 30 + ((k * 67) % 160)} r={4 + (k % 3) * 2} fill="rgba(0,0,0,0.25)" />
				))}
				{/* raízes crescendo */}
				<g transform={`translate(${SX},${SY}) scale(0.85)`} stroke="#f1dcb3" strokeWidth={7} fill="none" strokeLinecap="round">
					{RAIZES.map((r, k) => {
						const q = clamp01((p - r.ini) / 0.3);
						if (q <= 0) return null;
						return <path key={k} d={r.d} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - q} opacity={0.95} />;
					})}
				</g>
				{/* semente */}
				<ellipse cx={SX} cy={SY} rx={22} ry={16} fill="#c98a3c" stroke="#7a4f1d" strokeWidth={3} />
				{/* bambu disparando */}
				{pSobe > 0 && (
					<g transform={`translate(${SX},${CHAO}) rotate(${balanco})`}>
						{[...Array(gomos)].map((_, k) => {
							const h = ALTURA / gomos;
							return (
								<g key={k}>
									<rect x={-18} y={-(k + 1) * h} width={36} height={h - 4} rx={8} fill="#5fbf4a" stroke="#2f7a2a" strokeWidth={3} />
									<rect x={-22} y={-(k + 1) * h - 4} width={44} height={8} rx={4} fill="#2f7a2a" />
								</g>
							);
						})}
						{[0.45, 0.7, 0.95].map((f, k) => (
							<path
								key={k}
								d={k % 2 ? 'M 0 0 Q 50 -30 95 -10 Q 50 -5 0 0' : 'M 0 0 Q -50 -30 -95 -10 Q -50 -5 0 0'}
								transform={`translate(0,${-ALTURA * f}) scale(${clamp01(pSobe * 1.2 - 0.2)})`}
								fill="#7ad65e"
							/>
						))}
					</g>
				)}
			</svg>
			{/* contador de meses (no céu, ao lado) */}
			{(fx.sobe === Infinity || t < fx.sobe + 0.6) && (
				<div style={{position: 'absolute', left: 150, top: 300, opacity: 1 - suave(lin(t, fx.sobe, fx.sobe + 0.6))}}>
					<div style={{fontFamily: ARCHIVO, fontSize: 30, color: 'rgba(255,255,255,0.75)', textShadow: sombra}}>{fx.unidade}</div>
					<div style={{fontFamily: MONO, fontWeight: 800, fontSize: 92, lineHeight: 1, color: '#fff', textShadow: sombra}}>{n}</div>
				</div>
			)}
			{t >= fx.ate && (fx.sobe === Infinity || t < fx.sobe) && (
				<div style={{position: 'absolute', left: 640, top: 380, fontFamily: ARCHIVO, fontSize: 34, color: 'rgba(255,255,255,0.6)', textShadow: sombra, opacity: suave(lin(t, fx.ate, fx.ate + 0.4))}}>
					...NADA AQUI EM CIMA
				</div>
			)}
			{fx.sobe < Infinity && <Texto t={t} t0={fx.sobe + 0.5} x={790} y={300} texto={fx.sobeTexto} tam={40} caixa />}
		</Moldura>
	);
};

// ================================================================ CORRENTE (preso a um empregador só)
const tempoCorr = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	const a = e.anos ?? null;
	return {
		ini,
		bola: str(e.bola_texto),
		anos: a ? Math.max(tOpc(a.idx), ini) : Infinity,
		anosAte: a ? Math.max(1, Math.round(num(a.ate, 20))) : 0,
		anosSufixo: str(a?.sufixo, 'ANOS'),
		quebra: tOpc(e.quebra_idx),
		quebraTexto: str(e.quebra_texto),
		fim: tfim(e.fim_idx),
	};
};

export const sonsCorrente = (e: Bruto): Som[] => {
	const fx = tempoCorr(e);
	const s: Som[] = [{t: fx.ini, nome: 'mecanico', vol: 0.25}];
	if (fx.anos < Infinity) for (let k = 0; k < 6; k++) s.push({t: fx.anos + k * 0.2, nome: k % 2 ? 'tick_b' : 'tick_a', vol: 0.22});
	if (fx.quebra < Infinity) s.push({t: fx.quebra, nome: 'impacto_leve', vol: 0.3}, {t: fx.quebra + 0.1, nome: 'risco', vol: 0.25}, {t: fx.quebra + 0.5, nome: 'sucesso', vol: 0.22});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

export const Corrente: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoCorr(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const quebrou = fx.quebra < Infinity && t >= fx.quebra;
	const pQ = quebrou ? lin(t, fx.quebra, fx.quebra + 0.9) : 0;
	// antes: ele tenta andar para a direita e a corrente puxa de volta
	const tenta = quebrou ? 0 : Math.max(0, Math.sin(t * 3)) * 26;
	const pulo = quebrou ? mola(t, fx.quebra, {damping: 9, stiffness: 120, mass: 0.7}) : 0;
	const BX = 470 + tenta + 230 * suave(pQ);
	const BY = 676 - 90 * Math.sin(Math.PI * clamp01(pQ * 1.4));
	const PE = {x: BX - 14, y: BY - 8};
	const BOLA = {x: 250, y: 600, r: 78};
	// elos entre o pé e a bola
	const elos = 7;
	const anoN = fx.anos < Infinity ? Math.max(1, Math.ceil(lin(t, fx.anos, fx.anos + 1.2) * fx.anosAte)) : 0;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				<line x1={110} y1={680} x2={980} y2={680} stroke={CINZA} strokeWidth={4} strokeLinecap="round" />
				{/* bola de ferro */}
				<circle cx={BOLA.x} cy={BOLA.y} r={BOLA.r} fill="#2a2d36" stroke="#8a8f9c" strokeWidth={5} />
				<ellipse cx={BOLA.x - 24} cy={BOLA.y - 26} rx={20} ry={11} fill="rgba(255,255,255,0.25)" />
				{/* corrente */}
				{[...Array(elos)].map((_, k) => {
					const f = (k + 0.5) / elos;
					const x0 = BOLA.x + BOLA.r - 6;
					const y0 = BOLA.y - 10;
					const xFixo = quebrou ? x0 + (PE.x - x0) * f : x0 + (PE.x - x0) * f;
					const yFixo = y0 + (PE.y - y0) * f + Math.sin(Math.PI * f) * (quebrou ? 0 : 22 - tenta * 0.6);
					// quebra: os elos voam para os lados e caem
					const dir = random(`elo${k}`) - 0.5;
					const x = quebrou ? xFixo + dir * 380 * pQ : xFixo;
					const y = quebrou ? yFixo - 160 * pQ + 520 * pQ * pQ : yFixo;
					const giro = quebrou ? dir * 720 * pQ : (k % 2) * 90;
					return (
						<ellipse
							key={k}
							cx={x}
							cy={y}
							rx={22}
							ry={13}
							fill="none"
							stroke={quebrou && k === Math.floor(elos / 2) ? LARANJA : '#b9bec9'}
							strokeWidth={6}
							transform={`rotate(${giro} ${x} ${y})`}
							opacity={quebrou ? 1 - pQ : 1}
						/>
					);
				})}
				{/* argola no pé (some quando quebra) */}
				{!quebrou && <circle cx={PE.x} cy={PE.y} r={12} fill="none" stroke="#b9bec9" strokeWidth={6} />}
				{/* faísca da quebra */}
				{quebrou && pQ < 0.5 && (
					<g transform={`translate(${(BOLA.x + PE.x) / 2},${(BOLA.y + PE.y) / 2 - 10})`} opacity={1 - pQ * 2}>
						{[...Array(8)].map((_, k) => {
							const a = (k / 8) * Math.PI * 2;
							const r1 = 20 + 120 * pQ;
							return <line key={k} x1={Math.cos(a) * r1 * 0.4} y1={Math.sin(a) * r1 * 0.4} x2={Math.cos(a) * r1} y2={Math.sin(a) * r1} stroke={AMARELO} strokeWidth={6} strokeLinecap="round" />;
						})}
					</g>
				)}
				<g transform={`translate(${BX},${BY}) scale(${1.75 + 0.12 * clamp01(pulo)})`}>
					<Boneco x={0} y={0} s={1} cor={quebrou ? '#fff' : BRANCO} passo={quebrou ? t * 10 : tenta * 0.08} />
				</g>
			</svg>
			{fx.bola && (
				<div style={{position: 'absolute', left: BOLA.x - 200, width: 400, top: BOLA.y - BOLA.r - 58, display: 'flex', justifyContent: 'center', opacity: quebrou ? 1 - 0.6 * pQ : 1}}>
					<span style={{fontFamily: ARCHIVO, fontSize: 32, color: '#fff', whiteSpace: 'nowrap', textShadow: sombra}}>{fx.bola}</span>
				</div>
			)}
			{fx.anos < Infinity && !quebrou && (
				<div style={{position: 'absolute', left: 600, top: 270, display: 'flex', alignItems: 'baseline', gap: 14, opacity: clamp01(mola(t, fx.anos) * 2)}}>
					<span style={{fontFamily: MONO, fontWeight: 800, fontSize: 110, color: '#fff', textShadow: sombra}}>{anoN}</span>
					<span style={{fontFamily: ARCHIVO, fontSize: 40, color: 'rgba(255,255,255,0.8)', textShadow: sombra}}>{fx.anosSufixo}</span>
				</div>
			)}
			{quebrou && <Texto t={t} t0={fx.quebra + 0.35} x={700} y={330} texto={fx.quebraTexto} tam={46} caixa />}
		</Moldura>
	);
};
