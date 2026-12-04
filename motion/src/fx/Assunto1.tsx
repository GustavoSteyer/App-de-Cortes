import React from 'react';
import {random, useCurrentFrame} from 'remotion';
import {ARCHIVO} from '../fontes';
import {Bruto, cabe, clamp01, FPS, lin, mola, Som, suave, ta, tfim} from '../tempo';
import {AMARELO, Boneco, BRANCO, CINZA, LARANJA, Moeda, Moldura, str, Texto, tOpc, VERMELHO} from './Economia';

// EFEITOS NOVOS de 03/12/2026 — parte 1 (ep. 1 de finanças, "A Voz"). Pedido dele: "efeitos extremamente bons, mais
// ligados ao assunto (em vez de um balde, uma montanha de ouro)". Cada um DESENHA a coisa que a pessoa fala.
// Todo texto vem do efeitos.json; campo opcional nunca é obrigatório. Destaque em LARANJA (vira verde em finanças).
//   montanha  -> montanha de OURO crescendo em níveis (moedas caindo no pico); "cai" = a montanha desaba e fica vermelha
//                {"tipo":"montanha","idx","rotulo","niveis":[{"idx","texto"}] (1-4),"cai":{"idx","texto"},"fim_idx"}
//   cafe      -> xícara de café fumegando; no "vira_idx" a xícara some e entra um carro novo brilhando
//                {"tipo":"cafe","idx","rotulo","antes","vira_idx","depois","fim_idx"}
//   lobos     -> ovelhinha no escuro; olhos de lobo acendem em volta (um por "lobos"), ela treme mais a cada um
//                {"tipo":"lobos","idx","rotulo","ovelha","lobos":[{"idx","texto"}] (até 4),"fim_idx"}
//   urgencia  -> faixa de promoção piscando + cronômetro correndo + botão que a mãozinha aperta
//                {"tipo":"urgencia","idx","rotulo","placa","relogio_idx","botao":{"idx","texto"},"fim_idx"}
//   reserva   -> imprevistos (geladeira, carro...) aparecem tremendo com "!"; o cofre da reserva chega e paga cada um
//                {"tipo":"reserva","idx","rotulo","imprevistos":[{"idx","texto","icone":"geladeira|carro|ferramenta|casa|medico"}] (até 3),
//                 "cofre":{"idx","texto"},"fim_idx"}
//   uber      -> carro rodando à noite (lua, estrelas, faróis); placas de estrada passam; "ganho" = moedas saindo do carro
//                {"tipo":"uber","idx","rotulo","placas":[{"idx","texto"}] (até 3),"ganho":{"idx","texto"},"fim_idx"}
//   escolas   -> camiseta de uniforme no meio; escolinhas acendem em volta, ligadas a ela, contando até "ate"
//                {"tipo":"escolas","idx","rotulo","camiseta","escolas":{"idx","ate","sufixo"},"texto":{"idx","texto"},"fim_idx"}
//   appbanco  -> celular com o app do banco: cartão do produto (com gráfico subindo) e cada exigência ganha um ✓
//                {"tipo":"appbanco","idx","rotulo","produto","checks":[{"idx","texto"}] (até 4),"fim_idx"}

const lista = (v: unknown): Bruto[] => (Array.isArray(v) ? (v as Bruto[]) : []);
const iniE = (e: Bruto) => ta(e.idx) - 0.05;
const fimE = (e: Bruto) => tfim(e.fim_idx);
const fora = (t: number, e: Bruto) => t < iniE(e) || t > fimE(e) + 0.35;
const pop = (t: number, t0: number) => (t0 < Infinity ? mola(t, t0, {damping: 12, stiffness: 190, mass: 0.6}) : 0);
const itens = (v: unknown, i0: number, max: number) =>
	lista(v)
		.slice(0, max)
		.map((x, k) => ({t: typeof x.idx === 'number' ? ta(x.idx) : i0 + 0.3 + 0.4 * k, texto: str(x.texto), x}));
const Svg: React.FC<{children: React.ReactNode; style?: React.CSSProperties}> = ({children, style}) => (
	<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', ...style}}>
		{children}
	</svg>
);
const OURO = '#ffd23d';
const OURO_ESC = '#a87b00';
const fimSom = (s: Som[], t: number) => {
	s.push({t, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

// ================================================================ MONTANHA DE OURO
const tMont = (e: Bruto) => {
	const i0 = iniE(e);
	return {ini: i0, niveis: itens(e.niveis, i0, 4), cai: e.cai ? {t: tOpc(e.cai.idx), texto: str(e.cai.texto)} : null, fim: fimE(e)};
};
export const sonsMontanha = (e: Bruto): Som[] => {
	const fx = tMont(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	fx.niveis.forEach((n) => n.t < Infinity && s.push({t: n.t, nome: 'cartao2', vol: 0.3}, {t: n.t + 0.5, nome: 'brilho', vol: 0.25}));
	if (fx.cai && fx.cai.t < Infinity) s.push({t: fx.cai.t, nome: 'baque', vol: 0.32}, {t: fx.cai.t + 0.2, nome: 'zero', vol: 0.25});
	return fimSom(s, fx.fim);
};
export const Montanha: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tMont(e);
	const n = Math.max(1, fx.niveis.length);
	const BASE = 668;
	const PASSO = 330 / n;
	let h = 46;
	fx.niveis.forEach((x) => (h += mola(t, x.t, {damping: 15, stiffness: 110, mass: 0.9}) * PASSO));
	const desaba = fx.cai && fx.cai.t < Infinity ? suave(lin(t, fx.cai.t, fx.cai.t + 1.1)) : 0;
	h *= 1 - 0.78 * desaba;
	const w = 170 + h * 1.6;
	const L = 540 - w / 2;
	const R = 540 + w / 2;
	const P = BASE - h;
	const d = `M ${L} ${BASE} C ${L + w * 0.22} ${BASE - h * 0.28}, ${540 - w * 0.15} ${P}, 540 ${P} C ${540 + w * 0.15} ${P}, ${R - w * 0.22} ${BASE - h * 0.28}, ${R} ${BASE} Z`;
	const id = `mont${e.idx}`;
	const moedas: React.ReactNode[] = [];
	for (let y = BASE - 8; y > P - 10; y -= 20) {
		for (let x = 120; x < 960; x += 30) {
			const dx = (Math.floor((BASE - y) / 20) % 2) * 15;
			moedas.push(<ellipse key={`${x}-${y}`} cx={x + dx} cy={y} rx={15} ry={7} fill={random(`${x}${y}`) > 0.5 ? '#ffe27a' : '#f2c230'} stroke={OURO_ESC} strokeWidth={1.5} />);
		}
	}
	const caindo: React.ReactNode[] = [];
	fx.niveis.forEach((nv, k) => {
		for (let j = 0; j < 7; j++) {
			const t0 = nv.t + j * 0.09;
			const p = lin(t, t0, t0 + 0.55);
			if (p <= 0 || p >= 1) continue;
			const x = 540 + (random(`c${k}${j}`) - 0.5) * 90;
			caindo.push(<Moeda key={`f${k}${j}`} x={x} y={230 + (P - 250) * p * p} r={14} />);
		}
	});
	const brilho = (dx: number, dy: number, f: number) => {
		const s = 0.6 + 0.4 * Math.sin(t * 6 + f);
		return <path key={f} d="M 0 -16 L 4 -4 L 16 0 L 4 4 L 0 16 L -4 4 L -16 0 L -4 -4 Z" fill="#fff" transform={`translate(${540 + dx},${P + dy}) scale(${s})`} opacity={1 - desaba} />;
	};
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<defs>
					<clipPath id={id}>
						<path d={d} />
					</clipPath>
					<linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stopColor={desaba > 0.4 ? '#b8473b' : '#ffe680'} />
						<stop offset="1" stopColor={desaba > 0.4 ? '#5a1f1a' : '#c99410'} />
					</linearGradient>
				</defs>
				<ellipse cx={540} cy={BASE + 6} rx={w * 0.62} ry={16} fill="rgba(0,0,0,0.45)" />
				<path d={d} fill={`url(#${id}g)`} />
				<g clipPath={`url(#${id})`} opacity={desaba > 0.4 ? 0.25 : 0.85}>
					{moedas}
				</g>
				<path d={d} fill="none" stroke={desaba > 0.4 ? VERMELHO : '#fff3b0'} strokeWidth={4} opacity={0.8} />
				{[0, 1, 2].map((k) => (
					<rect key={k} x={L + 30 + k * 64} y={BASE - 30} width={58} height={26} rx={4} fill="#f7c72c" stroke={OURO_ESC} strokeWidth={2} opacity={1 - desaba} />
				))}
				{brilho(-30, 20, 0)}
				{brilho(36, 40, 2)}
				{brilho(4, -24, 4)}
				{caindo}
				{fx.niveis.map((nv, k) => {
					if (t < nv.t) return null;
					const y = BASE - 46 - (k + 1) * PASSO;
					const a = clamp01(pop(t, nv.t) * 2) * (1 - desaba);
					return <line key={k} x1={150} x2={930} y1={y} y2={y} stroke={LARANJA} strokeWidth={3} strokeDasharray="10 10" opacity={0.7 * a} />;
				})}
			</Svg>
			{fx.niveis.map((nv, k) => {
				if (desaba > 0.5) return null;
				const y = BASE - 46 - (k + 1) * PASSO;
				const x = k % 2 === 0 ? 815 : 265;
				return <Texto key={k} t={t} t0={nv.t} x={x} y={y + 16} texto={nv.texto} tam={cabe(nv.texto, 330, 34)} caixa />;
			})}
			{fx.cai && fx.cai.t < Infinity && <Texto t={t} t0={fx.cai.t} x={540} y={470} texto={fx.cai.texto} tam={cabe(fx.cai.texto, 820, 54)} caixa cor={VERMELHO} borda={VERMELHO} />}
		</Moldura>
	);
};

// ================================================================ CAFÉ -> CARRO
const tCafe = (e: Bruto) => ({ini: iniE(e), vira: tOpc(e.vira_idx), antes: str(e.antes), depois: str(e.depois), fim: fimE(e)});
export const sonsCafe = (e: Bruto): Som[] => {
	const fx = tCafe(e);
	const s: Som[] = [{t: fx.ini, nome: 'vapor', vol: 0.25}];
	if (fx.vira < Infinity) s.push({t: fx.vira, nome: 'carro_vento', vol: 0.3}, {t: fx.vira + 0.6, nome: 'brilho', vol: 0.28});
	return fimSom(s, fx.fim);
};
export const CarroLado: React.FC<{x: number; y: number; s?: number; cor?: string; brilho?: number; giro?: number}> = ({x, y, s = 1, cor = '#d9dde6', brilho = 0, giro = 0}) => (
	<g transform={`translate(${x},${y}) scale(${s})`}>
		<path d="M -250 40 L -225 -15 Q -180 -75 -80 -80 L 70 -80 Q 140 -75 190 -20 L 240 -8 Q 262 0 262 25 L 262 45 Q 262 55 250 55 L -240 55 Q -252 55 -250 40 Z" fill={cor} stroke="#fff" strokeWidth={4} />
		<path d="M -170 -20 Q -140 -65 -80 -68 L -10 -68 L -10 -20 Z" fill="#1d2633" />
		<path d="M 5 -68 L 65 -68 Q 120 -62 160 -20 L 5 -20 Z" fill="#1d2633" />
		<rect x={240} y={2} width={16} height={12} rx={3} fill={AMARELO} />
		{[-155, 165].map((cx) => (
			<g key={cx} transform={`translate(${cx},55) rotate(${giro})`}>
				<circle r={44} fill="#15161d" stroke="#fff" strokeWidth={4} />
				<circle r={20} fill="#9aa3b2" />
				<line x1={-20} y1={0} x2={20} y2={0} stroke="#15161d" strokeWidth={5} />
			</g>
		))}
		{brilho > 0 && <rect x={-260 + 560 * brilho} y={-85} width={50} height={145} fill="rgba(255,255,255,0.55)" transform="skewX(-20)" />}
	</g>
);
export const Cafe: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tCafe(e);
	const pv = fx.vira < Infinity ? mola(t, fx.vira, {damping: 14, stiffness: 120, mass: 0.8}) : 0;
	const xc = 900 - 360 * clamp01(pv);
	const vapor = (k: number) => {
		const off = Math.sin(t * 3 + k * 2) * 12;
		return <path key={k} d={`M ${500 + k * 40} 380 q ${off} -30 0 -60 q ${-off} -30 0 -60`} stroke="rgba(255,255,255,0.7)" strokeWidth={8} fill="none" strokeLinecap="round" opacity={0.4 + 0.3 * Math.sin(t * 4 + k)} />;
	};
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<g opacity={1 - clamp01(pv * 1.4)} transform={`translate(540,480) scale(${1 - 0.5 * clamp01(pv)}) translate(-540,-480)`}>
					{[0, 1, 2].map(vapor)}
					<ellipse cx={540} cy={612} rx={190} ry={28} fill="#e8ebf0" stroke="#fff" strokeWidth={3} />
					<path d="M 410 400 L 670 400 L 645 580 Q 540 625 435 580 Z" fill="#f4f6fa" stroke="#fff" strokeWidth={4} />
					<path d="M 662 440 C 760 430, 760 560, 650 545" stroke="#f4f6fa" strokeWidth={22} fill="none" />
					<ellipse cx={540} cy={402} rx={128} ry={22} fill="#3f2321" />
					<path d="M 430 470 L 650 470" stroke={LARANJA} strokeWidth={10} />
				</g>
				{fx.vira < Infinity && t >= fx.vira && (
					<g opacity={clamp01(pv * 2)}>
						<ellipse cx={xc} cy={615} rx={280} ry={20} fill="rgba(0,0,0,0.5)" />
						<CarroLado x={xc} y={540} s={0.95} cor="#e3e7ef" brilho={lin(t, fx.vira + 0.5, fx.vira + 1.2)} giro={-(1 - clamp01(pv)) * 400} />
						{[0, 1, 2, 3].map((k) => {
							const s = Math.max(0, Math.sin(t * 5 + k * 1.7));
							return <path key={k} d="M 0 -18 L 5 -5 L 18 0 L 5 5 L 0 18 L -5 5 L -18 0 L -5 -5 Z" fill="#fff" transform={`translate(${xc - 200 + k * 130},${450 + (k % 2) * 40}) scale(${s})`} />;
						})}
					</g>
				)}
			</Svg>
			{t < fx.vira + 0.2 && <Texto t={t} t0={fx.ini + 0.2} x={540} y={690} texto={fx.antes} tam={cabe(fx.antes, 860, 44)} caixa />}
			{fx.vira < Infinity && <Texto t={t} t0={fx.vira + 0.3} x={540} y={690} texto={fx.depois} tam={cabe(fx.depois, 860, 44)} caixa borda={VERMELHO} />}
		</Moldura>
	);
};

// ================================================================ OVELHA NO MEIO DOS LOBOS
const OLHOS = [
	{x: 250, y: 330},
	{x: 830, y: 330},
	{x: 230, y: 590},
	{x: 850, y: 590},
];
const tLobos = (e: Bruto) => {
	const i0 = iniE(e);
	return {ini: i0, ovelha: str(e.ovelha), lobos: itens(e.lobos, i0, 4), fim: fimE(e)};
};
export const sonsLobos = (e: Bruto): Som[] => {
	const fx = tLobos(e);
	const s: Som[] = [{t: fx.ini, nome: 'riser', vol: 0.2}];
	fx.lobos.forEach((l) => l.t < Infinity && s.push({t: l.t, nome: 'pressao', vol: 0.25}));
	return fimSom(s, fx.fim);
};
export const Lobos: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tLobos(e);
	const vistos = fx.lobos.filter((l) => t >= l.t).length;
	const treme = Math.sin(t * 34) * vistos * 1.6;
	const lob = (k: number, tl: number) => {
		const p = pop(t, tl);
		if (p <= 0) return null;
		const o = OLHOS[k];
		const pisca = (t * 1.3 + k * 0.37) % 3 < 0.12 ? 0.15 : 1;
		const olho = (dx: number) => (
			<g transform={`translate(${o.x + dx},${o.y}) scale(1,${pisca})`}>
				<path d="M -26 0 Q 0 -20 26 0 Q 0 16 -26 0 Z" fill="#ffe34d" />
				<ellipse cx={0} cy={0} rx={4} ry={10} fill="#111" />
			</g>
		);
		return (
			<g key={k} opacity={clamp01(p * 2)}>
				<circle cx={o.x} cy={o.y} r={80} fill="url(#brilhoLobo)" />
				<path d={`M ${o.x - 70} ${o.y - 20} L ${o.x - 52} ${o.y - 90} L ${o.x - 24} ${o.y - 40} M ${o.x + 70} ${o.y - 20} L ${o.x + 52} ${o.y - 90} L ${o.x + 24} ${o.y - 40}`} fill="#1c1f27" stroke="#2b2f3a" strokeWidth={3} />
				{olho(-34)}
				{olho(34)}
			</g>
		);
	};
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<defs>
					<radialGradient id="brilhoLobo">
						<stop offset="0" stopColor="rgba(255,227,77,0.35)" />
						<stop offset="1" stopColor="rgba(255,227,77,0)" />
					</radialGradient>
					<radialGradient id="luzOvelha">
						<stop offset="0" stopColor="rgba(255,255,255,0.18)" />
						<stop offset="1" stopColor="rgba(255,255,255,0)" />
					</radialGradient>
				</defs>
				<circle cx={540} cy={500} r={230} fill="url(#luzOvelha)" />
				<g transform={`translate(${540 + treme},500)`}>
					{[-50, -20, 20, 50].map((x) => (
						<rect key={x} x={x - 7} y={40} width={14} height={60} rx={6} fill="#222" />
					))}
					{[
						[-60, 0],
						[-25, -30],
						[20, -32],
						[58, -5],
						[40, 30],
						[-10, 28],
						[-55, 30],
						[0, 0],
					].map(([x, y], k) => (
						<circle key={k} cx={x} cy={y} r={42} fill="#f4f4f6" stroke="#d6d8de" strokeWidth={3} />
					))}
					<ellipse cx={95} cy={-20} rx={34} ry={42} fill="#2a2a30" />
					<ellipse cx={108} cy={-30} rx={6} ry={7} fill="#fff" />
					<ellipse cx={70} cy={-55} rx={18} ry={9} fill="#2a2a30" transform="rotate(-30 70 -55)" />
				</g>
				{fx.lobos.map((l, k) => lob(k, l.t))}
			</Svg>
			{fx.lobos.map((l, k) => (
				<Texto key={k} t={t} t0={l.t + 0.15} x={OLHOS[k].x} y={OLHOS[k].y + 86} texto={l.texto} tam={cabe(l.texto, 280, 32)} caixa borda={VERMELHO} />
			))}
			{fx.ovelha && <Texto t={t} t0={fx.ini + 0.3} x={540} y={672} texto={fx.ovelha} tam={cabe(fx.ovelha, 300, 34)} caixa />}
		</Moldura>
	);
};

// ================================================================ URGÊNCIA (promoção + cronômetro + botão)
const tUrg = (e: Bruto) => ({ini: iniE(e), placa: str(e.placa), relogio: tOpc(e.relogio_idx), botao: e.botao ? {t: tOpc(e.botao.idx), texto: str(e.botao.texto)} : null, fim: fimE(e)});
export const sonsUrgencia = (e: Bruto): Som[] => {
	const fx = tUrg(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	if (fx.relogio < Infinity) for (let k = 0; k < 8; k++) s.push({t: fx.relogio + k * 0.3, nome: k % 2 ? 'tick_b' : 'tick_a', vol: 0.22});
	if (fx.botao && fx.botao.t < Infinity) s.push({t: fx.botao.t + 0.35, nome: 'capcut_clique', vol: 0.35}, {t: fx.botao.t + 0.45, nome: 'baque', vol: 0.25});
	return fimSom(s, fx.fim);
};
export const Urgencia: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tUrg(e);
	const pisca = Math.sin(t * 12) > 0 ? 1 : 0.75;
	const treme = Math.sin(t * 40) * 3;
	const seg = fx.relogio < Infinity && t >= fx.relogio ? Math.max(0, 59 - (t - fx.relogio) * 11) : 59;
	const mm = '00';
	const ss = String(Math.floor(seg)).padStart(2, '0');
	const cs = String(Math.floor((seg % 1) * 100)).padStart(2, '0');
	const urgente = seg < 25;
	const pb = fx.botao ? pop(t, fx.botao.t) : 0;
	const clicou = fx.botao && t >= fx.botao.t + 0.35;
	const cursor = fx.botao && fx.botao.t < Infinity ? lin(t, fx.botao.t, fx.botao.t + 0.35) : 0;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<defs>
					</defs>
				<g transform={`translate(${treme},0)`} opacity={pisca}>
					<rect x={170} y={250} width={740} height={110} rx={20} fill={VERMELHO} stroke={AMARELO} strokeWidth={6} />
					{Array.from({length: 9}).map((_, k) => (<rect key={k} x={190 + ((k * 90 + t * 80) % 720)} y={256} width={26} height={98} fill="#ff6a5f" transform={`skewX(-25)`} opacity={0.7} />))}
				</g>
				<rect x={330} y={395} width={420} height={120} rx={20} fill="#0d0f14" stroke={urgente ? VERMELHO : CINZA} strokeWidth={5} />
				<text x={540} y={480} textAnchor="middle" fontFamily="monospace" fontWeight={700} fontSize={74} fill={urgente ? VERMELHO : '#fff'} opacity={urgente ? pisca : 1}>
					{`${mm}:${ss}:${cs}`}
				</text>
				{fx.botao && pb > 0 && (
					<g transform={`translate(540,600) scale(${clamp01(pb) * (clicou && t < fx.botao.t + 0.5 ? 0.92 : 1)})`}>
						<rect x={-230} y={-48} width={460} height={96} rx={48} fill={clicou ? LARANJA : '#2a2f3a'} stroke="#fff" strokeWidth={4} />
						{clicou && <circle r={60 + 160 * lin(t, fx.botao.t + 0.35, fx.botao.t + 0.9)} fill="none" stroke={LARANJA} strokeWidth={6} opacity={1 - lin(t, fx.botao.t + 0.35, fx.botao.t + 0.9)} />}
					</g>
				)}
				{fx.botao && cursor > 0 && (
					<path d="M 0 0 L 0 56 L 14 43 L 24 66 L 34 61 L 24 39 L 42 39 Z" fill="#fff" stroke="#111" strokeWidth={3} transform={`translate(${780 - 160 * suave(cursor)},${700 - 80 * suave(cursor)})`} />
				)}
			</Svg>
			<div style={{position: 'absolute', left: 170 + treme, top: 250, width: 740, height: 110, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: ARCHIVO, fontSize: cabe(fx.placa, 680, 54), color: '#fff', textShadow: '0 4px 0 rgba(0,0,0,0.5)', opacity: pisca, textAlign: 'center'}}>{fx.placa}</div>
			{fx.botao && pb > 0 && (
				<div style={{position: 'absolute', left: 310, top: 552, width: 460, height: 96, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: ARCHIVO, fontSize: cabe(fx.botao.texto, 400, 40), color: '#fff', transform: `scale(${clamp01(pb)})`}}>{fx.botao.texto}</div>
			)}
		</Moldura>
	);
};

// ================================================================ RESERVA DE EMERGÊNCIA (imprevistos x cofre)
export const IconeCoisa: React.FC<{nome: string; x: number; y: number; s?: number; cor?: string}> = ({nome, x, y, s = 1, cor = '#e8edf3'}) => {
	let d: React.ReactNode;
	if (nome === 'geladeira')
		d = (
			<g>
				<rect x={-42} y={-70} width={84} height={140} rx={12} fill={cor} stroke="#fff" strokeWidth={3} />
				<line x1={-42} y1={-20} x2={42} y2={-20} stroke="#8c96a6" strokeWidth={4} />
				<rect x={24} y={-58} width={7} height={26} rx={3} fill="#8c96a6" />
				<rect x={24} y={-8} width={7} height={40} rx={3} fill="#8c96a6" />
			</g>
		);
	else if (nome === 'carro') d = <CarroLado x={0} y={0} s={0.3} cor={cor} />;
	else if (nome === 'ferramenta')
		d = <path d="M -50 50 L 10 -10 Q -5 -45 25 -60 L 40 -45 L 25 -30 L 35 -20 L 50 -35 L 65 -20 Q 50 10 15 0 L -45 60 Z" fill={cor} stroke="#fff" strokeWidth={3} />;
	else if (nome === 'casa')
		d = (
			<g>
				<path d="M -60 0 L 0 -55 L 60 0 Z" fill={cor} stroke="#fff" strokeWidth={3} />
				<rect x={-45} y={0} width={90} height={60} fill={cor} stroke="#fff" strokeWidth={3} />
				<rect x={-12} y={20} width={24} height={40} fill="#8c96a6" />
			</g>
		);
	else if (nome === 'medico')
		d = (
			<g>
				<circle r={58} fill="#fff" />
				<path d="M -14 -40 H 14 V -14 H 40 V 14 H 14 V 40 H -14 V 14 H -40 V -14 H -14 Z" fill={VERMELHO} />
			</g>
		);
	else if (nome === 'predio')
		d = (
			<g>
				<rect x={-45} y={-70} width={90} height={140} fill={cor} stroke="#fff" strokeWidth={3} />
				{[0, 1, 2, 3].map((r) => [0, 1].map((c) => <rect key={`${r}${c}`} x={-30 + c * 36} y={-56 + r * 32} width={24} height={20} fill="#3b4656" />))}
			</g>
		);
	else
		d = (
			<g>
				<path d="M 0 -60 L 60 50 L -60 50 Z" fill={AMARELO} />
				<text y={38} textAnchor="middle" fontFamily={ARCHIVO} fontSize={60} fill="#111">!</text>
			</g>
		);
	return <g transform={`translate(${x},${y}) scale(${s})`}>{d}</g>;
};
const tRes = (e: Bruto) => {
	const i0 = iniE(e);
	return {ini: i0, imp: itens(e.imprevistos, i0, 3), cofre: e.cofre ? {t: tOpc(e.cofre.idx), texto: str(e.cofre.texto)} : null, fim: fimE(e)};
};
export const sonsReserva = (e: Bruto): Som[] => {
	const fx = tRes(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	fx.imp.forEach((x) => x.t < Infinity && s.push({t: x.t, nome: 'impacto_leve', vol: 0.3}));
	if (fx.cofre && fx.cofre.t < Infinity) {
		s.push({t: fx.cofre.t, nome: 'mecanico', vol: 0.28});
		fx.imp.forEach((_, k) => s.push({t: fx.cofre!.t + 0.6 + k * 0.3, nome: 'cartao1', vol: 0.25}));
		s.push({t: fx.cofre.t + 0.6 + fx.imp.length * 0.3, nome: 'sucesso', vol: 0.22});
	}
	return fimSom(s, fx.fim);
};
export const Reserva: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tRes(e);
	const n = fx.imp.length;
	const xs = n === 1 ? [540] : n === 2 ? [340, 740] : [230, 540, 850];
	const pc = fx.cofre ? pop(t, fx.cofre.t) : 0;
	const pago = (k: number) => (fx.cofre && fx.cofre.t < Infinity ? fx.cofre.t + 0.6 + k * 0.3 : Infinity);
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				{fx.imp.map((x, k) => {
					const p = pop(t, x.t);
					if (p <= 0) return null;
					const ok = t >= pago(k) + 0.35;
					const tr = ok ? 0 : Math.sin(t * 30 + k) * 4;
					return (
						<g key={k} opacity={clamp01(p * 2)} transform={`translate(${tr},0)`}>
							<IconeCoisa nome={str(x.x.icone)} x={xs[k]} y={360} s={clamp01(p)} cor={ok ? '#e8edf3' : '#ffd2cd'} />
							<circle cx={xs[k] + 62} cy={300} r={24} fill={ok ? LARANJA : VERMELHO} />
							<text x={xs[k] + 62} y={312} textAnchor="middle" fontFamily={ARCHIVO} fontSize={32} fill="#fff">{ok ? '✓' : '!'}</text>
						</g>
					);
				})}
				{fx.cofre && pc > 0 && (
					<g transform={`translate(540,${590 + 120 * (1 - clamp01(pc))})`} opacity={clamp01(pc * 2)}>
						<rect x={-120} y={-70} width={240} height={140} rx={18} fill="#3b4656" stroke="#fff" strokeWidth={5} />
						<circle r={38} fill="#2a323e" stroke={AMARELO} strokeWidth={5} />
						<line x1={0} y1={0} x2={0} y2={-30} stroke={AMARELO} strokeWidth={6} transform={`rotate(${t * 200})`} />
						<rect x={-110} y={70} width={30} height={14} fill="#2a323e" />
						<rect x={80} y={70} width={30} height={14} fill="#2a323e" />
					</g>
				)}
				{fx.imp.map((_, k) => {
					const t0 = pago(k);
					const p = lin(t, t0 - 0.3, t0 + 0.35);
					if (p <= 0 || p >= 1) return null;
					const x = 540 + (xs[k] - 540) * p;
					const y = 560 + (380 - 560) * p - Math.sin(p * Math.PI) * 120;
					return <Moeda key={k} x={x} y={y} r={22} />;
				})}
			</Svg>
			{fx.imp.map((x, k) => (
				<Texto key={k} t={t} t0={x.t + 0.1} x={xs[k]} y={480} texto={x.texto} tam={cabe(x.texto, n === 3 ? 280 : 360, 32)} caixa borda={t >= pago(k) + 0.35 ? LARANJA : VERMELHO} />
			))}
			{fx.cofre && fx.cofre.t < Infinity && <Texto t={t} t0={fx.cofre.t + 0.2} x={540} y={690} texto={fx.cofre.texto} tam={cabe(fx.cofre.texto, 860, 40)} caixa />}
		</Moldura>
	);
};

// ================================================================ UBER À NOITE
const tUber = (e: Bruto) => {
	const i0 = iniE(e);
	return {ini: i0, placas: itens(e.placas, i0, 3), ganho: e.ganho ? {t: tOpc(e.ganho.idx), texto: str(e.ganho.texto)} : null, fim: fimE(e)};
};
export const sonsUber = (e: Bruto): Som[] => {
	const fx = tUber(e);
	const s: Som[] = [{t: fx.ini, nome: 'carro_vento', vol: 0.25}];
	fx.placas.forEach((p) => p.t < Infinity && s.push({t: p.t, nome: 'swish', vol: 0.3}));
	if (fx.ganho && fx.ganho.t < Infinity) s.push({t: fx.ganho.t, nome: 'cartao3', vol: 0.3}, {t: fx.ganho.t + 0.6, nome: 'cartao1', vol: 0.25});
	return fimSom(s, fx.fim);
};
export const Uber: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tUber(e);
	const dt = t - fx.ini;
	const quique = Math.sin(t * 18) * 2;
	const placa = (k: number) => {
		const p = fx.placas[k];
		const prox = fx.placas[k + 1]?.t ?? Infinity;
		if (t < p.t) return null;
		let x = 1020 - 360 * suave(lin(t, p.t, p.t + 0.7));
		if (t > prox) x -= 900 * lin(t, prox, prox + 0.8);
		if (x < -200) return null;
		return (
			<g key={k}>
				<rect x={x - 6} y={420} width={12} height={150} fill="#8c96a6" />
				<rect x={x - 150} y={360} width={300} height={80} rx={10} fill="#1f6f3a" stroke="#fff" strokeWidth={4} />
				<foreignObject x={x - 145} y={362} width={290} height={76}>
					<div style={{height: 76, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontFamily: ARCHIVO, fontSize: cabe(p.texto, 270, 34), color: '#fff', lineHeight: 1}}>{p.texto}</div>
				</foreignObject>
			</g>
		);
	};
	const moedas: React.ReactNode[] = [];
	if (fx.ganho && t >= fx.ganho.t)
		for (let k = 0; k < 8; k++) {
			const t0 = fx.ganho.t + k * 0.45;
			const p = lin(t, t0, t0 + 1.1);
			if (p <= 0 || p >= 1) continue;
			moedas.push(
				<g key={k} opacity={1 - p}>
					<Moeda x={440 + (k % 3) * 40} y={480 - 160 * p} r={18} />
				</g>,
			);
		}
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<defs>
					<clipPath id="noite">
						<rect x={130} y={250} width={820} height={420} rx={26} />
					</clipPath>
					<linearGradient id="ceuNoite" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stopColor="#060a1c" />
						<stop offset="1" stopColor="#1b2350" />
					</linearGradient>
					<linearGradient id="farol" x1="0" y1="0" x2="1" y2="0">
						<stop offset="0" stopColor="rgba(255,235,150,0.7)" />
						<stop offset="1" stopColor="rgba(255,235,150,0)" />
					</linearGradient>
				</defs>
				<g clipPath="url(#noite)">
					<rect x={130} y={250} width={820} height={420} fill="url(#ceuNoite)" />
					{Array.from({length: 22}).map((_, k) => (
						<circle key={k} cx={150 + random(`s${k}`) * 780} cy={265 + random(`y${k}`) * 160} r={2 + random(`r${k}`) * 2} fill="#fff" opacity={0.4 + 0.6 * Math.abs(Math.sin(t * 2 + k))} />
					))}
					<circle cx={840} cy={320} r={42} fill="#f5f1d6" />
					<circle cx={858} cy={308} r={36} fill="#1b2350" opacity={0.0} />
					<circle cx={826} cy={312} r={7} fill="#d8d2b0" />
					<circle cx={852} cy={336} r={5} fill="#d8d2b0" />
					{Array.from({length: 12}).map((_, k) => {
						const w = 70 + random(`b${k}`) * 50;
						const hh = 70 + random(`h${k}`) * 110;
						const x = ((k * 110 - dt * 60) % 1320) + 130 + (k * 110 - dt * 60 < 0 ? 1320 : 0) - 100;
						return (
							<g key={k}>
								<rect x={x} y={560 - hh} width={w} height={hh} fill="#0b1030" />
								{[0, 1, 2].map((r) => (
									<rect key={r} x={x + 12} y={560 - hh + 14 + r * 26} width={14} height={12} fill={random(`w${k}${r}`) > 0.5 ? '#ffd86b' : '#1b2350'} />
								))}
							</g>
						);
					})}
					<rect x={130} y={560} width={820} height={110} fill="#1d2129" />
					{Array.from({length: 10}).map((_, k) => (
						<rect key={k} x={130 + ((k * 120 - dt * 420) % 1200 + 1200) % 1200 - 100} y={612} width={60} height={8} fill="#e8e8e8" />
					))}
					{placa(0)}
					{fx.placas.length > 1 && placa(1)}
					{fx.placas.length > 2 && placa(2)}
					<polygon points={`650,${560 + quique} 940,${500 + quique} 940,${620 + quique}`} fill="url(#farol)" />
					<CarroLado x={450} y={575 + quique} s={0.72} cor="#e3e7ef" giro={-dt * 720} />
					{moedas}
				</g>
				<rect x={130} y={250} width={820} height={420} rx={26} fill="none" stroke={CINZA} strokeWidth={3} />
			</Svg>
			{fx.ganho && fx.ganho.t < Infinity && <Texto t={t} t0={fx.ganho.t} x={540} y={690} texto={fx.ganho.texto} tam={cabe(fx.ganho.texto, 860, 40)} caixa />}
		</Moldura>
	);
};

// ================================================================ UNIFORME -> ESCOLAS
const tEsc = (e: Bruto) => ({
	ini: iniE(e),
	camiseta: str(e.camiseta),
	escolas: e.escolas ? {t: tOpc(e.escolas.idx), ate: Math.max(1, Math.min(12, Math.round(Number(e.escolas.ate) || 8))), sufixo: str(e.escolas.sufixo)} : null,
	texto: e.texto ? {t: tOpc(e.texto.idx), texto: str(e.texto.texto)} : null,
	fim: fimE(e),
});
export const sonsEscolas = (e: Bruto): Som[] => {
	const fx = tEsc(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}, {t: fx.ini + 0.3, nome: 'pagina', vol: 0.25}];
	if (fx.escolas && fx.escolas.t < Infinity) for (let k = 0; k < Math.min(8, fx.escolas.ate); k++) s.push({t: fx.escolas.t + k * 0.28, nome: 'tick_a', vol: 0.25});
	if (fx.texto && fx.texto.t < Infinity) s.push({t: fx.texto.t, nome: 'sucesso', vol: 0.25});
	return fimSom(s, fx.fim);
};
export const Escolas: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tEsc(e);
	const ps = mola(t, fx.ini + 0.1);
	const n = fx.escolas ? Math.min(8, fx.escolas.ate) : 0;
	const CX = 540;
	const CY = 420;
	const pos = (k: number) => {
		const a = Math.PI * (1.05 - (1.1 * k) / Math.max(1, n - 1));
		return {x: CX + 390 * Math.cos(a), y: CY + 40 + 200 * Math.sin(a) * (Math.sin(a) > 0 ? 1 : 0.55)};
	};
	const acesas = fx.escolas ? Math.min(n, Math.floor((t - fx.escolas.t) / 0.28) + 1) : 0;
	const cont = fx.escolas && t >= fx.escolas.t ? Math.min(fx.escolas.ate, Math.ceil(((t - fx.escolas.t) / (0.28 * n)) * fx.escolas.ate)) : 0;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				{Array.from({length: n}).map((_, k) => {
					if (k >= acesas || !fx.escolas) return null;
					const p = pop(t, fx.escolas.t + k * 0.28);
					const o = pos(k);
					return (
						<g key={k} opacity={clamp01(p * 2)}>
							<line x1={CX} y1={CY} x2={o.x} y2={o.y} stroke={LARANJA} strokeWidth={4} strokeDasharray="8 8" strokeDashoffset={-t * 40} />
							<g transform={`translate(${o.x},${o.y}) scale(${clamp01(p)})`}>
								<path d="M -46 -6 L 0 -40 L 46 -6 Z" fill={LARANJA} />
								<rect x={-40} y={-6} width={80} height={48} fill="#e8edf3" stroke="#fff" strokeWidth={3} />
								<rect x={-9} y={16} width={18} height={26} fill="#3b4656" />
								{[-28, 18].map((x) => (
									<rect key={x} x={x} y={4} width={12} height={10} fill="#ffd86b" />
								))}
								<line x1={0} y1={-40} x2={0} y2={-66} stroke="#fff" strokeWidth={3} />
								<path d="M 0 -66 L 20 -60 L 0 -54 Z" fill={VERMELHO} />
							</g>
						</g>
					);
				})}
				<g transform={`translate(${CX},${CY}) scale(${clamp01(ps)})`}>
					<path d="M -60 -95 Q 0 -70 60 -95 L 130 -60 L 105 -10 L 75 -25 L 75 95 L -75 95 L -75 -25 L -105 -10 L -130 -60 Z" fill="#f4f6fa" stroke="#fff" strokeWidth={4} />
					<path d="M -30 -88 Q 0 -60 30 -88" stroke={LARANJA} strokeWidth={8} fill="none" />
					<circle cx={-32} cy={-30} r={18} fill={LARANJA} />
					<path d="M -75 60 H 75" stroke={LARANJA} strokeWidth={10} />
				</g>
				{cont > 0 && (
					<g>
						<circle cx={CX + 110} cy={CY - 100} r={44} fill={VERMELHO} stroke="#fff" strokeWidth={4} />
						<text x={CX + 110} y={CY - 84} textAnchor="middle" fontFamily={ARCHIVO} fontSize={46} fill="#fff">{cont}</text>
					</g>
				)}
			</Svg>
			{fx.camiseta && <div style={{position: 'absolute', left: CX - 70, top: CY + 22, width: 140, textAlign: 'center', fontFamily: ARCHIVO, fontSize: cabe(fx.camiseta, 130, 22), color: '#1a1f29', opacity: clamp01(ps)}}>{fx.camiseta}</div>}
			{fx.texto && fx.texto.t < Infinity && <Texto t={t} t0={fx.texto.t} x={540} y={690} texto={fx.texto.texto} tam={cabe(fx.texto.texto, 860, 42)} caixa />}
		</Moldura>
	);
};

// ================================================================ APP DO BANCO
const tApp = (e: Bruto) => {
	const i0 = iniE(e);
	return {ini: i0, produto: str(e.produto), checks: itens(e.checks, i0, 4), fim: fimE(e)};
};
export const sonsAppbanco = (e: Bruto): Som[] => {
	const fx = tApp(e);
	const s: Som[] = [{t: fx.ini, nome: 'deslize', vol: 0.3}];
	fx.checks.forEach((c) => c.t < Infinity && s.push({t: c.t, nome: 'clique', vol: 0.3}, {t: c.t + 0.15, nome: 'ding', vol: 0.18}));
	return fimSom(s, fx.fim);
};
export const Appbanco: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tApp(e);
	const p = mola(t, fx.ini, {damping: 15, stiffness: 120, mass: 0.8});
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 900, transform: `translateY(${200 * (1 - clamp01(p))}px)`}}>
				<Svg>
					<rect x={320} y={240} width={440} height={470} rx={46} fill="#0e1118" stroke="#fff" strokeWidth={5} />
					<rect x={500} y={254} width={80} height={10} rx={5} fill="#333" />
					<rect x={345} y={285} width={390} height={145} rx={22} fill="url(#cartaoApp)" />
					<defs>
						<linearGradient id="cartaoApp" x1="0" y1="0" x2="1" y2="1">
							<stop offset="0" stopColor={LARANJA} />
							<stop offset="1" stopColor="#1c2433" />
						</linearGradient>
					</defs>
					{fx.checks.map((c, k) => {
						const pc = pop(t, c.t);
						const y = 470 + k * 58;
						return (
							<g key={k}>
								<rect x={345} y={y - 24} width={390} height={48} rx={12} fill="rgba(255,255,255,0.06)" />
								<circle cx={378} cy={y} r={17} fill={pc > 0 ? LARANJA : 'none'} stroke={pc > 0 ? LARANJA : CINZA} strokeWidth={3} />
								{pc > 0 && <path d={`M 369 ${y} l 7 7 l 12 -14`} stroke="#fff" strokeWidth={4} fill="none" strokeDasharray={40} strokeDashoffset={40 * (1 - clamp01(pc))} />}
							</g>
						);
					})}
				</Svg>
				<div style={{position: 'absolute', left: 365, top: 300, width: 350, fontFamily: ARCHIVO, fontSize: cabe(fx.produto, 340, 52), color: '#fff', lineHeight: 1}}>{fx.produto}</div>
				{fx.checks.map((c, k) =>
					t >= c.t ? (
						<div key={k} style={{position: 'absolute', left: 408, top: 470 + k * 58 - 20, width: 320, height: 40, display: 'flex', alignItems: 'center', fontFamily: ARCHIVO, fontSize: cabe(c.texto, 310, 28), color: '#fff', opacity: clamp01(pop(t, c.t) * 2)}}>{c.texto}</div>
					) : null,
				)}
			</div>
		</Moldura>
	);
};
