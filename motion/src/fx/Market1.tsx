import React from 'react';
import {useCurrentFrame} from 'remotion';
import {ARCHIVO} from '../fontes';
import {Bruto, cabe, clamp01, FPS, lin, mola, Som, suave, ta, tfim, tremida} from '../tempo';
import {AMARELO, Boneco, BRANCO, CINZA, LARANJA, Moldura, num, str, Texto, tOpc, VERMELHO} from './Economia';

// EFEITOS NOVOS de 03/12/2026 — parte 1 (ep. 1 de finanças, podcast de mercado). Cada um DESENHA a coisa falada.
// Todo texto vem do efeitos.json; campo opcional nunca é obrigatório. Destaque em LARANJA (vira verde em finanças).
//   cacaniquel  -> máquina caça-níquel girando; o contador de "giros" sobe até "ate"; no "resultado" os rolos param
//                  (sem prêmio: 7 7 $ e texto vermelho; com "ganhou": true = 7 7 7)
//                  {"tipo":"cacaniquel","idx","rotulo","placa","giros":{"idx","ate","texto"},"resultado":{"idx","texto"},"ganhou","fim_idx"}
//   estrada     -> carro indo de uma cidade a outra com o relógio girando; "trava" = engavetamento na frente, carro
//                  parado e texto vermelho; "chega" = o carro volta a andar e chega
//                  {"tipo":"estrada","idx","rotulo","de","para","tempo":{"idx","texto"},"trava":{"idx","texto"},"chega":{"idx","texto"},"fim_idx"}
//   zigzag      -> gráfico que parte do "inicio" (100) e vai ponto a ponto (cai = vermelho, sobe = verde); a linha
//                  tracejada mostra de onde saiu; "resultado" marca a diferença
//                  {"tipo":"zigzag","idx","rotulo","inicio":{"valor","texto"},"pontos":[{"idx","valor","texto"}] (1-5),"resultado":{"idx","texto"},"fim_idx"}
//   escudo      -> pilha de notas; o escudo (FGC) sobe e protege só até o "limite"; no "fora" as notas de cima ficam
//                  vermelhas e tremem (sem proteção)
//                  {"tipo":"escudo","idx","rotulo","escudo","limite":{"idx","texto"},"fora":{"idx","texto"},"fim_idx"}
//   caraoucoroa -> moeda girando no ar com um lado de cada coisa; "seguro" = cartão do lado com o que é garantido;
//                  no "resultado" a moeda para no "lado" ("cara"|"coroa"); coroa = vermelho (ou "ruim": true/false)
//                  {"tipo":"caraoucoroa","idx","rotulo","cara","coroa","gira_idx","seguro":{"idx","texto"},
//                   "resultado":{"idx","lado","texto","ruim"},"fim_idx"}
//   robo        -> escritório com mesas (uma pessoa em cada); em cada "mesas" um robô de IA cai na cadeira e a pessoa
//                  sai; "salvo" = o jardineiro (na grama) que continua trabalhando
//                  {"tipo":"robo","idx","rotulo","mesas":[{"idx","texto"}] (1-3),"salvo":{"idx","texto"},"fim_idx"}

export const lista = (v: unknown): Bruto[] => (Array.isArray(v) ? (v as Bruto[]) : []);
export const iniE = (e: Bruto) => ta(e.idx) - 0.05;
export const fimE = (e: Bruto) => tfim(e.fim_idx);
export const fora = (t: number, e: Bruto) => t < iniE(e) || t > fimE(e) + 0.35;
export const pop = (t: number, t0: number) => (t0 < Infinity ? mola(t, t0, {damping: 12, stiffness: 190, mass: 0.6}) : 0);
export const itens = (v: unknown, i0: number, max: number) =>
	lista(v)
		.slice(0, max)
		.map((x, k) => ({t: typeof x.idx === 'number' ? ta(x.idx) : i0 + 0.3 + 0.4 * k, texto: str(x.texto), x}));
export const Svg: React.FC<{children: React.ReactNode}> = ({children}) => (
	<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
		{children}
	</svg>
);
export const fimSom = (s: Som[], t: number) => {
	s.push({t, nome: 'whoosh_curto', vol: 0.22});
	return s;
};
// tamanho de letra para a LINHA INTEIRA caber (o Texto não quebra linha) e também a maior palavra (cabe)
export const cabeL = (texto: string, largura: number, base: number) =>
	Math.min(cabe(texto, largura, base), Math.floor(largura / (Math.max(1, String(texto ?? '').length) * 0.6)));
const sub = (o: Bruto | undefined) => (o && typeof o === 'object' ? {t: tOpc(o.idx), texto: str(o.texto)} : null);
export const OURO = '#ffd23d';
export const OURO_ESC = '#a87b00';
export const VERDE_NOTA = '#3fa564';

// ================================================================ CAÇA-NÍQUEL
const SIMB = ['7', '$', '%', '★', '7', 'R$'];
const tCaca = (e: Bruto) => {
	const ini = iniE(e);
	const g = e.giros ? {t: tOpc(e.giros.idx), ate: num(e.giros.ate, 0), texto: str(e.giros.texto)} : null;
	return {ini, placa: str(e.placa, 'BOLSA'), giros: g, res: sub(e.resultado), ganhou: e.ganhou === true, fim: fimE(e)};
};
export const sonsCacaniquel = (e: Bruto): Som[] => {
	const fx = tCaca(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}, {t: fx.ini + 0.3, nome: 'mecanico', vol: 0.25}];
	const parar = fx.res?.t ?? fx.fim;
	for (let x = fx.ini + 0.5; x < Math.min(parar, fx.ini + 8); x += 0.5) s.push({t: x, nome: 'tick_a', vol: 0.12});
	if (fx.res && fx.res.t < Infinity) {
		[0, 1, 2].forEach((k) => s.push({t: fx.res!.t + 0.25 * k + 0.4, nome: 'clique', vol: 0.3}));
		s.push({t: fx.res.t + 1.0, nome: fx.ganhou ? 'sucesso' : 'zero', vol: 0.3});
	}
	return fimSom(s, fx.fim);
};
export const Cacaniquel: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tCaca(e);
	const gira0 = fx.ini + 0.3;
	const parar = fx.res?.t ?? Infinity;
	const finais = fx.ganhou ? [0, 0, 0] : [0, 0, 1];
	const rolo = (k: number) => {
		const vel = 11 + k * 3;
		const tp = parar + 0.25 * k;
		if (t < tp) return Math.max(0, t - gira0) * vel;
		const offP = (tp - gira0) * vel;
		const base = Math.ceil(offP);
		const alvo = base + ((((finais[k] - base) % SIMB.length) + SIMB.length) % SIMB.length) + SIMB.length;
		return offP + (alvo - offP) * suave(lin(t, tp, tp + 0.55));
	};
	const parouTudo = t > parar + 1.0;
	const contaFim = Math.min(parar, (fx.giros?.t ?? fx.ini) + 3.5) - 0.2;
	const n = fx.giros ? Math.round(fx.giros.ate * suave(lin(t, fx.giros.t, contaFim))) : 0;
	const girando = t < parar;
	const alav = girando ? ((t - gira0) % 1.1 < 0.35 ? suave(((t - gira0) % 1.1) / 0.35) : 1 - suave(((t - gira0) % 1.1 - 0.35) / 0.4)) : 0;
	const ang = -35 + 70 * clamp01(alav);
	const ruim = parouTudo && !fx.ganhou;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<defs>
					<linearGradient id={`cn${e.idx}`} x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stopColor="#a3142c" />
						<stop offset="1" stopColor="#3d0612" />
					</linearGradient>
					{[0, 1, 2].map((k) => (
						<clipPath key={k} id={`cnr${e.idx}${k}`}>
							<rect x={378 + k * 112} y={355} width={100} height={120} rx={10} />
						</clipPath>
					))}
				</defs>
				{/* alavanca */}
				<g transform={`translate(752,440) rotate(${ang})`}>
					<rect x={-6} y={-150} width={12} height={150} rx={6} fill="#c8c8d0" />
					<circle cx={0} cy={-158} r={22} fill={VERMELHO} stroke="#fff" strokeWidth={3} />
				</g>
				<rect x={735} y={420} width={36} height={50} rx={8} fill="#555" />
				{/* corpo */}
				<rect x={330} y={300} width={420} height={340} rx={30} fill={`url(#cn${e.idx})`} stroke={OURO} strokeWidth={5} />
				<rect x={375} y={250} width={330} height={72} rx={18} fill="#140810" stroke={OURO} strokeWidth={4} />
				{Array.from({length: 11}).map((_, k) => (
					<circle key={k} cx={390 + k * 30} cy={256} r={6} fill={(Math.floor(t * 6) + k) % 2 ? AMARELO : '#6b4b00'} />
				))}
				<rect x={366} y={345} width={348} height={140} rx={14} fill="#1a0c10" stroke={OURO_ESC} strokeWidth={3} />
				{[0, 1, 2].map((k) => {
					const off = rolo(k);
					const cx = 428 + k * 112;
					const vis: React.ReactNode[] = [];
					const i0 = Math.floor(off);
					for (let i = i0 - 1; i <= i0 + 2; i++) {
						const y = 415 + (i - off) * 78;
						const sb = SIMB[((i % SIMB.length) + SIMB.length) % SIMB.length];
						vis.push(
							<text key={i} x={cx} y={y + 22} textAnchor="middle" fontFamily={ARCHIVO} fontSize={sb.length > 1 ? 44 : 64} fill={sb === '7' ? VERMELHO : '#2a2a2a'}>
								{sb}
							</text>
						);
					}
					return (
						<g key={k}>
							<rect x={378 + k * 112} y={355} width={100} height={120} rx={10} fill="#fffaf0" />
							<g clipPath={`url(#cnr${e.idx}${k})`}>{vis}</g>
							<rect x={378 + k * 112} y={355} width={100} height={120} rx={10} fill="none" stroke={ruim && k === 2 ? VERMELHO : '#888'} strokeWidth={ruim && k === 2 ? 6 : 2} />
						</g>
					);
				})}
				{parouTudo && fx.ganhou && <rect x={366} y={345} width={348} height={140} rx={14} fill="none" stroke={LARANJA} strokeWidth={6} opacity={0.6 + 0.4 * Math.sin(t * 10)} />}
				<rect x={410} y={505} width={260} height={66} rx={10} fill="#050505" stroke={LARANJA} strokeWidth={3} />
				<rect x={370} y={600} width={340} height={22} rx={8} fill="#140810" />
			</Svg>
			<Texto t={t} t0={fx.ini + 0.1} x={540} y={306} texto={fx.placa} tam={cabeL(fx.placa, 300, 42)} cor={AMARELO} />
			{fx.giros && <Texto t={t} t0={fx.giros.t} x={540} y={560} texto={n.toLocaleString('pt-BR')} tam={44} cor={LARANJA} />}
			{fx.giros && fx.giros.texto && <Texto t={t} t0={fx.giros.t + 0.2} x={540} y={621} texto={fx.giros.texto} tam={cabeL(fx.giros.texto, 330, 24)} cor={BRANCO} />}
			{fx.res && fx.res.t < Infinity && (
				<Texto t={t} t0={fx.res.t + 1.0} x={540} y={712} texto={fx.res.texto} tam={cabeL(fx.res.texto, 900, 48)} caixa cor={fx.ganhou ? '#fff' : VERMELHO} borda={fx.ganhou ? LARANJA : VERMELHO} />
			)}
		</Moldura>
	);
};

// ================================================================ ESTRADA (viagem com relógio e engavetamento)
const tEstrada = (e: Bruto) => ({ini: iniE(e), de: str(e.de), para: str(e.para), tempo: sub(e.tempo), trava: sub(e.trava), chega: sub(e.chega), fim: fimE(e)});
export const sonsEstrada = (e: Bruto): Som[] => {
	const fx = tEstrada(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}, {t: fx.ini + 0.3, nome: 'carro_vento', vol: 0.22}];
	if (fx.tempo && fx.tempo.t < Infinity) s.push({t: fx.tempo.t, nome: 'tick_b', vol: 0.3});
	if (fx.trava && fx.trava.t < Infinity) s.push({t: fx.trava.t, nome: 'baque', vol: 0.32}, {t: fx.trava.t + 0.25, nome: 'impacto_leve', vol: 0.25});
	if (fx.chega && fx.chega.t < Infinity) s.push({t: fx.chega.t, nome: 'carro_vento', vol: 0.22}, {t: fx.chega.t + 1.5, nome: 'ding', vol: 0.28});
	return fimSom(s, fx.fim);
};
const Carro: React.FC<{x: number; y: number; cor?: string; roda?: number; s?: number; ang?: number}> = ({x, y, cor = '#3d8bff', roda = 0, s = 1, ang = 0}) => (
	<g transform={`translate(${x},${y}) rotate(${ang}) scale(${s})`}>
		<path d="M -62 -10 L -58 -34 Q -54 -40 -44 -40 L -30 -40 L -14 -62 Q -10 -66 -2 -66 L 26 -66 Q 34 -66 40 -58 L 52 -40 Q 64 -38 64 -26 L 64 -10 Z" fill={cor} stroke="#fff" strokeWidth={3} />
		<path d="M -24 -42 L -10 -60 L 8 -60 L 8 -42 Z M 14 -60 L 26 -60 Q 30 -60 34 -54 L 42 -42 L 14 -42 Z" fill="#cfe8ff" opacity={0.85} />
		<circle cx={58} cy={-30} r={4} fill={AMARELO} />
		{[-36, 38].map((cx) => (
			<g key={cx} transform={`translate(${cx},-8) rotate(${roda})`}>
				<circle r={14} fill="#111" stroke="#ddd" strokeWidth={3} />
				<line x1={-9} x2={9} y1={0} y2={0} stroke="#ddd" strokeWidth={3} />
			</g>
		))}
	</g>
);
const Cidade: React.FC<{x: number; y: number; acesa: boolean}> = ({x, y, acesa}) => (
	<g>
		{[
			[-70, 70, 34],
			[-34, 120, 40],
			[8, 90, 30],
			[40, 140, 34],
		].map(([dx, h, w], k) => (
			<g key={k}>
				<rect x={x + dx} y={y - h} width={w} height={h} fill="#262b3a" stroke="#5b6480" strokeWidth={2} />
				{Array.from({length: Math.floor(h / 22)}).map((_, j) => (
					<rect key={j} x={x + dx + 8} y={y - h + 10 + j * 22} width={w - 16} height={8} fill={acesa && (j + k) % 2 === 0 ? AMARELO : '#3a4054'} />
				))}
			</g>
		))}
	</g>
);
export const Estrada: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tEstrada(e);
	const t0 = fx.ini + 0.35;
	const tTr = fx.trava && fx.trava.t < Infinity ? fx.trava.t : Infinity;
	const tCh = fx.chega && fx.chega.t < Infinity ? fx.chega.t : Infinity;
	let p: number;
	if (tTr < Infinity) {
		p = 0.47 * suave(lin(t, t0, Math.max(t0 + 0.8, tTr)));
		if (tCh < Infinity) p += 0.53 * suave(lin(t, tCh, tCh + 1.6));
	} else {
		p = suave(lin(t, t0, tCh < Infinity ? tCh + 1.6 : t0 + 3.5));
	}
	const X0 = 210;
	const X1 = 860;
	const cx = X0 + (X1 - X0) * p;
	const parado = t >= tTr && t < tCh;
	const roda = p * 2400;
	const trem = parado ? tremida(t, tTr, 10, 0.45) : {x: 0, y: 0};
	const batidos = tTr < Infinity && t >= tTr ? 1 - (tCh < Infinity ? suave(lin(t, tCh - 0.3, tCh + 0.4)) : 0) : 0;
	const relMin = Math.max(0, t - t0) * 300;
	const ROAD = 575;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<Cidade x={115} y={ROAD - 40} acesa />
				<Cidade x={965} y={ROAD - 40} acesa={p > 0.98} />
				<rect x={60} y={ROAD - 40} width={960} height={80} fill="#24242c" />
				<line x1={60} x2={1020} y1={ROAD - 38} y2={ROAD - 38} stroke={BRANCO} strokeWidth={4} />
				<line x1={60} x2={1020} y1={ROAD + 38} y2={ROAD + 38} stroke={BRANCO} strokeWidth={4} />
				<line x1={60} x2={1020} y1={ROAD} y2={ROAD} stroke={AMARELO} strokeWidth={5} strokeDasharray="34 26" strokeDashoffset={-p * 900} />
				{batidos > 0 &&
					[0, 1, 2].map((k) => (
						<g key={k} opacity={batidos} transform={`translate(${trem.x * (k % 2 ? 1 : -1)},0)`}>
							<Carro x={cx + 150 + k * 92} y={ROAD + 10 - (k === 1 ? 26 : 0)} cor={k === 1 ? '#8a8a96' : VERMELHO} ang={k === 1 ? -14 : k === 2 ? 8 : 0} s={0.95} />
						</g>
					))}
				{batidos > 0 && (
					<g opacity={batidos * (0.6 + 0.4 * Math.sin(t * 9))}>
						<path d={`M ${cx + 245} ${ROAD - 150} L ${cx + 285} ${ROAD - 82} L ${cx + 205} ${ROAD - 82} Z`} fill={AMARELO} stroke="#000" strokeWidth={3} />
						<text x={cx + 245} y={ROAD - 92} textAnchor="middle" fontFamily={ARCHIVO} fontSize={40} fill="#000">
							!
						</text>
					</g>
				)}
				<Carro x={cx + trem.x} y={ROAD + 10 + trem.y} roda={roda} cor="#3d8bff" />
				{/* relógio */}
				<g transform="translate(540,300)">
					<circle r={56} fill="#101018" stroke={parado ? VERMELHO : LARANJA} strokeWidth={6} />
					{Array.from({length: 12}).map((_, k) => (
						<line key={k} x1={0} x2={0} y1={-46} y2={-38} stroke={CINZA} strokeWidth={3} transform={`rotate(${k * 30})`} />
					))}
					<line x1={0} y1={0} x2={0} y2={-26} stroke="#fff" strokeWidth={6} strokeLinecap="round" transform={`rotate(${relMin / 12})`} />
					<line x1={0} y1={0} x2={0} y2={-40} stroke={parado ? VERMELHO : LARANJA} strokeWidth={4} strokeLinecap="round" transform={`rotate(${relMin})`} />
					<circle r={6} fill="#fff" />
				</g>
			</Svg>
			{fx.de && <Texto t={t} t0={fx.ini + 0.15} x={150} y={448} texto={fx.de} tam={cabeL(fx.de, 210, 32)} caixa />}
			{fx.para && <Texto t={t} t0={fx.ini + 0.3} x={930} y={448} texto={fx.para} tam={cabeL(fx.para, 210, 32)} caixa />}
			{fx.tempo && fx.tempo.t < Infinity && <Texto t={t} t0={fx.tempo.t} x={540} y={420} texto={fx.tempo.texto} tam={cabeL(fx.tempo.texto, 420, 40)} cor={AMARELO} />}
			{fx.trava && tTr < Infinity && t < tCh && <Texto t={t} t0={tTr} x={540} y={712} texto={fx.trava.texto} tam={cabeL(fx.trava.texto, 900, 48)} caixa cor={VERMELHO} borda={VERMELHO} />}
			{fx.chega && tCh < Infinity && <Texto t={t} t0={tCh + 0.2} x={540} y={712} texto={fx.chega.texto} tam={cabeL(fx.chega.texto, 900, 48)} caixa />}
		</Moldura>
	);
};

// ================================================================ ZIGUE-ZAGUE (sobe e desce que come o dinheiro)
const tZig = (e: Bruto) => {
	const ini = iniE(e);
	const pts = itens(e.pontos, ini, 5).map((p) => ({...p, valor: num(p.x.valor, 100)}));
	return {ini, v0: num(e.inicio?.valor, 100), t0txt: str(e.inicio?.texto, ''), pts, res: sub(e.resultado), fim: fimE(e)};
};
export const sonsZigzag = (e: Bruto): Som[] => {
	const fx = tZig(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	let ant = fx.v0;
	fx.pts.forEach((p) => {
		if (p.t < Infinity) s.push({t: p.t, nome: p.valor < ant ? 'risco' : 'estica', vol: 0.26});
		ant = p.valor;
	});
	if (fx.res && fx.res.t < Infinity) s.push({t: fx.res.t, nome: 'baque', vol: 0.3});
	return fimSom(s, fx.fim);
};
export const Zigzag: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tZig(e);
	const vals = [fx.v0, ...fx.pts.map((p) => p.valor)];
	const lo = Math.min(...vals);
	const hi = Math.max(...vals);
	const pad = Math.max(2, (hi - lo) * 0.18);
	const Y = (v: number) => 600 - ((v - (lo - pad)) / (hi + pad - (lo - pad))) * 300;
	const n = vals.length;
	const X = (k: number) => 190 + (k * 700) / Math.max(1, n - 1);
	const segs: React.ReactNode[] = [];
	const marcas: React.ReactNode[] = [];
	fx.pts.forEach((p, k) => {
		const q = suave(lin(t, p.t, p.t + 0.6));
		if (q <= 0) return;
		const xa = X(k);
		const ya = Y(vals[k]);
		const xb = xa + (X(k + 1) - xa) * q;
		const yb = ya + (Y(p.valor) - ya) * q;
		const cai = p.valor < vals[k];
		segs.push(<line key={k} x1={xa} y1={ya} x2={xb} y2={yb} stroke={cai ? VERMELHO : LARANJA} strokeWidth={10} strokeLinecap="round" />);
		if (q >= 1) marcas.push(<circle key={`m${k}`} cx={X(k + 1)} cy={Y(p.valor)} r={13} fill={cai ? VERMELHO : LARANJA} stroke="#fff" strokeWidth={4} />);
	});
	const ult = fx.pts[fx.pts.length - 1];
	const mostraRes = fx.res && fx.res.t < Infinity && t >= fx.res.t && ult;
	const xr = X(n - 1) + 48;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<rect x={130} y={270} width={820} height={370} rx={18} fill="rgba(10,12,20,0.75)" stroke={CINZA} strokeWidth={2} />
				{[0, 1, 2, 3].map((k) => (
					<line key={k} x1={150} x2={930} y1={300 + k * 100} y2={300 + k * 100} stroke="rgba(255,255,255,0.08)" strokeWidth={2} />
				))}
				<line x1={150} x2={930} y1={Y(fx.v0)} y2={Y(fx.v0)} stroke={BRANCO} strokeWidth={3} strokeDasharray="12 10" opacity={0.7} />
				{segs}
				<circle cx={X(0)} cy={Y(fx.v0)} r={13} fill="#fff" />
				{marcas}
				{mostraRes && (
					<g opacity={clamp01(pop(t, fx.res!.t) * 2)}>
						<line x1={xr} x2={xr} y1={Y(fx.v0)} y2={Y(ult.valor)} stroke={VERMELHO} strokeWidth={6} />
						<line x1={xr - 14} x2={xr + 14} y1={Y(fx.v0)} y2={Y(fx.v0)} stroke={VERMELHO} strokeWidth={6} />
						<line x1={xr - 14} x2={xr + 14} y1={Y(ult.valor)} y2={Y(ult.valor)} stroke={VERMELHO} strokeWidth={6} />
					</g>
				)}
			</Svg>
			<Texto t={t} t0={fx.ini + 0.1} x={X(0)} y={Y(fx.v0) - 26} texto={fx.t0txt || String(fx.v0)} tam={34} />
			{fx.pts.map((p, k) => {
				const cai = p.valor < vals[k];
				const tx = p.texto || String(p.valor);
				return <Texto key={k} t={t} t0={p.t + 0.5} x={X(k + 1)} y={Y(p.valor) + (cai ? 62 : -26)} texto={tx} tam={cabeL(tx, 200, 34)} cor={cai ? VERMELHO : LARANJA} />;
			})}
			{fx.res && fx.res.t < Infinity && <Texto t={t} t0={fx.res.t + 0.1} x={540} y={712} texto={fx.res.texto} tam={cabeL(fx.res.texto, 900, 48)} caixa cor={VERMELHO} borda={VERMELHO} />}
		</Moldura>
	);
};

// ================================================================ ESCUDO (garantia só até um limite)
const tEscudo = (e: Bruto) => ({ini: iniE(e), escudo: str(e.escudo, 'FGC'), limite: sub(e.limite), fora: sub(e.fora), fim: fimE(e)});
export const sonsEscudo = (e: Bruto): Som[] => {
	const fx = tEscudo(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	for (let k = 0; k < 9; k += 2) s.push({t: fx.ini + 0.2 + k * 0.1, nome: 'cartao1', vol: 0.18});
	if (fx.limite && fx.limite.t < Infinity) s.push({t: fx.limite.t, nome: 'energia', vol: 0.28}, {t: fx.limite.t + 0.4, nome: 'brilho', vol: 0.25});
	if (fx.fora && fx.fora.t < Infinity) s.push({t: fx.fora.t, nome: 'risco', vol: 0.3});
	return fimSom(s, fx.fim);
};
const Nota: React.FC<{x: number; y: number; cor: string; op?: number}> = ({x, y, cor, op = 1}) => (
	<g opacity={op}>
		<rect x={x - 150} y={y} width={300} height={28} rx={4} fill={cor} stroke="rgba(0,0,0,0.5)" strokeWidth={2} />
		<rect x={x - 138} y={y + 5} width={276} height={18} rx={3} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth={2} />
		<circle cx={x} cy={y + 14} r={8} fill="rgba(255,255,255,0.5)" />
	</g>
);
export const Escudo: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tEscudo(e);
	const N = 10;
	const PROT = 5;
	const BASE = 650;
	const yLim = BASE - PROT * 30 - 2;
	const tL = fx.limite?.t ?? Infinity;
	const tF = fx.fora?.t ?? Infinity;
	const sobe = tL < Infinity ? mola(t, tL, {damping: 13, stiffness: 120, mass: 0.8}) : 0;
	const notas: React.ReactNode[] = [];
	for (let k = 0; k < N; k++) {
		const tk = fx.ini + 0.2 + k * 0.09;
		const q = suave(lin(t, tk, tk + 0.3));
		if (q <= 0) continue;
		const y = BASE - (k + 1) * 30;
		const ruim = k >= PROT && t >= tF;
		const tr = ruim ? tremida(t, tF + ((k * 0.37) % 0.3), 9, 0.6) : {x: 0, y: 0};
		const balanço = ruim ? Math.sin(t * 7 + k) * 5 : 0;
		notas.push(
			<g key={k} transform={`translate(${tr.x + balanço},${tr.y - (1 - q) * 120})`}>
				<Nota x={540} y={y} cor={ruim ? VERMELHO : VERDE_NOTA} op={q} />
			</g>
		);
	}
	const sh = `M 540 ${yLim - 34} C 610 ${yLim - 6}, 680 ${yLim - 14}, 712 ${yLim - 20} C 716 ${BASE - 50}, 650 ${BASE + 26}, 540 ${BASE + 52} C 430 ${BASE + 26}, 364 ${BASE - 50}, 368 ${yLim - 20} C 400 ${yLim - 14}, 470 ${yLim - 6}, 540 ${yLim - 34} Z`;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				{notas}
				{sobe > 0 && (
					<g transform={`translate(0,${(1 - sobe) * 260})`} opacity={clamp01(sobe * 1.6)}>
						<path d={sh} fill="rgba(40,130,255,0.38)" stroke="#8fd0ff" strokeWidth={7} />
						<path d={sh} fill="none" stroke="#fff" strokeWidth={2} opacity={0.5} transform="translate(540,560) scale(0.9) translate(-540,-560)" />
					</g>
				)}
				{sobe > 0.6 && <line x1={210} x2={1000} y1={yLim} y2={yLim} stroke={LARANJA} strokeWidth={4} strokeDasharray="14 10" />}
			</Svg>
			{sobe > 0 && <Texto t={t} t0={tL + 0.15} x={540} y={BASE - 42} texto={fx.escudo} tam={cabeL(fx.escudo, 260, 58)} cor="#fff" />}
			{fx.limite && tL < Infinity && <Texto t={t} t0={tL + 0.4} x={880} y={yLim - 16} texto={fx.limite.texto} tam={cabeL(fx.limite.texto, 280, 32)} caixa />}
			{fx.fora && tF < Infinity && <Texto t={t} t0={tF + 0.1} x={540} y={BASE - N * 30 - 34} texto={fx.fora.texto} tam={cabeL(fx.fora.texto, 820, 42)} caixa cor={VERMELHO} borda={VERMELHO} />}
		</Moldura>
	);
};

// ================================================================ CARA OU COROA (aposta x garantido)
const tMoeda = (e: Bruto) => {
	const ini = iniE(e);
	const r = e.resultado && typeof e.resultado === 'object' ? e.resultado : null;
	const lado: 'cara' | 'coroa' = r?.lado === 'coroa' ? 'coroa' : 'cara';
	return {
		ini,
		cara: str(e.cara, 'CARA'),
		coroa: str(e.coroa, 'COROA'),
		gira: typeof e.gira_idx === 'number' ? ta(e.gira_idx) : ini + 0.35,
		seguro: sub(e.seguro),
		res: r ? {t: tOpc(r.idx), texto: str(r.texto), lado, ruim: typeof r.ruim === 'boolean' ? r.ruim : lado === 'coroa'} : null,
		fim: fimE(e),
	};
};
export const sonsCaraoucoroa = (e: Bruto): Som[] => {
	const fx = tMoeda(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}, {t: fx.gira, nome: 'swish', vol: 0.28}];
	if (fx.seguro && fx.seguro.t < Infinity) s.push({t: fx.seguro.t, nome: 'cartao2', vol: 0.3});
	if (fx.res && fx.res.t < Infinity) s.push({t: fx.res.t + 0.5, nome: 'clique', vol: 0.32}, {t: fx.res.t + 0.7, nome: fx.res.ruim ? 'zero' : 'sucesso', vol: 0.28});
	return fimSom(s, fx.fim);
};
export const Caraoucoroa: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tMoeda(e);
	const cx = fx.seguro ? 730 : 540;
	const R = 128;
	const W = 13;
	const tp = fx.res && fx.res.t < Infinity ? fx.res.t : Infinity;
	let th: number;
	let alto: number;
	if (t < tp) {
		th = Math.max(0, t - fx.gira) * W;
		alto = t > fx.gira ? Math.abs(Math.sin((t - fx.gira) * 2.6)) * 70 : 0;
	} else {
		const thP = Math.max(0, tp - fx.gira) * W;
		const volta = 2 * Math.PI;
		const alvo = (Math.floor(thP / volta) + 2) * volta + (fx.res!.lado === 'coroa' ? Math.PI : 0);
		const q = suave(lin(t, tp, tp + 0.55));
		th = thP + (alvo - thP) * q;
		alto = Math.abs(Math.sin((tp - fx.gira) * 2.6)) * 70 * (1 - q);
	}
	const c = Math.cos(th);
	const sx = Math.max(0.05, Math.abs(c));
	const face = c >= 0 ? fx.cara : fx.coroa;
	const cy = 440 - alto;
	const parou = t >= tp + 0.55;
	const fs = Math.min(84, Math.floor((R * 1.6) / (Math.max(1, face.length) * 0.62)));
	const corRes = fx.res?.ruim ? VERMELHO : LARANJA;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<ellipse cx={cx} cy={612} rx={110 - alto * 0.6} ry={16} fill="rgba(0,0,0,0.45)" />
				<g transform={`translate(${cx},${cy}) scale(${sx},1)`}>
					<circle r={R} fill={c >= 0 ? OURO : '#e8c23a'} stroke={OURO_ESC} strokeWidth={8 / sx > 40 ? 40 : 8 / sx} />
					<circle r={R - 18} fill="none" stroke={OURO_ESC} strokeWidth={4} opacity={0.6} />
					<text y={fs * 0.36} textAnchor="middle" fontFamily={ARCHIVO} fontSize={fs} fill={c >= 0 ? '#5a3d00' : '#7a1a10'}>
						{face}
					</text>
				</g>
				{parou && <circle cx={cx} cy={cy} r={R + 14} fill="none" stroke={corRes} strokeWidth={6} opacity={0.5 + 0.5 * Math.sin(t * 9)} />}
				{fx.seguro && fx.seguro.t < Infinity && t >= fx.seguro.t && (
					<g opacity={clamp01(pop(t, fx.seguro.t) * 2)} transform={`translate(300,440) scale(${0.7 + 0.3 * pop(t, fx.seguro.t)}) translate(-300,-440)`}>
						<rect x={160} y={320} width={280} height={250} rx={22} fill="rgba(12,8,22,0.9)" stroke={LARANJA} strokeWidth={4} />
						<path d="M 270 400 L 270 372 Q 270 340 300 340 Q 330 340 330 372 L 330 400" fill="none" stroke={LARANJA} strokeWidth={10} />
						<rect x={252} y={396} width={96} height={72} rx={10} fill={LARANJA} />
						<circle cx={300} cy={428} r={9} fill="#111" />
					</g>
				)}
			</Svg>
			{fx.seguro && fx.seguro.t < Infinity && <Texto t={t} t0={fx.seguro.t + 0.15} x={300} y={540} texto={fx.seguro.texto} tam={cabeL(fx.seguro.texto, 250, 34)} cor="#fff" />}
			{fx.res && tp < Infinity && <Texto t={t} t0={tp + 0.6} x={540} y={712} texto={fx.res.texto} tam={cabeL(fx.res.texto, 900, 48)} caixa cor={fx.res.ruim ? VERMELHO : '#fff'} borda={corRes} />}
		</Moldura>
	);
};

// ================================================================ ROBÔ (a IA tomando as mesas do escritório)
const tRobo = (e: Bruto) => {
	const ini = iniE(e);
	return {ini, mesas: itens(e.mesas, ini, 3), salvo: sub(e.salvo), fim: fimE(e)};
};
export const sonsRobo = (e: Bruto): Som[] => {
	const fx = tRobo(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	fx.mesas.forEach((m) => m.t < Infinity && s.push({t: m.t, nome: 'mecanico', vol: 0.26}, {t: m.t + 0.35, nome: 'baque', vol: 0.24}));
	if (fx.salvo && fx.salvo.t < Infinity) s.push({t: fx.salvo.t, nome: 'brilho', vol: 0.28});
	return fimSom(s, fx.fim);
};
const Robo: React.FC<{x: number; y: number; t: number}> = ({x, y, t}) => (
	<g transform={`translate(${x},${y})`}>
		<line x1={0} x2={0} y1={-112} y2={-128} stroke="#c9d6e6" strokeWidth={4} />
		<circle cx={0} cy={-132} r={7} fill={VERMELHO} opacity={0.6 + 0.4 * Math.sin(t * 12)} />
		<rect x={-28} y={-112} width={56} height={46} rx={12} fill="#a9bdd3" stroke="#fff" strokeWidth={3} />
		<rect x={-20} y={-102} width={40} height={20} rx={6} fill="#0d1622" />
		<circle cx={-9} cy={-92} r={5} fill="#4fc3ff" />
		<circle cx={9} cy={-92} r={5} fill="#4fc3ff" />
		<rect x={-24} y={-62} width={48} height={40} rx={8} fill="#8ea4bd" stroke="#fff" strokeWidth={3} />
		<text x={0} y={-34} textAnchor="middle" fontFamily={ARCHIVO} fontSize={20} fill="#0d1622">
			IA
		</text>
	</g>
);
export const RoboIA: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tRobo(e);
	const n = fx.mesas.length + (fx.salvo ? 1 : 0);
	const xs = Array.from({length: Math.max(1, n)}).map((_, k) => (n <= 1 ? 540 : 190 + (k * 700) / (n - 1)));
	const MESA = 560;
	const g = fx.salvo ? xs[n - 1] : -1;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				{fx.mesas.map((m, k) => {
					const x = xs[k];
					const cai = m.t < Infinity ? mola(t, m.t, {damping: 14, stiffness: 160, mass: 0.8}) : 0;
					const sai = m.t < Infinity ? suave(lin(t, m.t + 0.2, m.t + 0.9)) : 0;
					return (
						<g key={k}>
							{sai < 1 && (
								<g opacity={1 - sai} transform={`translate(${x + sai * 120},${MESA + 30 + sai * 60}) rotate(${sai * 40}) translate(${-x},${-(MESA + 30)})`}>
									<Boneco x={x} y={MESA + 30} s={1.05} />
								</g>
							)}
							{cai > 0 && <Robo x={x} y={MESA + 30 - (1 - cai) * 380} t={t} />}
							<rect x={x - 32} y={MESA - 70} width={64} height={44} rx={5} fill="#1c2230" stroke={cai > 0.5 ? '#4fc3ff' : CINZA} strokeWidth={3} transform="translate(78,0)" />
							<rect x={x - 100} y={MESA - 24} width={200} height={16} rx={4} fill="#8a6a4a" />
							<rect x={x - 92} y={MESA - 8} width={184} height={70} rx={4} fill="#5e4630" />
						</g>
					);
				})}
				{fx.salvo && (
					<g>
						<ellipse cx={g} cy={MESA + 64} rx={110} ry={22} fill="#2f7a3a" />
						<path d={`M ${g + 44} ${MESA + 60} L ${g + 44} ${MESA - 40}`} stroke="#8a6a4a" strokeWidth={6} />
						<circle cx={g + 44} cy={MESA - 64} r={34} fill="#3faa52" />
						<circle cx={g + 66} cy={MESA - 44} r={24} fill="#35963f" />
						<g transform={`rotate(${Math.sin(t * 4) * 8},${g - 20},${MESA})`}>
							<line x1={g - 20} y1={MESA - 40} x2={g - 60} y2={MESA + 60} stroke={'hsl(36,46%,60%)'} strokeWidth={6} />
							<line x1={g - 78} y1={MESA + 60} x2={g - 42} y2={MESA + 60} stroke={'hsl(36,46%,60%)'} strokeWidth={6} />
						</g>
						<Boneco x={g - 10} y={MESA + 62} s={1.05} passo={t * 3} />
					</g>
				)}
			</Svg>
			{fx.mesas.map((m, k) => {
				const roubada = m.t < Infinity && t >= m.t + 0.3;
				return (
					<Texto key={k} t={t} t0={fx.ini + 0.15 + k * 0.1} x={xs[k]} y={706} texto={m.texto} tam={cabeL(m.texto, 185, 30)} caixa cor={roubada ? VERMELHO : '#fff'} borda={roubada ? VERMELHO : CINZA} />
				);
			})}
			{fx.salvo && fx.salvo.t < Infinity && <Texto t={t} t0={fx.salvo.t} x={g} y={706} texto={fx.salvo.texto} tam={cabeL(fx.salvo.texto, 185, 30)} caixa />}
			{fx.salvo && fx.salvo.t < Infinity && t >= fx.salvo.t && (
				<div style={{position: 'absolute', left: g - 40, top: 330, width: 80, height: 80, borderRadius: 40, background: LARANJA, opacity: clamp01(pop(t, fx.salvo.t) * 2), transform: `scale(${pop(t, fx.salvo.t)})`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: ARCHIVO, fontSize: 50, color: '#fff'}}>
					✓
				</div>
			)}
		</Moldura>
	);
};
