import React from 'react';
import {random, useCurrentFrame} from 'remotion';
import {ARCHIVO} from '../fontes';
import {Bruto, cabe, clamp01, FPS, lin, mola, Som, suave, ta, tfim} from '../tempo';
import {AMARELO, Boneco, BRANCO, CINZA, LARANJA, Moeda, Moldura, str, Texto, tOpc, VERMELHO} from './Economia';

// EFEITOS NOVOS de 03/12/2026 — parte 3 (ep. 1 de finanças). Cada um desenha a coisa dita. Textos só do efeitos.json.
//   prazo        -> calendário de dias: enchem verdes até a linha do PRAZO; os dias a mais ficam vermelhos e pingam moedas
//                   {"tipo":"prazo","idx","rotulo","prazo":{"idx","dias","texto"},"real":{"idx","dias","texto"},"perda":{"idx","texto"},"fim_idx"}
//   boladeneve   -> bola de neve rolando morro abaixo; cada item gruda nela e ela cresce e avermelha
//                   {"tipo":"boladeneve","idx","rotulo","itens":[{"idx","texto"}] (até 4),"fim_idx"}
//   combustivel  -> foguete (a empresa) subindo enquanto o marcador de combustível (capital de giro) cai;
//                   "extras" = galões remendando; "acaba" = zera, apaga o fogo e ele cai
//                   {"tipo":"combustivel","idx","rotulo","sobe":{"idx","texto"},"extras":[{"idx","texto"}] (até 3),"acaba":{"idx","texto"},"fim_idx"}
//   inflacao     -> gráfico: a linha dos PREÇOS dispara, a do SALÁRIO quase não sobe; o buraco entre elas fica vermelho
//                   {"tipo":"inflacao","idx","rotulo","precos":{"idx","texto"},"salario":{"idx","texto"},"gap":{"idx","texto"},"fim_idx"}
//   quebracabeca -> peças de quebra-cabeça encaixando (cada uma no seu lugar); no "final" tudo acende
//                   {"tipo":"quebracabeca","idx","rotulo","pecas":[{"idx","texto"}] (2-4),"final":{"idx","texto"},"fim_idx"}
//   sufoco       -> boletos caindo e empilhando em cima do bonequinho (ele afunda); "porta" = oportunidade brilhando que ele não alcança
//                   {"tipo":"sufoco","idx","rotulo","contas":[{"idx","texto"}] (até 4),"porta":{"idx","texto"},"fim_idx"}
//   coracao      -> coração dividido: no "maior" um lado engole o outro; "fala" = criança com balão de fala
//                   {"tipo":"coracao","idx","rotulo","maior":{"idx","texto"},"menor":{"idx","texto"},"fala":{"idx","texto"},"fim_idx"}
//   calculadora  -> calculadora com teclas sendo apertadas; cada "linhas" sai na fita; "resultado" aparece no visor
//                   {"tipo":"calculadora","idx","rotulo","linhas":[{"idx","texto"}] (até 4),"resultado":{"idx","texto"},"fim_idx"}

const lista = (v: unknown): Bruto[] => (Array.isArray(v) ? (v as Bruto[]) : []);
const iniE = (e: Bruto) => ta(e.idx) - 0.05;
const fimE = (e: Bruto) => tfim(e.fim_idx);
const fora = (t: number, e: Bruto) => t < iniE(e) || t > fimE(e) + 0.35;
const pop = (t: number, t0: number) => (t0 < Infinity ? mola(t, t0, {damping: 12, stiffness: 190, mass: 0.6}) : 0);
const itens = (v: unknown, i0: number, max: number) =>
	lista(v)
		.slice(0, max)
		.map((x, k) => ({t: typeof x.idx === 'number' ? ta(x.idx) : i0 + 0.3 + 0.4 * k, texto: str(x.texto), x}));
const opc = (v: Bruto | undefined) => (v ? {t: tOpc(v.idx), texto: str(v.texto)} : null);
const Svg: React.FC<{children: React.ReactNode}> = ({children}) => (
	<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
		{children}
	</svg>
);
const fimSom = (s: Som[], t: number) => {
	s.push({t, nome: 'whoosh_curto', vol: 0.22});
	return s;
};
const Caixinha: React.FC<{x: number; y: number; w: number; h: number; texto: string; tam: number; cor?: string; op?: number; giro?: number}> = ({x, y, w, h, texto, tam, cor = '#fff', op = 1, giro = 0}) => (
	<div style={{position: 'absolute', left: x - w / 2, top: y - h / 2, width: w, height: h, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontFamily: ARCHIVO, fontSize: tam, lineHeight: 1.02, color: cor, opacity: op, transform: `rotate(${giro}deg)`}}>{texto}</div>
);

// ================================================================ PRAZO (dias a mais = prejuízo)
const tPrazo = (e: Bruto) => {
	const dias = (v: Bruto | undefined, d: number) => Math.max(1, Math.min(14, Math.round(Number(v?.dias) || d)));
	const p = dias(e.prazo, 10);
	return {
		ini: iniE(e),
		prazo: {t: tOpc(e.prazo?.idx), dias: p, texto: str(e.prazo?.texto)},
		real: {t: tOpc(e.real?.idx), dias: Math.max(p, dias(e.real, p + 2)), texto: str(e.real?.texto)},
		perda: opc(e.perda),
		fim: fimE(e),
	};
};
export const sonsPrazo = (e: Bruto): Som[] => {
	const fx = tPrazo(e);
	const s: Som[] = [{t: fx.ini, nome: 'pagina', vol: 0.28}];
	if (fx.prazo.t < Infinity) for (let k = 0; k < fx.prazo.dias; k++) s.push({t: fx.prazo.t + k * 0.13, nome: 'tick_a', vol: 0.18});
	if (fx.real.t < Infinity) for (let k = 0; k < fx.real.dias - fx.prazo.dias; k++) s.push({t: fx.real.t + k * 0.3, nome: 'impacto_leve', vol: 0.28});
	if (fx.perda && fx.perda.t < Infinity) s.push({t: fx.perda.t, nome: 'zero', vol: 0.28});
	return fimSom(s, fx.fim);
};
export const Prazo: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tPrazo(e);
	const N = fx.real.dias;
	const POR = 7;
	const Q = 92;
	const G = 14;
	const linhas = Math.ceil(N / POR);
	const X0 = 540 - (POR * Q + (POR - 1) * G) / 2;
	const Y0 = linhas > 1 ? 330 : 390;
	const pos = (k: number) => ({x: X0 + (k % POR) * (Q + G), y: Y0 + Math.floor(k / POR) * (Q + G + 18)});
	const cheio = (k: number) => {
		if (k < fx.prazo.dias) return fx.prazo.t < Infinity ? lin(t, fx.prazo.t + k * 0.13, fx.prazo.t + k * 0.13 + 0.2) : 0;
		return fx.real.t < Infinity ? lin(t, fx.real.t + (k - fx.prazo.dias) * 0.3, fx.real.t + (k - fx.prazo.dias) * 0.3 + 0.25) : 0;
	};
	const marc = pos(fx.prazo.dias - 1);
	const pm = pop(t, fx.prazo.t + fx.prazo.dias * 0.13);
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				{Array.from({length: N}).map((_, k) => {
					const o = pos(k);
					const c = cheio(k);
					const extra = k >= fx.prazo.dias;
					const cor = extra ? VERMELHO : LARANJA;
					const treme = extra && c >= 1 ? Math.sin(t * 30 + k) * 2 : 0;
					return (
						<g key={k} transform={`translate(${treme},0)`}>
							<rect x={o.x} y={o.y} width={Q} height={Q} rx={14} fill="#141924" stroke={c > 0 ? cor : CINZA} strokeWidth={4} />
							<rect x={o.x} y={o.y + Q * (1 - c)} width={Q} height={Q * c} rx={14} fill={cor} opacity={0.85} />
							<text x={o.x + Q / 2} y={o.y + Q / 2 + 14} textAnchor="middle" fontFamily={ARCHIVO} fontSize={38} fill="#fff">{k + 1}</text>
							{extra && c >= 1 &&
								[0, 1].map((j) => {
									const q = ((t - fx.real.t) * 0.8 + j * 0.5 + k * 0.13) % 1;
									return <Moeda key={j} x={o.x + 30 + j * 30} y={o.y + Q + 10 + q * 120} r={12} op={1 - q} />;
								})}
						</g>
					);
				})}
				{pm > 0 && (
					<g opacity={clamp01(pm * 2)}>
						<line x1={marc.x + Q + G / 2} x2={marc.x + Q + G / 2} y1={marc.y - 28} y2={marc.y + Q + 16} stroke={AMARELO} strokeWidth={6} />
						<path d={`M ${marc.x + Q + G / 2} ${marc.y - 28} l 36 10 l -36 10 Z`} fill={AMARELO} />
					</g>
				)}
			</Svg>
			{fx.prazo.texto && <Texto t={t} t0={fx.prazo.t + fx.prazo.dias * 0.13} x={Math.min(880, marc.x + Q + 60)} y={marc.y + Q + 62} texto={fx.prazo.texto} tam={cabe(fx.prazo.texto, 240, 30)} caixa borda={AMARELO} />}
			{fx.real.texto && fx.real.t < Infinity && <Texto t={t} t0={fx.real.t + 0.2} x={540} y={Y0 - 40 - (linhas > 1 ? 0 : 0)} texto={fx.real.texto} tam={cabe(fx.real.texto, 500, 32)} caixa borda={VERMELHO} />}
			{fx.perda && fx.perda.t < Infinity && <Texto t={t} t0={fx.perda.t} x={540} y={690} texto={fx.perda.texto} tam={cabe(fx.perda.texto, 860, 44)} caixa cor={VERMELHO} borda={VERMELHO} />}
		</Moldura>
	);
};

// ================================================================ BOLA DE NEVE
const tBola = (e: Bruto) => {
	const i0 = iniE(e);
	return {ini: i0, itens: itens(e.itens, i0, 4), fim: fimE(e)};
};
export const sonsBoladeneve = (e: Bruto): Som[] => {
	const fx = tBola(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh', vol: 0.22}];
	fx.itens.forEach((x) => x.t < Infinity && s.push({t: x.t + 0.35, nome: 'impacto_leve', vol: 0.3}));
	return fimSom(s, fx.fim);
};
export const Boladeneve: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tBola(e);
	const A = {x: 130, y: 300};
	const B = {x: 960, y: 650};
	const prog = suave(lin(t, fx.ini + 0.2, fx.fim));
	const grudados = fx.itens.filter((x) => t >= x.t + 0.35).length;
	const r = 34 + grudados * 20 + 10 * prog;
	const bx = A.x + 60 + (B.x - A.x - 160) * prog;
	const by = A.y + ((B.y - A.y) * (bx - A.x)) / (B.x - A.x) - r - 4;
	const giro = ((bx - A.x) / r) * 57;
	const verm = clamp01(grudados / Math.max(1, fx.itens.length));
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<path d={`M ${A.x} ${A.y} L ${B.x} ${B.y} L ${B.x} 700 L ${A.x} 700 Z`} fill="rgba(255,255,255,0.10)" />
				<line x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="#e8edf3" strokeWidth={8} strokeLinecap="round" />
				{[0, 1, 2, 3, 4].map((k) => (
					<path key={k} d={`M ${bx - r - 20 - k * 22} ${by + r * 0.3 - k * 8} l -30 ${-6 - k * 2}`} stroke="rgba(255,255,255,0.5)" strokeWidth={4} strokeLinecap="round" opacity={0.6 - k * 0.1} />
				))}
				<g transform={`translate(${bx},${by})`}>
					<circle r={r} fill={`rgb(${235 + 20 * verm},${238 - 140 * verm},${245 - 160 * verm})`} stroke="#fff" strokeWidth={4} />
					<g transform={`rotate(${giro})`}>
						<path d={`M ${-r * 0.6} ${-r * 0.2} q ${r * 0.3} ${-r * 0.3} ${r * 0.6} 0`} stroke="rgba(120,140,170,0.6)" strokeWidth={4} fill="none" />
						<path d={`M ${-r * 0.1} ${r * 0.4} q ${r * 0.3} ${-r * 0.2} ${r * 0.6} 0`} stroke="rgba(120,140,170,0.6)" strokeWidth={4} fill="none" />
						{fx.itens.slice(0, grudados).map((_, k) => (
							<rect key={k} x={-14} y={-r + 6} width={28} height={18} rx={4} fill={VERMELHO} transform={`rotate(${k * 90 + 20})`} />
						))}
					</g>
				</g>
			</Svg>
			{fx.itens.map((x, k) => {
				if (t < x.t) return null;
				const voa = lin(t, x.t + 0.15, x.t + 0.45);
				const visto = t < x.t + 1.6;
				const ultimo = k === grudados - 1;
				const lx = 220 + k * 190;
				const ly = 690 - k * 0;
				if (!visto && !ultimo) return null;
				return (
					<div key={k} style={{position: 'absolute', left: 0, top: 0, opacity: visto ? 1 - 0.3 * voa : 1}}>
						<Texto t={t} t0={x.t} x={visto ? lx + (bx - lx) * voa * 0.0 : 540} y={visto ? ly : 720} texto={x.texto} tam={cabe(x.texto, visto ? 300 : 860, visto ? 32 : 40)} caixa borda={VERMELHO} />
					</div>
				);
			})}
		</Moldura>
	);
};

// ================================================================ COMBUSTÍVEL (crescer sem capital de giro)
const tComb = (e: Bruto) => {
	const i0 = iniE(e);
	return {ini: i0, sobe: opc(e.sobe), extras: itens(e.extras, i0, 3), acaba: opc(e.acaba), fim: fimE(e)};
};
export const sonsCombustivel = (e: Bruto): Som[] => {
	const fx = tComb(e);
	const s: Som[] = [{t: fx.ini, nome: 'riser', vol: 0.25}];
	fx.extras.forEach((x) => x.t < Infinity && s.push({t: x.t, nome: 'carga', vol: 0.25}));
	if (fx.acaba && fx.acaba.t < Infinity) s.push({t: fx.acaba.t, nome: 'zero', vol: 0.3}, {t: fx.acaba.t + 0.5, nome: 'baque', vol: 0.28});
	return fimSom(s, fx.fim);
};
export const Combustivel: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tComb(e);
	const t0 = fx.sobe && fx.sobe.t < Infinity ? fx.sobe.t : fx.ini;
	const tz = fx.acaba && fx.acaba.t < Infinity ? fx.acaba.t : fx.fim;
	let nivel = 1 - lin(t, t0, tz);
	fx.extras.forEach((x) => {
		if (t >= x.t) nivel += 0.12 * (1 - lin(t, x.t + 0.4, tz));
	});
	nivel = clamp01(nivel);
	const acabou = fx.acaba && t >= fx.acaba.t;
	const pa = acabou ? lin(t, fx.acaba!.t, fx.acaba!.t + 1.2) : 0;
	const sob = lin(t, t0, tz);
	const rx = 330 + 60 * sob;
	const ry = 600 - 250 * suave(sob) + 160 * pa * pa;
	const giro = 12 + 90 * suave(pa);
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				{Array.from({length: 6}).map((_, k) => (
					<circle key={k} cx={rx - 40 - k * 18 + Math.sin(t * 3 + k) * 6} cy={ry + 90 + k * 22} r={12 + k * 4} fill="rgba(200,205,215,0.25)" opacity={acabou ? 0.6 : 0.35} />
				))}
				<g transform={`translate(${rx},${ry}) rotate(${giro})`}>
					{!acabou && <path d={`M -16 70 Q 0 ${120 + Math.sin(t * 40) * 14} 16 70 Z`} fill={AMARELO} />}
					{!acabou && <path d={`M -10 70 Q 0 ${100 + Math.sin(t * 50) * 10} 10 70 Z`} fill="#fff" />}
					<path d="M 0 -90 Q 40 -50 34 40 L 34 70 L -34 70 L -34 40 Q -40 -50 0 -90 Z" fill="#e8edf3" stroke="#fff" strokeWidth={4} />
					<circle cy={-20} r={16} fill="#3a6cff" stroke="#fff" strokeWidth={4} />
					<path d="M -34 20 L -60 75 L -34 65 Z M 34 20 L 60 75 L 34 65 Z" fill={acabou ? VERMELHO : LARANJA} />
				</g>
				<rect x={820} y={270} width={80} height={380} rx={20} fill="#141924" stroke="#fff" strokeWidth={4} />
				<rect x={830} y={280 + 360 * (1 - nivel)} width={60} height={360 * nivel} rx={14} fill={nivel < 0.25 ? VERMELHO : LARANJA} />
				<text x={860} y={680} textAnchor="middle" fontFamily={ARCHIVO} fontSize={32} fill={nivel < 0.25 ? VERMELHO : '#fff'}>{`${Math.round(nivel * 100)}%`}</text>
				{fx.extras.map((x, k) => {
					const p = pop(t, x.t);
					if (p <= 0) return null;
					return (
						<g key={k} transform={`translate(760,${330 + k * 90}) scale(${clamp01(p)})`}>
							<rect x={-24} y={-26} width={48} height={56} rx={8} fill={VERMELHO} stroke="#fff" strokeWidth={3} />
							<rect x={-8} y={-38} width={16} height={14} fill="#fff" />
						</g>
					);
				})}
			</Svg>
			{fx.sobe && fx.sobe.t < Infinity && !acabou && <Texto t={t} t0={fx.sobe.t} x={330} y={300} texto={fx.sobe.texto} tam={cabe(fx.sobe.texto, 400, 36)} caixa />}
			{fx.extras.map((x, k) => (
				<Texto key={k} t={t} t0={x.t + 0.1} x={590} y={346 + k * 90} texto={x.texto} tam={cabe(x.texto, 260, 28)} caixa borda={VERMELHO} />
			))}
			{fx.acaba && fx.acaba.t < Infinity && <Texto t={t} t0={fx.acaba.t + 0.2} x={400} y={690} texto={fx.acaba.texto} tam={cabe(fx.acaba.texto, 560, 40)} caixa cor={VERMELHO} borda={VERMELHO} />}
		</Moldura>
	);
};

// ================================================================ INFLAÇÃO (preços x salário)
const tInf = (e: Bruto) => ({ini: iniE(e), precos: opc(e.precos), salario: opc(e.salario), gap: opc(e.gap), fim: fimE(e)});
export const sonsInflacao = (e: Bruto): Som[] => {
	const fx = tInf(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	if (fx.precos && fx.precos.t < Infinity) s.push({t: fx.precos.t, nome: 'riser', vol: 0.25});
	if (fx.salario && fx.salario.t < Infinity) s.push({t: fx.salario.t, nome: 'deslize', vol: 0.25});
	if (fx.gap && fx.gap.t < Infinity) s.push({t: fx.gap.t, nome: 'pressao', vol: 0.25});
	return fimSom(s, fx.fim);
};
export const Inflacao: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tInf(e);
	const X0 = 190;
	const X1 = 880;
	const Y0 = 640;
	const preco = (f: number) => Y0 - 30 - 300 * Math.pow(f, 1.6);
	const sal = (f: number) => Y0 - 30 - 55 * f;
	const pp = fx.precos ? lin(t, fx.precos.t, fx.precos.t + 1.6) : 0;
	const ps = fx.salario ? lin(t, fx.salario.t, fx.salario.t + 1.6) : 0;
	const pg = fx.gap ? pop(t, fx.gap.t) : 0;
	const linha = (fn: (f: number) => number, p: number) => {
		const pts: string[] = [];
		for (let k = 0; k <= 30; k++) {
			const f = (k / 30) * p;
			pts.push(`${X0 + (X1 - X0) * f},${fn(f)}`);
		}
		return pts.join(' ');
	};
	const area = () => {
		const a: string[] = [];
		const b: string[] = [];
		for (let k = 0; k <= 30; k++) {
			const f = k / 30;
			a.push(`${X0 + (X1 - X0) * f},${preco(f)}`);
			b.unshift(`${X0 + (X1 - X0) * f},${sal(f)}`);
		}
		return [...a, ...b].join(' ');
	};
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<line x1={X0} y1={Y0} x2={X1 + 20} y2={Y0} stroke={CINZA} strokeWidth={4} />
				<line x1={X0} y1={Y0} x2={X0} y2={270} stroke={CINZA} strokeWidth={4} />
				{pg > 0 && <polygon points={area()} fill={VERMELHO} opacity={0.22 + 0.1 * Math.sin(t * 6)} />}
				{pp > 0 && <polyline points={linha(preco, pp)} fill="none" stroke={VERMELHO} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />}
				{ps > 0 && <polyline points={linha(sal, ps)} fill="none" stroke={LARANJA} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />}
				{pp > 0 &&
					[0.3, 0.6, 0.9].map((f) =>
						pp >= f ? (
							<g key={f} transform={`translate(${X0 + (X1 - X0) * f},${preco(f) - 34}) scale(${clamp01(pop(t, fx.precos!.t + f * 1.6))})`}>
								<path d="M -26 -16 L 18 -16 L 32 0 L 18 16 L -26 16 Z" fill="#f2efe6" />
								<text x={-4} y={9} textAnchor="middle" fontFamily={ARCHIVO} fontSize={22} fill={VERMELHO}>$</text>
							</g>
						) : null,
					)}
				{pg > 0 && (
					<g opacity={clamp01(pg * 2)}>
						<path d={`M ${X1 - 20} ${preco(1) + 16} L ${X1 - 20} ${sal(1) - 16}`} stroke="#fff" strokeWidth={5} />
						<path d={`M ${X1 - 34} ${preco(1) + 30} l 14 -14 l 14 14 M ${X1 - 34} ${sal(1) - 30} l 14 14 l 14 -14`} stroke="#fff" strokeWidth={5} fill="none" />
					</g>
				)}
			</Svg>
			{fx.precos && fx.precos.t < Infinity && <Texto t={t} t0={fx.precos.t + 0.8} x={560} y={300} texto={fx.precos.texto} tam={cabe(fx.precos.texto, 360, 34)} caixa borda={VERMELHO} />}
			{fx.salario && fx.salario.t < Infinity && <Texto t={t} t0={fx.salario.t + 0.8} x={680} y={700} texto={fx.salario.texto} tam={cabe(fx.salario.texto, 360, 34)} caixa />}
			{fx.gap && fx.gap.t < Infinity && <Texto t={t} t0={fx.gap.t} x={560} y={470} texto={fx.gap.texto} tam={cabe(fx.gap.texto, 420, 36)} caixa cor={VERMELHO} borda={VERMELHO} />}
		</Moldura>
	);
};

// ================================================================ QUEBRA-CABEÇA (organização)
const tQc = (e: Bruto) => {
	const i0 = iniE(e);
	return {ini: i0, pecas: itens(e.pecas, i0, 4), final: opc(e.final), fim: fimE(e)};
};
export const sonsQuebracabeca = (e: Bruto): Som[] => {
	const fx = tQc(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	fx.pecas.forEach((x) => x.t < Infinity && s.push({t: x.t + 0.4, nome: 'junta', vol: 0.32}));
	if (fx.final && fx.final.t < Infinity) s.push({t: fx.final.t, nome: 'sucesso', vol: 0.28});
	return fimSom(s, fx.fim);
};
export const Quebracabeca: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tQc(e);
	const n = Math.max(2, fx.pecas.length);
	const W = n === 2 ? 300 : 260;
	const H = n <= 2 ? 260 : 170;
	const cols = 2;
	const X0 = 540 - W;
	const Y0 = n <= 2 ? 300 : 280;
	const pf = fx.final ? pop(t, fx.final.t) : 0;
	const cores = [LARANJA, '#3a6cff', AMARELO, '#c74bff'];
	const de = [
		[-500, -300],
		[600, -280],
		[-520, 400],
		[560, 420],
	];
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<rect x={X0 - 14} y={Y0 - 14} width={W * cols + 28} height={H * Math.ceil(n / 2) + 28} rx={20} fill="rgba(255,255,255,0.05)" stroke={pf > 0 ? LARANJA : CINZA} strokeWidth={pf > 0 ? 6 : 3} strokeDasharray={pf > 0 ? undefined : '12 10'} />
				{fx.pecas.map((x, k) => {
					const p = mola(t, x.t, {damping: 13, stiffness: 140, mass: 0.7});
					if (p <= 0) return null;
					const cx = X0 + (k % cols) * W;
					const cy = Y0 + Math.floor(k / cols) * H;
					const dx = de[k][0] * (1 - p);
					const dy = de[k][1] * (1 - p);
					const g = (1 - clamp01(p)) * (k % 2 ? 40 : -40);
					const tabR = k % cols === 0;
					const tabB = k < 2 && n > 2;
					return (
						<g key={k} transform={`translate(${dx},${dy}) rotate(${g} ${cx + W / 2} ${cy + H / 2})`}>
							<rect x={cx + 4} y={cy + 4} width={W - 8} height={H - 8} rx={14} fill={cores[k]} stroke="#fff" strokeWidth={4} />
							{tabR && <circle cx={cx + W - 2} cy={cy + H / 2} r={26} fill={cores[k]} stroke="#fff" strokeWidth={4} />}
							{tabR && <rect x={cx + W - 30} y={cy + H / 2 - 22} width={26} height={44} fill={cores[k]} />}
							{tabB && <circle cx={cx + W / 2} cy={cy + H - 2} r={26} fill={cores[k]} stroke="#fff" strokeWidth={4} />}
							{tabB && <rect x={cx + W / 2 - 22} y={cy + H - 30} width={44} height={26} fill={cores[k]} />}
						</g>
					);
				})}
			</Svg>
			{fx.pecas.map((x, k) => {
				const p = mola(t, x.t, {damping: 13, stiffness: 140, mass: 0.7});
				if (p <= 0) return null;
				const cx = X0 + (k % cols) * W + W / 2 + de[k][0] * (1 - p);
				const cy = Y0 + Math.floor(k / cols) * H + H / 2 + de[k][1] * (1 - p);
				return <Caixinha key={k} x={cx} y={cy} w={W - 40} h={H - 30} texto={x.texto} tam={cabe(x.texto, W - 50, 36)} cor={k === 2 ? '#1a1410' : '#fff'} giro={(1 - clamp01(p)) * (k % 2 ? 40 : -40)} />;
			})}
			{fx.final && fx.final.t < Infinity && <Texto t={t} t0={fx.final.t} x={540} y={690} texto={fx.final.texto} tam={cabe(fx.final.texto, 860, 42)} caixa />}
		</Moldura>
	);
};

// ================================================================ SUFOCO (boletos empilhando x oportunidade)
const tSuf = (e: Bruto) => {
	const i0 = iniE(e);
	return {ini: i0, contas: itens(e.contas, i0, 4), porta: opc(e.porta), fim: fimE(e)};
};
export const sonsSufoco = (e: Bruto): Som[] => {
	const fx = tSuf(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	fx.contas.forEach((x) => x.t < Infinity && s.push({t: x.t + 0.35, nome: 'baque', vol: 0.26}));
	if (fx.porta && fx.porta.t < Infinity) s.push({t: fx.porta.t, nome: 'brilho', vol: 0.3});
	return fimSom(s, fx.fim);
};
export const Sufoco: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tSuf(e);
	const CH = 660;
	const caidas = fx.contas.filter((x) => t >= x.t + 0.35).length;
	const esmaga = 1 - 0.09 * caidas;
	const pp = fx.porta ? pop(t, fx.porta.t) : 0;
	const topoBoneco = CH - 100 * 1.25 * esmaga;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<rect x={150} y={CH} width={780} height={6} fill={CINZA} />
				{pp > 0 && (
					<g opacity={clamp01(pp * 2)}>
						{Array.from({length: 7}).map((_, k) => (
							<path key={k} d="M 790 520 L 770 330 L 810 330 Z" fill="rgba(255,220,110,0.2)" transform={`rotate(${-60 + k * 20 + Math.sin(t * 2) * 4} 790 520)`} />
						))}
						<rect x={720} y={380} width={140} height={280} rx={10} fill="#ffe9a8" stroke="#fff" strokeWidth={5} />
						<rect x={720} y={380} width={140 * (0.4 + 0.1 * Math.sin(t * 2))} height={280} fill="#3b4656" stroke="#fff" strokeWidth={3} />
					</g>
				)}
				<g transform={`translate(330,${CH}) scale(1.25,${1.25 * esmaga})`}>
					<Boneco x={0} y={0} s={1} passo={pp > 0 ? Math.sin(t * 20) * 0.6 : 0} />
				</g>
				{fx.contas.map((x, k) => {
					if (t < x.t) return null;
					const p = lin(t, x.t, x.t + 0.35);
					const yf = topoBoneco - 34 - k * 66;
					const y = 200 + (yf - 200) * p * p;
					const g = (k % 2 ? 6 : -5) + (p < 1 ? (1 - p) * 30 : 0);
					return (
						<g key={k} transform={`translate(330,${y}) rotate(${g})`}>
							<rect x={-130} y={-30} width={260} height={60} rx={6} fill="#f2efe6" stroke="#fff" strokeWidth={2} />
							<rect x={-120} y={-22} width={40} height={44} fill={VERMELHO} opacity={0.85} />
						</g>
					);
				})}
			</Svg>
			{fx.contas.map((x, k) => {
				if (t < x.t) return null;
				const p = lin(t, x.t, x.t + 0.35);
				const yf = topoBoneco - 34 - k * 66;
				const y = 200 + (yf - 200) * p * p;
				return <Caixinha key={k} x={350} y={y} w={200} h={54} texto={x.texto} tam={cabe(x.texto, 190, 26)} cor="#1a1410" giro={(k % 2 ? 6 : -5) + (p < 1 ? (1 - p) * 30 : 0)} />;
			})}
			{fx.porta && fx.porta.t < Infinity && <Texto t={t} t0={fx.porta.t + 0.2} x={790} y={350} texto={fx.porta.texto} tam={cabe(fx.porta.texto, 330, 34)} caixa />}
		</Moldura>
	);
};

// ================================================================ CORAÇÃO DIVIDIDO
const tCor = (e: Bruto) => ({ini: iniE(e), maior: opc(e.maior), menor: opc(e.menor), fala: opc(e.fala), fim: fimE(e)});
export const sonsCoracao = (e: Bruto): Som[] => {
	const fx = tCor(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	if (fx.maior && fx.maior.t < Infinity) s.push({t: fx.maior.t, nome: 'estica', vol: 0.3});
	if (fx.fala && fx.fala.t < Infinity) s.push({t: fx.fala.t, nome: 'pagina', vol: 0.25});
	return fimSom(s, fx.fim);
};
export const Coracao: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tCor(e);
	const pm = fx.maior && fx.maior.t < Infinity ? suave(lin(t, fx.maior.t, fx.maior.t + 1.0)) : 0;
	const pf = fx.fala ? pop(t, fx.fala.t) : 0;
	const bate = 1 + 0.04 * Math.max(0, Math.sin(t * 7)) ** 6;
	const div = 540 + 160 * pm;
	const CX = 480;
	const heart = `M ${CX} 640 C ${CX - 120} 560, ${CX - 260} 470, ${CX - 260} 370 C ${CX - 260} 290, ${CX - 200} 250, ${CX - 130} 250 C ${CX - 70} 250, ${CX - 20} 290, ${CX} 330 C ${CX + 20} 290, ${CX + 70} 250, ${CX + 130} 250 C ${CX + 200} 250, ${CX + 260} 290, ${CX + 260} 370 C ${CX + 260} 470, ${CX + 120} 560, ${CX} 640 Z`;
	const d = div - 60;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<defs>
					<clipPath id={`cor${e.idx}`}>
						<path d={heart} />
					</clipPath>
				</defs>
				<g transform={`translate(${CX},445) scale(${bate}) translate(${-CX},-445)`}>
					<g clipPath={`url(#cor${e.idx})`}>
						<rect x={0} y={200} width={d} height={500} fill={LARANJA} />
						<rect x={d} y={200} width={1080} height={500} fill="#ff6b8a" />
						<line x1={d} x2={d} y1={200} y2={700} stroke="#fff" strokeWidth={6} strokeDasharray="14 10" />
					</g>
					<path d={heart} fill="none" stroke="#fff" strokeWidth={6} />
				</g>
				<Boneco x={870} y={640} s={0.85} />
				{pf > 0 && (
					<g transform={`translate(0,0)`} opacity={clamp01(pf * 2)}>
						<path d="M 830 470 L 860 540 L 870 470 Z" fill="#f4f6fa" />
					</g>
				)}
			</Svg>
			{fx.maior && fx.maior.t < Infinity && <Caixinha x={(CX - 260 + d) / 2 + 10} y={420} w={Math.max(120, d - (CX - 260) - 40)} h={90} texto={fx.maior.texto} tam={cabe(fx.maior.texto, Math.max(120, d - (CX - 260) - 50), 44)} op={clamp01(pop(t, fx.maior.t) * 2)} />}
			{fx.menor && fx.menor.t < Infinity && <Texto t={t} t0={fx.menor.t} x={760} y={690} texto={fx.menor.texto} tam={cabe(fx.menor.texto, 300, 32)} caixa borda="#ff6b8a" />}
			{fx.fala && pf > 0 && (
				<div style={{position: 'absolute', left: 700, top: 300, width: 320, padding: '18px 20px', borderRadius: 26, background: '#f4f6fa', fontFamily: ARCHIVO, fontSize: cabe(fx.fala.texto, 280, 32), lineHeight: 1.08, color: '#1a1f29', textAlign: 'center', boxSizing: 'border-box', transform: `scale(${clamp01(pf)})`, transformOrigin: '160px 170px'}}>{`“${fx.fala.texto}”`}</div>
			)}
		</Moldura>
	);
};

// ================================================================ CALCULADORA
const tCalc = (e: Bruto) => {
	const i0 = iniE(e);
	return {ini: i0, linhas: itens(e.linhas, i0, 4), resultado: opc(e.resultado), fim: fimE(e)};
};
export const sonsCalculadora = (e: Bruto): Som[] => {
	const fx = tCalc(e);
	const s: Som[] = [];
	for (let k = 0; k < 6; k++) s.push({t: fx.ini + 0.1 + k * 0.16, nome: 'clique', vol: 0.2});
	fx.linhas.forEach((x) => x.t < Infinity && s.push({t: x.t, nome: 'escrever', vol: 0.25}));
	if (fx.resultado && fx.resultado.t < Infinity) s.push({t: fx.resultado.t, nome: 'ding', vol: 0.3});
	return fimSom(s, fx.fim);
};
export const Calculadora: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tCalc(e);
	const tecla = Math.floor(random(`k${Math.floor(t * 6)}`) * 16);
	const pr = fx.resultado ? pop(t, fx.resultado.t) : 0;
	const visor = pr > 0 ? fx.resultado!.texto : [...fx.linhas].reverse().find((x) => t >= x.t)?.texto ?? '0';
	const pl = (k: number) => pop(t, fx.linhas[k].t);
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<rect x={120} y={290} width={300} height={360} rx={8} fill="#f2efe6" />
				{[0, 1, 2, 3, 4, 5].map((k) => (
					<line key={k} x1={140} x2={400} y1={350 + k * 58} y2={350 + k * 58} stroke="#d6d0c2" strokeWidth={2} />
				))}
				<rect x={480} y={250} width={420} height={420} rx={34} fill="#1c222d" stroke="#fff" strokeWidth={5} />
				<rect x={510} y={278} width={360} height={100} rx={14} fill={pr > 0 ? '#c9e8c0' : '#a9b8a0'} />
				{Array.from({length: 16}).map((_, k) => {
					const c = k % 4;
					const r = Math.floor(k / 4);
					const ativo = k === tecla && t < (fx.resultado?.t ?? Infinity);
					const igual = k === 15 && pr > 0 && t < fx.resultado!.t + 0.3;
					return <rect key={k} x={516 + c * 88} y={400 + r * 64} width={74} height={52} rx={12} fill={ativo || igual ? LARANJA : k === 15 ? '#3a4352' : '#2a313d'} stroke="rgba(255,255,255,0.25)" strokeWidth={2} />;
				})}
			</Svg>
			<Caixinha x={690} y={328} w={340} h={90} texto={visor} tam={cabe(visor, 330, pr > 0 ? 50 : 40)} cor="#1b2418" />
			{fx.linhas.map((x, k) =>
				t >= x.t ? <Caixinha key={k} x={270} y={322 + k * 58} w={270} h={52} texto={x.texto} tam={cabe(x.texto, 260, 28)} cor="#1a1410" op={clamp01(pl(k) * 2)} /> : null,
			)}
			{fx.resultado && fx.resultado.t < Infinity && <Texto t={t} t0={fx.resultado.t + 0.2} x={540} y={690} texto={fx.resultado.texto} tam={cabe(fx.resultado.texto, 860, 42)} caixa />}
		</Moldura>
	);
};
