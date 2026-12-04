import React from 'react';
import {useCurrentFrame} from 'remotion';
import {ARCHIVO} from '../fontes';
import {Bruto, clamp01, FPS, lin, Som, suave, tremida} from '../tempo';
import {AMARELO, Boneco, BRANCO, CINZA, LARANJA, Moldura, str, Texto, VERMELHO} from './Economia';
import {cabeL, fimE, fimSom, fora, iniE, itens, OURO, OURO_ESC, pop, Svg} from './Market1';
import {tOpc} from './Economia';

// EFEITOS NOVOS de 03/12/2026 (ep. de finanças: Cerbasi no Manual do Homem Moderno). Cada um DESENHA a coisa falada.
// Todo texto vem do efeitos.json. Destaque em LARANJA (vira verde em finanças).
//   cascata      -> dominó: a casa cara cai e derruba um gasto por vez
//                   {"tipo":"cascata","idx","rotulo","casa","itens":[{"idx","texto"}] (1-4),"resultado":{"idx","texto"},"fim_idx"}
//   degrauabaixo -> boneco no degrau do que ele PODE pagar desce um degrau; as moedas que sobram enchem o pote
//                   {"tipo":"degrauabaixo","idx","rotulo","alto","baixo":{"idx","texto"},"sobra":{"idx","texto"},"fim_idx"}
//   tubarao      -> sardinhas atrás da isca; o tubarão vem e come o cardume
//                   {"tipo":"tubarao","idx","rotulo","isca","sardinha":{"idx","texto"},"ataca":{"idx","texto"},"fim_idx"}
//   ancora       -> barco sendo arrastado pela onda; a âncora desce e segura o barco
//                   {"tipo":"ancora","idx","rotulo","perigo","solta_idx","itens":[{"idx","texto"}] (0-3),"resultado":{"idx","texto"},"fim_idx"}
//   matamata     -> fichas de aposta: 100 x 100 -> 200 x 200 -> 400 ... e no fim o PROFISSIONAL leva tudo
//                   {"tipo":"matamata","idx","rotulo","voce","rodadas":[{"idx","valor","outro"}] (1-3),"pro":{"idx","texto"},"fim_idx"}
//   turnos       -> carro que não desliga: relógio de 24 h girando e os motoristas se revezando
//                   {"tipo":"turnos","idx","rotulo","motoristas":[{"idx","texto"}] (1-3),"resultado":{"idx","texto"},"fim_idx"}
//   certificado  -> diploma "você é o dono" levando um carimbo vermelho para cada coisa que NÃO pode
//                   {"tipo":"certificado","idx","rotulo","titulo","itens":[{"idx","texto"}] (1-3),"resultado":{"idx","texto"},"fim_idx"}
//   tresaneis    -> três círculos (um, outro e o casal) que se juntam
//                   {"tipo":"tresaneis","idx","rotulo","a":{"idx","texto"},"b":{"idx","texto"},"nos":{"idx","texto"},"resultado":{"idx","texto"},"fim_idx"}
//   celebracao   -> pote enchendo durante o sacrifício e a festa (confete) no fim
//                   {"tipo":"celebracao","idx","rotulo","sacrificio":{"idx","texto"},"festa":{"idx","texto"},"fim_idx"}

const sub = (o: unknown) => (o && typeof o === 'object' ? {t: tOpc((o as Bruto).idx), texto: str((o as Bruto).texto)} : null);
const base = (e: Bruto) => [{t: iniE(e), nome: 'whoosh_curto', vol: 0.3}] as Som[];
const ok = (x: {t: number} | null | undefined) => !!x && x.t < Infinity;

const Carro: React.FC<{x: number; y: number; cor?: string; s?: number}> = ({x, y, cor = '#ffcc00', s = 1}) => (
	<g transform={`translate(${x},${y}) scale(${s})`}>
		<path d="M -92 -8 L -88 -44 Q -82 -52 -66 -52 L -42 -52 L -20 -86 Q -14 -92 -2 -92 L 38 -92 Q 50 -92 58 -80 L 74 -52 Q 94 -50 94 -34 L 94 -8 Z" fill={cor} stroke="#fff" strokeWidth={4} />
		<path d="M -32 -54 L -14 -82 L 10 -82 L 10 -54 Z M 20 -82 L 38 -82 Q 44 -82 50 -74 L 62 -54 L 20 -54 Z" fill="#cfe8ff" />
		{[-52, 56].map((cx) => (
			<g key={cx}>
				<circle cx={cx} cy={-6} r={20} fill="#15151a" stroke="#fff" strokeWidth={3} />
				<circle cx={cx} cy={-6} r={7} fill="#aaa" />
			</g>
		))}
	</g>
);

// ================================================================ CASCATA (dominó)
const tCascata = (e: Bruto) => ({ini: iniE(e), fim: fimE(e), casa: str(e.casa, 'MORADIA'), its: itens(e.itens, iniE(e), 4), res: sub(e.resultado)});
export const sonsCascata = (e: Bruto): Som[] => {
	const fx = tCascata(e);
	const s = base(e);
	fx.its.forEach((i) => s.push({t: i.t, nome: 'baque', vol: 0.26}));
	if (ok(fx.res)) s.push({t: fx.res!.t, nome: 'impacto_leve', vol: 0.28});
	return fimSom(s, fx.fim);
};
export const Cascata: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tCascata(e);
	const n = fx.its.length;
	const passo = 170;
	const x0 = 540 - (n * passo) / 2;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<rect x={100} y={600} width={880} height={12} rx={6} fill={CINZA} />
				{/* casa: começa a tombar quando o primeiro gasto aparece */}
				<g transform={`translate(${x0 + 55},600) rotate(${22 * suave(lin(t, (fx.its[0]?.t ?? Infinity) - 0.25, fx.its[0]?.t ?? Infinity))})`}>
					<path d="M -150 -170 L -65 -250 L 20 -170 Z" fill={VERMELHO} stroke="#fff" strokeWidth={4} />
					<rect x={-135} y={-172} width={140} height={172} fill="#2b2b36" stroke="#fff" strokeWidth={4} />
					<rect x={-88} y={-70} width={44} height={70} fill={AMARELO} />
					<rect x={-120} y={-145} width={36} height={36} fill={AMARELO} />
					<rect x={-48} y={-145} width={36} height={36} fill={AMARELO} />
				</g>
				{fx.its.map((it, k) => {
					const x = x0 + 120 + k * passo;
					const nasce = pop(t, fx.ini + 0.15 + 0.1 * k);
					const cai = suave(lin(t, it.t, it.t + 0.35));
					return (
						<g key={k} transform={`translate(${x},600) rotate(${20 * cai}) scale(1,${nasce})`}>
							<rect x={-36} y={-230} width={72} height={230} rx={12} fill={t >= it.t ? '#3a0d12' : '#20202a'} stroke={t >= it.t ? VERMELHO : BRANCO} strokeWidth={5} />
							<circle cx={0} cy={-170} r={11} fill={t >= it.t ? VERMELHO : BRANCO} />
							<circle cx={0} cy={-60} r={11} fill={t >= it.t ? VERMELHO : BRANCO} />
							<line x1={-28} y1={-115} x2={28} y2={-115} stroke={CINZA} strokeWidth={4} />
						</g>
					);
				})}
			</Svg>
			<Texto t={t} t0={fx.ini + 0.1} x={x0 + 20} y={640} texto={fx.casa} tam={cabeL(fx.casa, 260, 32)} caixa borda={VERMELHO} />
			{fx.its.map((it, k) => (
				<Texto key={k} t={t} t0={it.t} x={x0 + 150 + k * passo} y={k % 2 ? 358 : 312} texto={it.texto} tam={cabeL(it.texto, 230, 32)} cor={AMARELO} />
			))}
			{ok(fx.res) && <Texto t={t} t0={fx.res!.t} x={540} y={708} texto={fx.res!.texto} tam={cabeL(fx.res!.texto, 880, 48)} caixa borda={VERMELHO} cor={VERMELHO} />}
		</Moldura>
	);
};

// ================================================================ DEGRAU ABAIXO
const tDegrau = (e: Bruto) => ({ini: iniE(e), fim: fimE(e), alto: str(e.alto), baixo: sub(e.baixo), sobra: sub(e.sobra)});
export const sonsDegrauabaixo = (e: Bruto): Som[] => {
	const fx = tDegrau(e);
	const s = base(e);
	if (ok(fx.baixo)) s.push({t: fx.baixo!.t, nome: 'deslize', vol: 0.28}, {t: fx.baixo!.t + 0.55, nome: 'baque', vol: 0.24});
	if (ok(fx.sobra)) [0, 0.25, 0.5, 0.75].forEach((d) => s.push({t: fx.sobra!.t + d, nome: 'clique', vol: 0.22}));
	return fimSom(s, fx.fim);
};
export const Degrauabaixo: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tDegrau(e);
	const tb = fx.baixo?.t ?? Infinity;
	const d = suave(lin(t, tb, tb + 0.6));
	const bx = 300 + 220 * d;
	const by = 430 + 110 * d - 70 * Math.sin(Math.PI * d);
	const ts = fx.sobra?.t ?? Infinity;
	const nivel = suave(lin(t, ts, ts + 1.6));
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<path d="M 170 430 L 420 430 L 420 540 L 640 540 L 640 640 L 170 640 Z" fill="#23232e" stroke="#fff" strokeWidth={5} />
				<line x1={170} y1={430} x2={420} y2={430} stroke={d < 0.5 ? VERMELHO : CINZA} strokeWidth={12} />
				<line x1={420} y1={540} x2={640} y2={540} stroke={d >= 0.5 ? LARANJA : CINZA} strokeWidth={12} />
				<Boneco x={bx} y={by} s={1.35} cor={d >= 0.5 ? LARANJA : BRANCO} passo={d > 0 && d < 1 ? t * 14 : 0} />
				{/* pote */}
				<path d="M 730 430 L 880 430 L 880 445 Q 905 460 905 490 L 905 615 Q 905 640 880 640 L 730 640 Q 705 640 705 615 L 705 490 Q 705 460 730 445 Z" fill="rgba(255,255,255,0.08)" stroke="#fff" strokeWidth={5} />
				<rect x={712} y={634 - 150 * nivel} width={186} height={150 * nivel} rx={14} fill={OURO} opacity={0.9} />
				{Array.from({length: 4}).map((_, k) => {
					const p = lin(t, ts + 0.25 * k, ts + 0.25 * k + 0.5);
					if (p <= 0 || p >= 1) return null;
					return <circle key={k} cx={560 + 245 * p} cy={500 - 260 * Math.sin(Math.PI * p) * 0.7 - 20 * p} r={20} fill={OURO} stroke={OURO_ESC} strokeWidth={4} />;
				})}
			</Svg>
			<Texto t={t} t0={fx.ini + 0.2} x={295} y={290} texto={fx.alto} tam={cabeL(fx.alto, 330, 36)} caixa borda={VERMELHO} />
			{ok(fx.baixo) && <Texto t={t} t0={tb + 0.4} x={420} y={695} texto={fx.baixo!.texto} tam={cabeL(fx.baixo!.texto, 460, 42)} cor={LARANJA} />}
			{ok(fx.sobra) && <Texto t={t} t0={ts} x={805} y={390} texto={fx.sobra!.texto} tam={cabeL(fx.sobra!.texto, 290, 40)} caixa />}
		</Moldura>
	);
};

// ================================================================ TUBARÃO E SARDINHAS
const tTuba = (e: Bruto) => ({ini: iniE(e), fim: fimE(e), isca: str(e.isca), sard: sub(e.sardinha), ataca: sub(e.ataca)});
export const sonsTubarao = (e: Bruto): Som[] => {
	const fx = tTuba(e);
	const s = base(e);
	if (ok(fx.sard)) s.push({t: fx.sard!.t, nome: 'swish', vol: 0.25});
	if (ok(fx.ataca)) s.push({t: fx.ataca!.t, nome: 'riser', vol: 0.22}, {t: fx.ataca!.t + 0.8, nome: 'impacto', vol: 0.28});
	return fimSom(s, fx.fim);
};
const Peixe: React.FC<{x: number; y: number; s?: number; cor?: string}> = ({x, y, s = 1, cor = '#bcd9ee'}) => (
	<g transform={`translate(${x},${y}) scale(${s})`}>
		<path d="M -26 0 Q 0 -18 26 0 Q 0 18 -26 0 Z" fill={cor} />
		<path d="M -22 0 L -40 -13 L -40 13 Z" fill={cor} />
		<circle cx={13} cy={-3} r={3.5} fill="#10222e" />
	</g>
);
export const Tubarao: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tTuba(e);
	const ts = fx.sard?.t ?? fx.ini + 0.4;
	const ta_ = fx.ataca?.t ?? Infinity;
	const chega = suave(lin(t, ta_, ta_ + 0.9));
	const boca = t > ta_ + 0.9 ? 8 + 8 * Math.abs(Math.sin(t * 5)) : 34 * suave(lin(t, ta_, ta_ + 0.6));
	const tx = 1250 - 560 * chega;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<rect x={90} y={270} width={900} height={390} rx={34} fill="#0b2e4a" opacity={0.92} stroke="#4fc3ff" strokeWidth={4} />
				<clipPath id={`tb${e.idx}`}>
					<rect x={90} y={270} width={900} height={390} rx={34} />
				</clipPath>
				<g clipPath={`url(#tb${e.idx})`}>
					{/* isca presa no anzol */}
					<line x1={800} y1={270} x2={800} y2={390} stroke={BRANCO} strokeWidth={3} />
					<path d="M 800 390 q 0 34 -24 26" stroke={BRANCO} strokeWidth={5} fill="none" />
					<circle cx={794} cy={430} r={34 + 3 * Math.sin(t * 6)} fill={OURO} stroke={OURO_ESC} strokeWidth={5} />
					<text x={794} y={445} textAnchor="middle" fontFamily={ARCHIVO} fontSize={42} fill="#5a4300">
						$
					</text>
					{Array.from({length: 11}).map((_, k) => {
						const p = suave(lin(t, ts + 0.06 * k, ts + 1.4 + 0.06 * k));
						const x = 120 - 90 * (k % 4) + (560 - 28 * (k % 3)) * p + 4 * Math.sin(t * 7 + k);
						const y = 360 + (k % 5) * 52 + 6 * Math.sin(t * 5 + k * 2);
						const comido = t > ta_ + 0.9 && x > 470 && k % 6 !== 0;
						return comido ? null : <Peixe key={k} x={x} y={y} />;
					})}
					{ok(fx.ataca) && (
						<g transform={`translate(${tx},${470 + 6 * Math.sin(t * 4)})`}>
							<path d={`M -250 ${-boca} Q -120 -130 60 -90 L 90 -160 L 150 -78 Q 240 -50 300 -10 L 380 -90 L 360 0 L 380 90 L 300 20 Q 150 100 -60 80 Q -170 70 -250 ${boca} L -120 0 Z`} fill="#7d8c99" stroke="#e8f0f6" strokeWidth={5} />
							{[0, 1, 2, 3].map((k) => (
								<React.Fragment key={k}>
									<path d={`M ${-232 + k * 30} ${-boca * (1 - k * 0.24) - 2} l 12 18 l 13 -14 z`} fill="#fff" />
									<path d={`M ${-232 + k * 30} ${boca * (1 - k * 0.24) + 2} l 12 -18 l 13 14 z`} fill="#fff" />
								</React.Fragment>
							))}
							<circle cx={-100} cy={-52} r={10} fill={VERMELHO} />
						</g>
					)}
				</g>
			</Svg>
			<Texto t={t} t0={fx.ini + 0.2} x={790} y={535} texto={fx.isca} tam={cabeL(fx.isca, 380, 36)} cor={AMARELO} />
			{ok(fx.sard) && <Texto t={t} t0={ts} x={300} y={330} texto={fx.sard!.texto} tam={cabeL(fx.sard!.texto, 380, 40)} />}
			{ok(fx.ataca) && <Texto t={t} t0={ta_ + 0.9} x={540} y={708} texto={fx.ataca!.texto} tam={cabeL(fx.ataca!.texto, 880, 48)} caixa borda={VERMELHO} cor={VERMELHO} />}
		</Moldura>
	);
};

// ================================================================ ÂNCORA
const tAncora = (e: Bruto) => ({ini: iniE(e), fim: fimE(e), perigo: str(e.perigo), solta: tOpc(e.solta_idx), its: itens(e.itens, iniE(e), 3), res: sub(e.resultado)});
export const sonsAncora = (e: Bruto): Som[] => {
	const fx = tAncora(e);
	const s = base(e);
	if (fx.solta < Infinity) s.push({t: fx.solta, nome: 'deslize', vol: 0.3}, {t: fx.solta + 0.8, nome: 'baque', vol: 0.32});
	fx.its.forEach((i) => s.push({t: i.t, nome: 'clique', vol: 0.28}));
	if (ok(fx.res)) s.push({t: fx.res!.t, nome: 'ding', vol: 0.26});
	return fimSom(s, fx.fim);
};
export const Ancora: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tAncora(e);
	const desce = suave(lin(t, fx.solta, fx.solta + 0.8));
	const preso = suave(lin(t, fx.solta + 0.8, fx.solta + 1.5));
	const arrasta = (Math.min(t, fx.solta + 0.8) - fx.ini) * 34;
	const bx = 300 + Math.min(260, arrasta);
	const balanco = (1 - 0.8 * preso) * Math.sin(t * 3.2);
	const by = 420 + 14 * balanco;
	const onda = (y: number, v: number, a: number) => {
		let d = `M 60 ${y}`;
		for (let x = 60; x <= 1020; x += 24) d += ` L ${x} ${y + a * (1 - 0.65 * preso) * Math.sin(x / 62 - t * v)}`;
		return d + ' L 1020 660 L 60 660 Z';
	};
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<path d={onda(430, 5, 22)} fill="#0d3b5e" opacity={0.95} />
				<g transform={`translate(${bx},${by}) rotate(${9 * balanco})`}>
					<path d="M -110 -20 L 110 -20 L 72 34 L -72 34 Z" fill="#fff" />
					<rect x={-110} y={-20} width={220} height={12} fill={LARANJA} />
					<rect x={-4} y={-150} width={8} height={130} fill="#fff" />
					<path d="M 8 -146 L 8 -42 L 92 -42 Z" fill={AMARELO} />
					<Boneco x={-50} y={-20} s={0.75} />
				</g>
				{fx.solta < Infinity && (
					<g opacity={t >= fx.solta ? 1 : 0}>
						<line x1={bx} y1={by + 30} x2={bx} y2={by + 30 + 130 * desce} stroke="#d0d0d8" strokeWidth={7} strokeDasharray="14 6" />
						<g transform={`translate(${bx},${by + 30 + 130 * desce})`} stroke={LARANJA} strokeWidth={13} fill="none" strokeLinecap="round">
							<circle cx={0} cy={6} r={14} />
							<line x1={0} y1={20} x2={0} y2={80} />
							<line x1={-30} y1={36} x2={30} y2={36} />
							<path d="M -52 52 Q -40 88 0 84 Q 40 88 52 52" />
						</g>
					</g>
				)}
				<path d={onda(500, 7, 15)} fill="#14537f" opacity={0.5} />
			</Svg>
			<Texto t={t} t0={fx.ini + 0.2} x={760} y={300} texto={fx.perigo} tam={cabeL(fx.perigo, 420, 40)} cor={VERMELHO} caixa borda={VERMELHO} />
			{fx.its.map((it, k) => (
				<Texto key={k} t={t} t0={it.t} x={820} y={470 + k * 72} texto={it.texto} tam={cabeL(it.texto, 320, 38)} caixa />
			))}
			{ok(fx.res) && <Texto t={t} t0={fx.res!.t} x={540} y={708} texto={fx.res!.texto} tam={cabeL(fx.res!.texto, 880, 46)} caixa />}
		</Moldura>
	);
};

// ================================================================ MATA-MATA (day trade)
const tMata = (e: Bruto) => ({
	ini: iniE(e),
	fim: fimE(e),
	voce: str(e.voce, 'VOCÊ'),
	rod: (Array.isArray(e.rodadas) ? (e.rodadas as Bruto[]) : []).slice(0, 3).map((r, k) => ({t: typeof r.idx === 'number' ? tOpc(r.idx) : iniE(e) + 0.4 * k, valor: str(r.valor), outro: str(r.outro)})),
	pro: sub(e.pro),
});
export const sonsMatamata = (e: Bruto): Som[] => {
	const fx = tMata(e);
	const s = base(e);
	fx.rod.forEach((r) => s.push({t: r.t, nome: 'clique', vol: 0.3}));
	if (ok(fx.pro)) s.push({t: fx.pro!.t, nome: 'riser', vol: 0.2}, {t: fx.pro!.t + 0.9, nome: 'zero', vol: 0.3});
	return fimSom(s, fx.fim);
};
export const Matamata: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tMata(e);
	const tp = fx.pro?.t ?? Infinity;
	const ativo = fx.rod.filter((r) => t >= r.t);
	const r = ativo[ativo.length - 1];
	const zerou = t > tp + 0.9;
	const pro = t >= tp;
	const pilha = Math.min(3, ativo.length);
	const fichas = (x: number, n: number, cor: string) =>
		Array.from({length: n}).map((_, k) => (
			<g key={k}>
				<ellipse cx={x} cy={590 - k * 24} rx={72} ry={22} fill={cor} stroke="#fff" strokeWidth={4} />
				<ellipse cx={x} cy={590 - k * 24} rx={40} ry={11} fill="none" stroke="#fff" strokeWidth={3} strokeDasharray="10 8" />
			</g>
		));
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<Boneco x={250} y={510} s={1.6} cor={zerou ? CINZA : LARANJA} />
				<Boneco x={830} y={510} s={pro ? 2.1 : 1.6} cor={pro ? VERMELHO : BRANCO} />
				{pro && (
					<g>
						{[0, 1].map((k) => (
							<g key={k}>
								<rect x={900 + k * 4} y={300 + k * 74} width={96} height={62} rx={8} fill="#111" stroke={VERMELHO} strokeWidth={3} />
								<polyline points={`${910 + k * 4},${345 + k * 74} ${932 + k * 4},${326 + k * 74} ${952 + k * 4},${338 + k * 74} ${984 + k * 4},${310 + k * 74}`} stroke={LARANJA} strokeWidth={4} fill="none" />
							</g>
						))}
					</g>
				)}
				{!zerou && fichas(250, Math.max(1, pilha * 2 - 1), '#1f8f55')}
				{zerou ? fichas(830, 7, '#a3142c') : fichas(830, Math.max(1, pilha * 2 - 1), '#555')}
				<text x={540} y={500} textAnchor="middle" fontFamily={ARCHIVO} fontSize={90} fill={AMARELO} transform={`rotate(${tremida(t, r?.t ?? -9, 8).x},540,480)`}>
					X
				</text>
			</Svg>
			<Texto t={t} t0={fx.ini + 0.2} x={250} y={290} texto={fx.voce} tam={cabeL(fx.voce, 300, 40)} caixa />
			{r && !zerou && <Texto key={'v' + r.valor + r.t} t={t} t0={r.t} x={250} y={660} texto={r.valor} tam={cabeL(r.valor, 320, 54)} cor={LARANJA} />}
			{zerou && <Texto t={t} t0={tp + 0.9} x={250} y={660} texto="R$ 0" tam={60} cor={VERMELHO} />}
			{r && !pro && <Texto key={'o' + r.outro + r.t} t={t} t0={r.t} x={830} y={290} texto={r.outro} tam={cabeL(r.outro, 320, 40)} caixa borda={BRANCO} />}
			{ok(fx.pro) && <Texto t={t} t0={tp} x={780} y={282} texto={fx.pro!.texto} tam={cabeL(fx.pro!.texto, 420, 42)} caixa borda={VERMELHO} cor={VERMELHO} />}
		</Moldura>
	);
};

// ================================================================ TURNOS (carro que não desliga)
const tTurnos = (e: Bruto) => ({ini: iniE(e), fim: fimE(e), mot: itens(e.motoristas, iniE(e), 3), res: sub(e.resultado)});
export const sonsTurnos = (e: Bruto): Som[] => {
	const fx = tTurnos(e);
	const s = base(e);
	s.push({t: fx.ini + 0.3, nome: 'carro_vento', vol: 0.18});
	fx.mot.forEach((m) => s.push({t: m.t, nome: 'tick_b', vol: 0.3}));
	if (ok(fx.res)) s.push({t: fx.res!.t, nome: 'ding', vol: 0.28});
	return fimSom(s, fx.fim);
};
export const Turnos: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tTurnos(e);
	const hora = ((t - fx.ini) * 7) % 24;
	const ang = (hora / 24) * Math.PI * 2;
	const vez = fx.mot.filter((m) => t >= m.t).length - 1;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<circle cx={330} cy={390} r={135} fill="#17171f" stroke="#fff" strokeWidth={6} />
				<circle cx={330} cy={390} r={135} fill="none" stroke={LARANJA} strokeWidth={14} strokeDasharray={`${(hora / 24) * 848} 848`} transform="rotate(-90,330,390)" />
				<line x1={330} y1={390} x2={330 + 96 * Math.sin(ang)} y2={390 - 96 * Math.cos(ang)} stroke={AMARELO} strokeWidth={10} strokeLinecap="round" />
				<circle cx={330} cy={390} r={12} fill={AMARELO} />
				<text x={330} y={475} textAnchor="middle" fontFamily={ARCHIVO} fontSize={44} fill="#fff">
					24 h
				</text>
				<rect x={150} y={632} width={780} height={10} rx={5} fill={CINZA} />
				{Array.from({length: 8}).map((_, k) => (
					<rect key={k} x={150 + ((((k * 110 - (t - fx.ini) * 260) % 880) + 880) % 880) - 40} y={650} width={50} height={7} fill={AMARELO} opacity={0.7} />
				))}
				<Carro x={400 + 6 * Math.sin(t * 9)} y={632 + 2 * Math.sin(t * 23)} s={1.15} />
				{[0, 1, 2].map((k) => (
					<circle key={k} cx={270 - ((t * 90 + k * 40) % 120)} cy={620 - k * 6} r={8 + ((t * 30 + k * 13) % 40) / 5} fill={CINZA} />
				))}
				{fx.mot.map((m, k) =>
					t >= m.t ? (
						<g key={k} transform={`translate(${620},${300 + k * 105}) scale(${pop(t, m.t)})`}>
							<circle cx={0} cy={0} r={40} fill={k === vez ? LARANJA : '#33333f'} stroke="#fff" strokeWidth={4} />
							<circle cx={0} cy={-8} r={12} fill="#fff" />
							<path d="M -22 26 Q 0 0 22 26 Z" fill="#fff" />
						</g>
					) : null,
				)}
			</Svg>
			{fx.mot.map((m, k) => (
				<Texto key={k} t={t} t0={m.t} x={830} y={318 + k * 105} texto={m.texto} tam={cabeL(m.texto, 300, 36)} cor={k === vez ? LARANJA : '#fff'} />
			))}
			{ok(fx.res) && <Texto t={t} t0={fx.res!.t} x={540} y={708} texto={fx.res!.texto} tam={cabeL(fx.res!.texto, 880, 46)} caixa />}
		</Moldura>
	);
};

// ================================================================ CERTIFICADO COM CARIMBOS
const tCert = (e: Bruto) => ({ini: iniE(e), fim: fimE(e), titulo: str(e.titulo), its: itens(e.itens, iniE(e), 3), res: sub(e.resultado)});
export const sonsCertificado = (e: Bruto): Som[] => {
	const fx = tCert(e);
	const s = base(e);
	s.push({t: fx.ini + 0.25, nome: 'pagina', vol: 0.28});
	fx.its.forEach((i) => s.push({t: i.t, nome: 'baque', vol: 0.3}));
	if (ok(fx.res)) s.push({t: fx.res!.t, nome: 'zero', vol: 0.25});
	return fimSom(s, fx.fim);
};
export const Certificado: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tCert(e);
	const ult = fx.its.filter((i) => t >= i.t).pop();
	const tr = tremida(t, ult?.t ?? -9, 12);
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<div style={{position: 'absolute', left: 190, top: 250, width: 700, height: 420, transform: `translate(${tr.x}px,${tr.y}px) rotate(-1.5deg)`, background: 'hsl(42,70%,92%)', border: '10px solid hsl(42,75%,42%)', outline: '3px solid hsl(42,75%,60%)', outlineOffset: -24, borderRadius: 10, boxShadow: '0 16px 40px rgba(0,0,0,0.6)'}}>
				<div style={{fontFamily: ARCHIVO, textAlign: 'center', marginTop: 42, fontSize: cabeL(fx.titulo, 600, 46), color: '#22201a'}}>{fx.titulo}</div>
				<div style={{width: 360, height: 4, background: 'hsl(42,75%,42%)', margin: '14px auto 0'}} />
				{fx.its.map((it, k) => {
					if (t < it.t) return <div key={k} style={{height: 66, margin: '22px 70px 0', borderBottom: '4px solid rgba(0,0,0,0.15)'}} />;
					const p = pop(t, it.t);
					return (
						<div key={k} style={{height: 66, margin: '22px 40px 0', display: 'flex', justifyContent: 'center', alignItems: 'center', transform: `rotate(${k % 2 ? 2.5 : -2.5}deg) scale(${2 - p})`, opacity: clamp01(p * 2)}}>
							<span style={{fontFamily: ARCHIVO, fontSize: cabeL(it.texto, 520, 44), color: VERMELHO, border: `6px solid ${VERMELHO}`, borderRadius: 10, padding: '4px 22px', whiteSpace: 'nowrap'}}>{it.texto}</span>
						</div>
					);
				})}
			</div>
			{ok(fx.res) && <Texto t={t} t0={fx.res!.t} x={540} y={708} texto={fx.res!.texto} tam={cabeL(fx.res!.texto, 880, 48)} caixa borda={VERMELHO} cor={VERMELHO} />}
		</Moldura>
	);
};

// ================================================================ TRÊS ANÉIS (eu, você e nós)
const tAneis = (e: Bruto) => ({ini: iniE(e), fim: fimE(e), a: sub(e.a), b: sub(e.b), nos: sub(e.nos), res: sub(e.resultado)});
export const sonsTresaneis = (e: Bruto): Som[] => {
	const fx = tAneis(e);
	const s = base(e);
	[fx.a, fx.b, fx.nos].forEach((x) => ok(x) && s.push({t: x!.t, nome: 'swish', vol: 0.24}));
	if (ok(fx.res)) s.push({t: fx.res!.t, nome: 'sucesso', vol: 0.24});
	return fimSom(s, fx.fim);
};
export const Tresaneis: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tAneis(e);
	const junta = suave(lin(t, fx.nos?.t ?? Infinity, (fx.nos?.t ?? Infinity) + 0.7));
	const pa = pop(t, fx.a?.t ?? Infinity);
	const pb = pop(t, fx.b?.t ?? Infinity);
	const pn = pop(t, fx.nos?.t ?? Infinity);
	const ax = 300 + 80 * junta;
	const bx = 780 - 80 * junta;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<circle cx={ax} cy={400} r={170 * pa} fill="rgba(79,195,255,0.30)" stroke="#4fc3ff" strokeWidth={8} />
				<circle cx={bx} cy={400} r={170 * pb} fill="rgba(255,111,174,0.30)" stroke="#ff6fae" strokeWidth={8} />
				<circle cx={540} cy={490} r={165 * pn} fill="rgba(255,210,61,0.30)" stroke={AMARELO} strokeWidth={8} />
				{pa > 0 && <Boneco x={ax - 55} y={370} s={0.9 * pa} cor="#4fc3ff" />}
				{pb > 0 && <Boneco x={bx + 55} y={370} s={0.9 * pb} cor="#ff6fae" />}
				{pn > 0 && (
					<g>
						<Boneco x={515} y={555} s={0.85 * pn} cor={AMARELO} />
						<Boneco x={567} y={555} s={0.85 * pn} cor={AMARELO} />
					</g>
				)}
			</Svg>
			{ok(fx.a) && <Texto t={t} t0={fx.a!.t} x={ax - 50} y={430} texto={fx.a!.texto} tam={cabeL(fx.a!.texto, 220, 40)} />}
			{ok(fx.b) && <Texto t={t} t0={fx.b!.t} x={bx + 50} y={430} texto={fx.b!.texto} tam={cabeL(fx.b!.texto, 220, 40)} />}
			{ok(fx.nos) && <Texto t={t} t0={fx.nos!.t + 0.3} x={540} y={610} texto={fx.nos!.texto} tam={cabeL(fx.nos!.texto, 260, 40)} cor={AMARELO} />}
			{ok(fx.res) && <Texto t={t} t0={fx.res!.t} x={540} y={708} texto={fx.res!.texto} tam={cabeL(fx.res!.texto, 880, 54)} caixa />}
		</Moldura>
	);
};

// ================================================================ SACRIFÍCIO E CELEBRAÇÃO
const tCel = (e: Bruto) => ({ini: iniE(e), fim: fimE(e), sac: sub(e.sacrificio), festa: sub(e.festa)});
export const sonsCelebracao = (e: Bruto): Som[] => {
	const fx = tCel(e);
	const s = base(e);
	const a = ok(fx.sac) ? fx.sac!.t : fx.ini + 0.3;
	[0, 0.35, 0.7, 1.05, 1.4].forEach((d) => s.push({t: a + d, nome: 'clique', vol: 0.2}));
	if (ok(fx.festa)) s.push({t: fx.festa!.t, nome: 'sucesso', vol: 0.3}, {t: fx.festa!.t + 0.15, nome: 'brilho', vol: 0.25});
	return fimSom(s, fx.fim);
};
export const Celebracao: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tCel(e);
	const a = ok(fx.sac) ? fx.sac!.t : fx.ini + 0.3;
	const tf = fx.festa?.t ?? Infinity;
	const nivel = t >= tf ? 1 : Math.min(0.9, suave(lin(t, a, a + 2.4)) * 0.9);
	const festa = t >= tf;
	const pula = festa ? Math.abs(Math.sin((t - tf) * 6)) * 40 : 0;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<path d="M 420 320 L 660 320 L 660 342 Q 700 362 700 405 L 700 610 Q 700 650 660 650 L 420 650 Q 380 650 380 610 L 380 405 Q 380 362 420 342 Z" fill="rgba(255,255,255,0.08)" stroke="#fff" strokeWidth={6} />
				<rect x={390} y={640 - 270 * nivel} width={300} height={270 * nivel} rx={22} fill={festa ? LARANJA : OURO} opacity={0.9} />
				{!festa &&
					[0, 1, 2].map((k) => {
						const p = (((t - a) * 1.3 + k / 3) % 1 + 1) % 1;
						return t >= a ? <circle key={k} cx={540 + (k - 1) * 40} cy={220 + p * (400 - 270 * nivel)} r={22} fill={OURO} stroke={OURO_ESC} strokeWidth={4} /> : null;
					})}
				<Boneco x={250} y={650 - pula} s={1.5} cor={festa ? LARANJA : BRANCO} />
				<Boneco x={830} y={650 - (festa ? Math.abs(Math.sin((t - tf) * 6 + 1.4)) * 40 : 0)} s={1.1} cor={festa ? AMARELO : BRANCO} />
				{festa &&
					Array.from({length: 60}).map((_, k) => {
						const p = t - tf;
						const ang = (k * 2.39996) % (Math.PI * 2);
						const v = 260 + (k % 7) * 60;
						const x = 540 + Math.cos(ang) * v * Math.min(p, 1.1);
						const y = 400 + Math.sin(ang) * v * Math.min(p, 1.1) * 0.7 + 150 * p * p;
						return <rect key={k} x={x} y={y} width={16} height={10} fill={[LARANJA, AMARELO, '#4fc3ff', '#ff6fae', '#fff'][k % 5]} transform={`rotate(${k * 40 + p * 400},${x},${y})`} opacity={clamp01(2.6 - p)} />;
					})}
			</Svg>
			{ok(fx.sac) && !festa && <Texto t={t} t0={a} x={540} y={292} texto={fx.sac!.texto} tam={cabeL(fx.sac!.texto, 800, 40)} cor={AMARELO} />}
			{ok(fx.festa) && <Texto t={t} t0={tf} x={540} y={292} texto={fx.festa!.texto} tam={cabeL(fx.festa!.texto, 820, 46)} caixa />}
		</Moldura>
	);
};
