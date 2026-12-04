import React from 'react';
import {random, useCurrentFrame} from 'remotion';
import {ARCHIVO} from '../fontes';
import {Bruto, cabe, clamp01, FPS, lin, mola, Som, suave, ta, tfim} from '../tempo';
import {AMARELO, Boneco, BRANCO, CINZA, LARANJA, Moeda, Moldura, str, Texto, tOpc, VERMELHO} from './Economia';
import {IconeCoisa} from './Assunto1';

// EFEITOS NOVOS de 03/12/2026 — parte 2 (ep. 1 de finanças). Cada um desenha a coisa dita. Textos só do efeitos.json.
//   duascontas -> conta da EMPRESA e conta da FAMÍLIA; boletos pessoais saindo da empresa levam X vermelho e o saldo
//                 da empresa cai; no "certo" sai uma seta única empresa -> família (o salário) e o resto apaga
//                 {"tipo":"duascontas","idx","rotulo","pj","pf","errados":[{"idx","texto"}] (até 3),"certo":{"idx","texto"},"fim_idx"}
//   predio     -> prédio subindo andar por andar em cima de uma base pequena; no "racha_idx" a base racha e ele entorta
//                 {"tipo":"predio","idx","rotulo","base","andares":{"idx","ate"},"racha_idx","racha_texto","fim_idx"}
//   preco      -> etiqueta de preço balançando; tesoura corta o preço ("corta_idx"); no "sobe_idx" a seta tenta subir e bate no teto
//                 {"tipo":"preco","idx","rotulo","de","para","corta_idx","sobe_idx","sobe_texto","fim_idx"}
//   cadeado    -> baú de dinheiro trancado com corrente e cadeado; no "abre_idx" o cadeado cai, abre e as moedas
//                 voam para as pessoas e voltam em dobro
//                 {"tipo":"cadeado","idx","rotulo","fechado","abre_idx","aberto","fim_idx"}
//   gps        -> mapa: o carrinho dá voltas no mesmo quarteirão; no "recalc_idx" aparece RECALCULANDO e a rota nova
//                 leva até a bandeira do destino
//                 {"tipo":"gps","idx","rotulo","volta_texto","recalc_idx","recalc_texto","destino","fim_idx"}
//   busca      -> barra de busca digitando a pergunta; respostas chovem num funil; no "filtro" sai uma só, aprovada
//                 {"tipo":"busca","idx","rotulo","pergunta","resultados_idx","filtro":{"idx","texto"},"fim_idx"}
//   talentos   -> 3 servos com sacos de dinheiro; no "multiplica" os 2 primeiros dobram; no "enterra" o 3º cava e enterra o dele
//                 {"tipo":"talentos","idx","rotulo","sacos":[{"idx","texto"}] (3),"multiplica":{"idx","texto"},"enterra":{"idx","texto"},"fim_idx"}
//   casa       -> casa em corte com a mesa posta; cada pessoa entra pela porta e senta; cor "ruim" = entra vermelha e a casa treme
//                 {"tipo":"casa","idx","rotulo","entram":[{"idx","texto","cor"}] (até 4),"fim_idx"}
//   entrega    -> mãos segurando a empresa; no "entrega_idx" ela sobe para a luz; no "novo" nasce um broto brilhando nas mãos
//                 {"tipo":"entrega","idx","rotulo","coisa","entrega_idx","novo":{"idx","texto"},"fim_idx"}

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
const Caixinha: React.FC<{x: number; y: number; w: number; h: number; texto: string; tam: number; cor?: string; op?: number}> = ({x, y, w, h, texto, tam, cor = '#fff', op = 1}) => (
	<div style={{position: 'absolute', left: x - w / 2, top: y - h / 2, width: w, height: h, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontFamily: ARCHIVO, fontSize: tam, lineHeight: 1.02, color: cor, opacity: op}}>{texto}</div>
);

// ================================================================ DUAS CONTAS (empresa x família)
const tDuas = (e: Bruto) => {
	const i0 = iniE(e);
	return {ini: i0, pj: str(e.pj), pf: str(e.pf), errados: itens(e.errados, i0, 3), certo: opc(e.certo), fim: fimE(e)};
};
export const sonsDuascontas = (e: Bruto): Som[] => {
	const fx = tDuas(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	fx.errados.forEach((x) => x.t < Infinity && s.push({t: x.t, nome: 'swish', vol: 0.25}, {t: x.t + 0.45, nome: 'risco', vol: 0.28}));
	if (fx.certo && fx.certo.t < Infinity) s.push({t: fx.certo.t, nome: 'energia', vol: 0.25}, {t: fx.certo.t + 0.7, nome: 'sucesso', vol: 0.22});
	return fimSom(s, fx.fim);
};
export const Duascontas: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tDuas(e);
	const pc = fx.certo ? pop(t, fx.certo.t) : 0;
	const erros = fx.errados.filter((x) => t >= x.t + 0.45).length;
	const saldo = Math.max(0.08, 1 - erros * 0.3) + (pc > 0 ? 0.7 * clamp01(pc) * (1 - Math.max(0.08, 1 - erros * 0.3)) : 0);
	const conta = (cx: number, nome: string, icone: string, barra: number, ruim: boolean) => (
		<g>
			<rect x={cx - 140} y={290} width={280} height={250} rx={24} fill="#141924" stroke={ruim ? VERMELHO : CINZA} strokeWidth={4} />
			<IconeCoisa nome={icone} x={cx} y={375} s={0.8} />
			<rect x={cx - 110} y={500} width={220} height={18} rx={9} fill="rgba(255,255,255,0.12)" />
			<rect x={cx - 110} y={500} width={220 * clamp01(barra)} height={18} rx={9} fill={ruim ? VERMELHO : LARANJA} />
		</g>
	);
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				{conta(230, fx.pj, 'predio', saldo, saldo < 0.5 && pc === 0)}
				{conta(850, fx.pf, 'casa', pc > 0 ? 0.3 + 0.6 * clamp01(pc) : 0.3, false)}
				{fx.errados.map((x, k) => {
					const p = lin(t, x.t, x.t + 0.45);
					if (p <= 0) return null;
					const y = 330 + k * 88;
					const xx = 330 + 210 * suave(p);
					const apaga = pc > 0 ? 0.25 : 1;
					return (
						<g key={k} opacity={apaga}>
							<rect x={xx - 125} y={y - 32} width={250} height={64} rx={8} fill="#f2efe6" stroke="#fff" strokeWidth={2} />
							{t >= x.t + 0.45 && (
								<g transform={`translate(${xx + 112},${y - 22}) scale(${clamp01(pop(t, x.t + 0.45))})`}>
									<circle r={22} fill={VERMELHO} />
									<path d="M -9 -9 L 9 9 M 9 -9 L -9 9" stroke="#fff" strokeWidth={5} />
								</g>
							)}
						</g>
					);
				})}
				{fx.certo && pc > 0 && (
					<g opacity={clamp01(pc * 2)}>
						<path d={`M 300 560 Q 540 ${690} 780 560`} fill="none" stroke={LARANJA} strokeWidth={16} strokeLinecap="round" strokeDasharray={560} strokeDashoffset={560 * (1 - clamp01(lin(t, fx.certo.t, fx.certo.t + 0.7)))} />
						{t > fx.certo.t + 0.6 && <path d="M 780 560 l -38 2 l 22 30 Z" fill={LARANJA} />}
						{[0, 1, 2].map((k) => {
							const q = ((t - fx.certo!.t) * 0.7 + k / 3) % 1;
							if (t < fx.certo!.t + 0.7) return null;
							const x = 300 + 480 * q;
							const y = 560 + 2 * (1 - 2 * Math.abs(q - 0.5)) * 65;
							return <Moeda key={k} x={x} y={y} r={16} />;
						})}
					</g>
				)}
			</Svg>
			<Caixinha x={230} y={460} w={260} h={44} texto={fx.pj} tam={cabe(fx.pj, 250, 34)} />
			<Caixinha x={850} y={460} w={260} h={44} texto={fx.pf} tam={cabe(fx.pf, 250, 34)} />
			{fx.errados.map((x, k) => {
				const p = lin(t, x.t, x.t + 0.45);
				if (p <= 0) return null;
				return <Caixinha key={k} x={330 + 210 * suave(p) - 12} y={330 + k * 88} w={220} h={56} texto={x.texto} tam={cabe(x.texto, 210, 28)} cor="#1a1410" op={pc > 0 ? 0.25 : 1} />;
			})}
			{fx.certo && fx.certo.t < Infinity && <Texto t={t} t0={fx.certo.t + 0.4} x={540} y={700} texto={fx.certo.texto} tam={cabe(fx.certo.texto, 600, 40)} caixa />}
		</Moldura>
	);
};

// ================================================================ PRÉDIO SEM BASE
const tPredio = (e: Bruto) => ({
	ini: iniE(e),
	base: str(e.base),
	andares: e.andares ? {t: tOpc(e.andares.idx), ate: Math.max(2, Math.min(9, Math.round(Number(e.andares.ate) || 8)))} : {t: iniE(e) + 0.3, ate: 8},
	racha: tOpc(e.racha_idx),
	rachaTexto: str(e.racha_texto),
	fim: fimE(e),
});
export const sonsPredio = (e: Bruto): Som[] => {
	const fx = tPredio(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	if (fx.andares.t < Infinity) for (let k = 0; k < fx.andares.ate; k++) s.push({t: fx.andares.t + k * 0.22, nome: 'junta', vol: 0.22});
	if (fx.racha < Infinity) s.push({t: fx.racha, nome: 'risco', vol: 0.3}, {t: fx.racha + 0.3, nome: 'baque', vol: 0.32});
	return fimSom(s, fx.fim);
};
export const Predio: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tPredio(e);
	const CH = 660;
	const AND = 44;
	const feitos = fx.andares.t < Infinity ? Math.min(fx.andares.ate, Math.max(0, (t - fx.andares.t) / 0.22)) : 0;
	const pr = fx.racha < Infinity ? lin(t, fx.racha, fx.racha + 1.2) : 0;
	const giro = 11 * suave(pr) + (pr > 0 && pr < 1 ? Math.sin(t * 30) * 1.5 : 0);
	const ruim = pr > 0.2;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<rect x={150} y={CH} width={780} height={6} fill={CINZA} />
				<rect x={490} y={CH - 26} width={100} height={26} fill="#6b7280" stroke="#fff" strokeWidth={2} />
				{pr > 0 && <path d={`M 520 ${CH - 26} l 10 10 l -8 6 l 12 10`} stroke={VERMELHO} strokeWidth={4} fill="none" />}
				<g transform={`rotate(${giro} 590 ${CH - 26})`}>
					{Array.from({length: Math.ceil(feitos)}).map((_, k) => {
						const p = clamp01(feitos - k);
						const y = CH - 26 - (k + 1) * AND + (1 - p) * -60;
						return (
							<g key={k} opacity={p}>
								<rect x={430} y={y} width={220} height={AND - 2} fill={ruim ? '#5b2a28' : '#d6dbe4'} stroke="#fff" strokeWidth={2} />
								{[0, 1, 2, 3].map((c) => (
									<rect key={c} x={446 + c * 50} y={y + 10} width={30} height={22} fill={random(`j${k}${c}`) > 0.4 ? '#ffd86b' : '#3b4656'} />
								))}
							</g>
						);
					})}
				</g>
				{pr > 0 &&
					Array.from({length: 6}).map((_, k) => {
						const q = lin(t, fx.racha + 0.3 + k * 0.08, fx.racha + 1.2 + k * 0.08);
						if (q <= 0 || q >= 1) return null;
						return <rect key={k} x={620 + k * 24 + q * 40} y={420 + q * q * 230} width={14} height={14} fill="#9aa3b2" transform={`rotate(${q * 300} ${627 + k * 24} ${427 + q * q * 230})`} />;
					})}
			</Svg>
			{fx.base && <Texto t={t} t0={fx.ini + 0.2} x={260} y={650} texto={fx.base} tam={cabe(fx.base, 220, 30)} caixa borda={ruim ? VERMELHO : LARANJA} />}
			{fx.racha < Infinity && <Texto t={t} t0={fx.racha + 0.4} x={540} y={300} texto={fx.rachaTexto} tam={cabe(fx.rachaTexto, 820, 48)} caixa cor={VERMELHO} borda={VERMELHO} />}
		</Moldura>
	);
};

// ================================================================ PREÇO (tesoura e teto)
const tPreco = (e: Bruto) => ({ini: iniE(e), de: str(e.de), para: str(e.para), corta: tOpc(e.corta_idx), sobe: tOpc(e.sobe_idx), sobeTexto: str(e.sobe_texto), fim: fimE(e)});
export const sonsPreco = (e: Bruto): Som[] => {
	const fx = tPreco(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	if (fx.corta < Infinity) s.push({t: fx.corta + 0.2, nome: 'risco', vol: 0.3}, {t: fx.corta + 0.5, nome: 'zero', vol: 0.22});
	if (fx.sobe < Infinity) s.push({t: fx.sobe + 0.45, nome: 'baque', vol: 0.32});
	return fimSom(s, fx.fim);
};
export const Preco: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tPreco(e);
	const ga = Math.sin(t * 2.4) * 5;
	const pt = lin(t, fx.corta, fx.corta + 0.5);
	const cortou = t >= fx.corta + 0.35;
	const ps = fx.sobe < Infinity ? lin(t, fx.sobe, fx.sobe + 0.45) : 0;
	const volta = fx.sobe < Infinity ? lin(t, fx.sobe + 0.45, fx.sobe + 1.0) : 0;
	const seta = ps > 0 ? 600 - 260 * suave(ps) + 90 * Math.sin(volta * Math.PI) * (1 - volta) + 60 * suave(volta) : 0;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<g transform={`rotate(${ga} 540 280)`}>
					<line x1={540} y1={260} x2={540} y2={330} stroke={BRANCO} strokeWidth={4} />
					<path d="M 380 330 L 700 330 L 760 420 L 700 510 L 380 510 Z" fill="#f2efe6" stroke="#fff" strokeWidth={4} />
					<circle cx={710} cy={420} r={14} fill="#141924" />
					{cortou && <line x1={400} y1={400} x2={680} y2={400} stroke={VERMELHO} strokeWidth={8} />}
				</g>
				{pt > 0 && pt < 1 && (
					<g transform={`translate(${360 + 380 * pt},400) rotate(${Math.sin(t * 40) * 12})`}>
						<circle cx={-40} cy={-22} r={18} fill="none" stroke={BRANCO} strokeWidth={6} />
						<circle cx={-40} cy={22} r={18} fill="none" stroke={BRANCO} strokeWidth={6} />
						<path d="M -25 -12 L 50 6 M -25 12 L 50 -6" stroke="#cfd5de" strokeWidth={8} strokeLinecap="round" />
					</g>
				)}
				{cortou && (
					<g opacity={clamp01(pop(t, fx.corta + 0.35) * 2)}>
						<path d="M 300 420 L 300 520 M 280 500 L 300 525 L 320 500" stroke={VERMELHO} strokeWidth={8} fill="none" strokeLinecap="round" />
					</g>
				)}
				{fx.sobe < Infinity && t >= fx.sobe && (
					<g>
						<rect x={300} y={290} width={480} height={14} rx={7} fill={VERMELHO} opacity={clamp01(ps * 3)} />
						<g transform={`translate(860,${seta})`}>
							<path d="M 0 0 L 0 110 M -26 26 L 0 0 L 26 26" stroke={LARANJA} strokeWidth={10} fill="none" strokeLinecap="round" />
						</g>
						{volta > 0 && volta < 0.6 && <circle cx={860} cy={300} r={20 + 60 * volta} fill="none" stroke={VERMELHO} strokeWidth={5} opacity={1 - volta / 0.6} />}
					</g>
				)}
			</Svg>
			<div style={{position: 'absolute', left: 380, top: cortou ? 345 : 375, width: 320, textAlign: 'center', fontFamily: ARCHIVO, fontSize: cabe(fx.de, 300, cortou ? 46 : 70), color: cortou ? '#8a8a8a' : '#1a1410', transform: `rotate(${ga}deg)`, transformOrigin: '160px -60px'}}>{fx.de}</div>
			{cortou && <div style={{position: 'absolute', left: 380, top: 418, width: 320, textAlign: 'center', fontFamily: ARCHIVO, fontSize: cabe(fx.para, 300, 64), color: VERMELHO, transform: `rotate(${ga}deg) scale(${clamp01(pop(t, fx.corta + 0.35))})`, transformOrigin: '160px -110px'}}>{fx.para}</div>}
			{fx.sobe < Infinity && <Texto t={t} t0={fx.sobe + 0.5} x={540} y={640} texto={fx.sobeTexto} tam={cabe(fx.sobeTexto, 860, 44)} caixa cor={VERMELHO} borda={VERMELHO} />}
		</Moldura>
	);
};

// ================================================================ CADEADO (baú trancado -> generosidade)
const tCad = (e: Bruto) => ({ini: iniE(e), fechado: str(e.fechado), abre: tOpc(e.abre_idx), aberto: str(e.aberto), fim: fimE(e)});
export const sonsCadeado = (e: Bruto): Som[] => {
	const fx = tCad(e);
	const s: Som[] = [{t: fx.ini, nome: 'mecanico', vol: 0.25}];
	if (fx.abre < Infinity) s.push({t: fx.abre, nome: 'clique', vol: 0.32}, {t: fx.abre + 0.3, nome: 'baque', vol: 0.25}, {t: fx.abre + 0.6, nome: 'brilho', vol: 0.3}, {t: fx.abre + 1.4, nome: 'cartao2', vol: 0.25});
	return fimSom(s, fx.fim);
};
export const Cadeado: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tCad(e);
	const pa = fx.abre < Infinity ? lin(t, fx.abre, fx.abre + 0.8) : 0;
	const aberto = pa > 0;
	const treme = !aberto ? Math.sin(t * 22) * 2 : 0;
	const tampa = -70 * suave(lin(t, fx.abre + 0.3, fx.abre + 0.9));
	const pessoas = [
		{x: 200, y: 650},
		{x: 880, y: 650},
		{x: 540, y: 290},
	];
	const moedas: React.ReactNode[] = [];
	if (aberto)
		pessoas.forEach((o, k) => {
			for (let j = 0; j < 2; j++) {
				const t0 = fx.abre + 0.7 + k * 0.15 + j * 0.2;
				const ida = lin(t, t0, t0 + 0.6);
				const volta = lin(t, t0 + 1.0, t0 + 1.6);
				if (ida <= 0) continue;
				const fx0 = 540;
				const fy0 = 470;
				const tx = o.x;
				const ty = o.y - 110;
				let x = fx0 + (tx - fx0) * suave(ida);
				let y = fy0 + (ty - fy0) * suave(ida) - Math.sin(ida * Math.PI) * 80;
				if (volta > 0) {
					x = tx + (fx0 - tx) * suave(volta);
					y = ty + (fy0 - ty) * suave(volta) - Math.sin(volta * Math.PI) * 80;
				}
				if (volta >= 1) continue;
				moedas.push(<Moeda key={`${k}${j}`} x={x} y={y} r={volta > 0 ? 24 : 18} />);
				if (volta > 0) moedas.push(<Moeda key={`b${k}${j}`} x={x + 22} y={y + 10} r={20} />);
			}
		});
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				{aberto && (
					<g opacity={clamp01(pa * 2)}>
						{Array.from({length: 10}).map((_, k) => (
							<path key={k} d="M 540 470 L 520 230 L 560 230 Z" fill="rgba(255,220,110,0.22)" transform={`rotate(${k * 36 + t * 20} 540 470)`} />
						))}
					</g>
				)}
				{pessoas.slice(0, 2).map((o, k) => (
					<g key={k} opacity={aberto ? 1 : 0.35}>
						<Boneco x={o.x} y={o.y} s={1.1} />
					</g>
				))}
				<g transform={`translate(${treme},0)`}>
					<rect x={400} y={460} width={280} height={170} rx={18} fill="#4a3f36" stroke="#fff" strokeWidth={5} />
					<g transform={`rotate(${tampa} 400 460)`}>
						<path d="M 400 460 L 400 410 Q 540 360 680 410 L 680 460 Z" fill="#5a4d42" stroke="#fff" strokeWidth={5} />
					</g>
					{aberto && <ellipse cx={540} cy={462} rx={120} ry={18} fill={AMARELO} opacity={clamp01(pa * 2)} />}
					<g opacity={1 - clamp01(pa * 2)}>
						<path d="M 380 500 L 700 580 M 380 580 L 700 500" stroke="#9aa3b2" strokeWidth={14} strokeDasharray="22 8" />
					</g>
					<g transform={`translate(540,${540 + 200 * pa * pa}) rotate(${pa * 60})`} opacity={1 - lin(t, fx.abre + 0.5, fx.abre + 0.8)}>
						<path d="M -26 -10 L -26 -40 Q 0 -70 26 -40 L 26 -10" stroke="#cfd5de" strokeWidth={10} fill="none" transform={`translate(0,${-pa * 20})`} />
						<rect x={-40} y={-12} width={80} height={64} rx={10} fill={AMARELO} stroke="#8a6d00" strokeWidth={4} />
						<circle cy={16} r={8} fill="#8a6d00" />
					</g>
				</g>
				{moedas}
			</Svg>
			{!aberto && <Texto t={t} t0={fx.ini + 0.3} x={540} y={690} texto={fx.fechado} tam={cabe(fx.fechado, 860, 40)} caixa borda={VERMELHO} />}
			{fx.abre < Infinity && <Texto t={t} t0={fx.abre + 0.5} x={540} y={690} texto={fx.aberto} tam={cabe(fx.aberto, 860, 44)} caixa />}
		</Moldura>
	);
};

// ================================================================ GPS (dando voltas -> recalculando)
const ROTA = [
	[430, 560],
	[600, 560],
	[600, 410],
	[800, 410],
	[800, 330],
];
const naRota = (q: number) => {
	const segs = ROTA.slice(1).map((p, k) => Math.hypot(p[0] - ROTA[k][0], p[1] - ROTA[k][1]));
	const total = segs.reduce((a, b) => a + b, 0);
	let d = q * total;
	for (let k = 0; k < segs.length; k++) {
		if (d <= segs[k]) {
			const f = d / segs[k];
			return {x: ROTA[k][0] + (ROTA[k + 1][0] - ROTA[k][0]) * f, y: ROTA[k][1] + (ROTA[k + 1][1] - ROTA[k][1]) * f, total};
		}
		d -= segs[k];
	}
	return {x: ROTA[ROTA.length - 1][0], y: ROTA[ROTA.length - 1][1], total};
};
const naVolta = (q: number) => {
	// quarteirão x 260..430, y 400..560, sentido horário a partir de (430,560)
	const P = [
		[430, 560],
		[260, 560],
		[260, 400],
		[430, 400],
		[430, 560],
	];
	const f = q * 4;
	const k = Math.min(3, Math.floor(f));
	const r = f - k;
	return {x: P[k][0] + (P[k + 1][0] - P[k][0]) * r, y: P[k][1] + (P[k + 1][1] - P[k][1]) * r};
};
const tGps = (e: Bruto) => ({ini: iniE(e), volta: str(e.volta_texto), recalc: tOpc(e.recalc_idx), recalcTexto: str(e.recalc_texto), destino: str(e.destino), fim: fimE(e)});
export const sonsGps = (e: Bruto): Som[] => {
	const fx = tGps(e);
	const s: Som[] = [{t: fx.ini, nome: 'deslize', vol: 0.3}];
	if (fx.recalc < Infinity) s.push({t: fx.recalc, nome: 'ding', vol: 0.3}, {t: fx.recalc + 0.25, nome: 'ding', vol: 0.25}, {t: fx.recalc + 1.1, nome: 'energia', vol: 0.25}, {t: fx.recalc + 2.4, nome: 'sucesso', vol: 0.25});
	return fimSom(s, fx.fim);
};
export const Gps: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tGps(e);
	const antes = t < fx.recalc + 1.0;
	const calc = fx.recalc < Infinity && t >= fx.recalc && t < fx.recalc + 1.1;
	const pr = fx.recalc < Infinity ? lin(t, fx.recalc + 1.0, fx.recalc + 2.4) : 0;
	const pos = antes ? naVolta(((t - fx.ini) * 0.45) % 1) : naRota(suave(pr));
	const rotaLen = naRota(1).total;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<rect x={150} y={250} width={780} height={440} rx={28} fill="#10151f" stroke={CINZA} strokeWidth={3} />
				{[330, 410, 490, 560, 640].map((y) => (
					<line key={y} x1={160} x2={920} y1={y} y2={y} stroke="#252d3b" strokeWidth={18} />
				))}
				{[260, 430, 600, 800].map((x) => (
					<line key={x} y1={260} y2={680} x1={x} x2={x} stroke="#252d3b" strokeWidth={18} />
				))}
				<rect x={260} y={400} width={170} height={160} fill="none" stroke={antes ? VERMELHO : '#3a2226'} strokeWidth={8} strokeDasharray="16 10" strokeDashoffset={-t * 60} />
				{!antes && <polyline points={ROTA.map((p) => p.join(',')).join(' ')} fill="none" stroke={LARANJA} strokeWidth={12} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={rotaLen} strokeDashoffset={rotaLen * (1 - clamp01(pr * 1.4))} />}
				<g transform="translate(800,330)">
					<line x1={0} y1={0} x2={0} y2={-70} stroke="#fff" strokeWidth={5} />
					<path d="M 0 -70 L 46 -56 L 0 -42 Z" fill={pr >= 1 ? LARANJA : '#fff'} />
				</g>
				<g transform={`translate(${pos.x},${pos.y})`}>
					<circle r={24} fill={antes ? VERMELHO : LARANJA} stroke="#fff" strokeWidth={5} />
					<circle r={44} fill="none" stroke={antes ? VERMELHO : LARANJA} strokeWidth={3} opacity={0.5 + 0.5 * Math.sin(t * 6)} />
				</g>
				{calc && (
					<g>
						<rect x={300} y={270} width={480} height={80} rx={40} fill="#0b0e14" stroke={LARANJA} strokeWidth={4} />
						<circle cx={350} cy={310} r={20} fill="none" stroke={LARANJA} strokeWidth={6} strokeDasharray="70 60" transform={`rotate(${t * 600} 350 310)`} />
					</g>
				)}
			</Svg>
			{calc && <Caixinha x={570} y={310} w={380} h={70} texto={fx.recalcTexto} tam={cabe(fx.recalcTexto, 370, 34)} />}
			{antes && fx.volta && <Texto t={t} t0={fx.ini + 0.4} x={345} y={690} texto={fx.volta} tam={cabe(fx.volta, 480, 36)} caixa borda={VERMELHO} />}
			{fx.destino && <Texto t={t} t0={fx.ini + 0.4} x={800} y={215 + 35} texto={fx.destino} tam={cabe(fx.destino, 300, 30)} caixa />}
		</Moldura>
	);
};

// ================================================================ BUSCA NA INTERNET -> FILTRO
const tBusca = (e: Bruto) => ({ini: iniE(e), pergunta: str(e.pergunta), res: tOpc(e.resultados_idx), filtro: opc(e.filtro), fim: fimE(e)});
export const sonsBusca = (e: Bruto): Som[] => {
	const fx = tBusca(e);
	const s: Som[] = [];
	for (let k = 0; k < 8; k++) s.push({t: fx.ini + 0.1 + k * 0.12, nome: 'clique', vol: 0.16});
	if (fx.res < Infinity) s.push({t: fx.res, nome: 'whoosh', vol: 0.25});
	if (fx.filtro && fx.filtro.t < Infinity) s.push({t: fx.filtro.t, nome: 'energia', vol: 0.25}, {t: fx.filtro.t + 0.6, nome: 'sucesso', vol: 0.25});
	return fimSom(s, fx.fim);
};
export const Busca: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tBusca(e);
	const letras = Math.floor(Math.max(0, t - fx.ini - 0.1) * 22);
	const txt = fx.pergunta.slice(0, letras);
	const cursor = Math.floor(t * 2.5) % 2 === 0 ? '|' : '';
	const pf = fx.filtro ? pop(t, fx.filtro.t) : 0;
	const cards: React.ReactNode[] = [];
	if (fx.res < Infinity && t >= fx.res)
		for (let k = 0; k < 14; k++) {
			const t0 = fx.res + k * 0.08;
			const p = lin(t, t0, t0 + 0.7);
			if (p <= 0) continue;
			const x0 = 200 + random(`bx${k}`) * 680;
			const x = x0 + (540 - x0) * suave(p) + (random(`bj${k}`) - 0.5) * 60 * suave(p);
			const y = 360 + 150 * suave(p) + (random(`by${k}`) * 30);
			cards.push(
				<g key={k} transform={`translate(${x},${y}) rotate(${(random(`br${k}`) - 0.5) * 50})`} opacity={1 - (pf > 0 ? 0.6 : 0)}>
					<rect x={-55} y={-30} width={110} height={60} rx={8} fill="#e8edf3" />
					<rect x={-42} y={-18} width={70} height={8} rx={4} fill="#5b6b86" />
					<rect x={-42} y={-2} width={84} height={6} rx={3} fill="#9aa3b2" />
					<rect x={-42} y={10} width={60} height={6} rx={3} fill="#9aa3b2" />
				</g>,
			);
		}
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<rect x={150} y={250} width={780} height={76} rx={38} fill="#f4f6fa" />
				<circle cx={200} cy={286} r={16} fill="none" stroke="#5b6b86" strokeWidth={5} />
				<line x1={212} y1={298} x2={226} y2={312} stroke="#5b6b86" strokeWidth={6} strokeLinecap="round" />
				<path d="M 380 470 L 700 470 L 590 590 L 590 640 L 490 640 L 490 590 Z" fill="rgba(255,255,255,0.08)" stroke={pf > 0 ? LARANJA : BRANCO} strokeWidth={5} />
				{cards}
				{fx.filtro && pf > 0 && (
					<g transform={`translate(540,${640 + 30 * clamp01(pf)}) scale(${clamp01(pf)})`}>
						<rect x={-70} y={-30} width={140} height={60} rx={10} fill="#e8edf3" stroke={LARANJA} strokeWidth={5} />
						<circle cx={50} cy={-28} r={20} fill={LARANJA} />
						<path d="M 41 -28 l 7 7 l 12 -14" stroke="#fff" strokeWidth={4} fill="none" />
					</g>
				)}
			</Svg>
			<div style={{position: 'absolute', left: 240, top: 250, width: 680, height: 76, display: 'flex', alignItems: 'center', fontFamily: ARCHIVO, fontSize: cabe(fx.pergunta, 660, 34), color: '#1a1f29', whiteSpace: 'nowrap', overflow: 'hidden'}}>
				{txt}
				{cursor}
			</div>
			{fx.filtro && fx.filtro.t < Infinity && <Texto t={t} t0={fx.filtro.t + 0.3} x={820} y={620} texto={fx.filtro.texto} tam={cabe(fx.filtro.texto, 300, 36)} caixa />}
		</Moldura>
	);
};

// ================================================================ TALENTOS (dois multiplicam, um enterra)
const tTal = (e: Bruto) => {
	const i0 = iniE(e);
	return {ini: i0, sacos: itens(e.sacos, i0, 3), mult: opc(e.multiplica), enterra: opc(e.enterra), fim: fimE(e)};
};
export const sonsTalentos = (e: Bruto): Som[] => {
	const fx = tTal(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	fx.sacos.forEach((x) => x.t < Infinity && s.push({t: x.t, nome: 'cartao1', vol: 0.25}));
	if (fx.mult && fx.mult.t < Infinity) s.push({t: fx.mult.t, nome: 'brilho', vol: 0.3}, {t: fx.mult.t + 0.3, nome: 'cartao3', vol: 0.25});
	if (fx.enterra && fx.enterra.t < Infinity) s.push({t: fx.enterra.t, nome: 'mecanico', vol: 0.25}, {t: fx.enterra.t + 0.8, nome: 'baque', vol: 0.28});
	return fimSom(s, fx.fim);
};
const Saco: React.FC<{x: number; y: number; s: number; op?: number}> = ({x, y, s, op = 1}) => (
	<g transform={`translate(${x},${y}) scale(${s})`} opacity={op}>
		<path d="M -18 -48 L 18 -48 L 10 -34 Q 55 -10 48 30 Q 40 56 0 56 Q -40 56 -48 30 Q -55 -10 -10 -34 Z" fill="#d9b25a" stroke="#fff" strokeWidth={3} />
		<path d="M -14 -36 L 14 -36" stroke="#8a6d2a" strokeWidth={6} />
		<text y={30} textAnchor="middle" fontFamily={ARCHIVO} fontSize={40} fill="#6b5220">$</text>
	</g>
);
export const Talentos: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tTal(e);
	const XS = [270, 540, 810];
	const CH = 640;
	const pm = fx.mult ? pop(t, fx.mult.t) : 0;
	const pe = fx.enterra && fx.enterra.t < Infinity ? lin(t, fx.enterra.t, fx.enterra.t + 1.4) : 0;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<rect x={140} y={CH} width={800} height={60} fill="#3a2f2a" />
				<rect x={140} y={CH} width={800} height={8} fill="#5c4a3d" />
				{pe > 0 && <ellipse cx={810} cy={CH + 6} rx={70 * clamp01(pe * 3)} ry={18} fill="#140f0d" />}
				{pe > 0.6 && <path d={`M 870 ${CH} q 30 -${40 * clamp01((pe - 0.6) * 3)} 60 0 Z`} fill="#5c4a3d" />}
				{fx.sacos.map((sc, k) => {
					const p = pop(t, sc.t);
					if (p <= 0) return null;
					const tam = [1.15, 0.95, 0.75][k];
					const enterrando = k === 2 && pe > 0;
					const ySaco = enterrando ? 470 + 200 * suave(clamp01((pe - 0.3) / 0.6)) : 470;
					const op = enterrando ? 1 - clamp01((pe - 0.75) * 4) : 1;
					return (
						<g key={k}>
							<Boneco x={XS[k]} y={CH} s={1.25} passo={k === 2 && pe > 0 ? t * 12 : 0} />
							<Saco x={XS[k] - (pm > 0 && k < 2 ? 34 * clamp01(pm) : 0)} y={ySaco} s={tam * clamp01(p)} op={op} />
							{pm > 0 && k < 2 && (
								<g>
									<Saco x={XS[k] + 40} y={470} s={tam * clamp01(pm)} />
									{[0, 1, 2].map((j) => {
										const s = Math.max(0, Math.sin(t * 6 + j * 2 + k));
										return <path key={j} d="M 0 -14 L 4 -4 L 14 0 L 4 4 L 0 14 L -4 4 L -14 0 L -4 -4 Z" fill="#fff" transform={`translate(${XS[k] - 50 + j * 50},${400 + (j % 2) * 30}) scale(${s})`} />;
									})}
								</g>
							)}
						</g>
					);
				})}
			</Svg>
			{fx.sacos.map((sc, k) => (
				<Texto key={k} t={t} t0={sc.t + 0.1} x={XS[k]} y={350} texto={sc.texto} tam={cabe(sc.texto, 220, 46)} caixa borda={k === 2 && pe > 0 ? VERMELHO : LARANJA} />
			))}
			{fx.mult && fx.mult.t < Infinity && <Texto t={t} t0={fx.mult.t + 0.2} x={405} y={300 - 30} texto={fx.mult.texto} tam={cabe(fx.mult.texto, 480, 34)} caixa />}
			{fx.enterra && fx.enterra.t < Infinity && <Texto t={t} t0={fx.enterra.t + 0.6} x={790} y={690} texto={fx.enterra.texto} tam={cabe(fx.enterra.texto, 380, 34)} caixa cor={VERMELHO} borda={VERMELHO} />}
		</Moldura>
	);
};

// ================================================================ CASA (quem entra e senta na sua mesa)
const tCasa = (e: Bruto) => {
	const i0 = iniE(e);
	return {ini: i0, entram: itens(e.entram, i0, 4), fim: fimE(e)};
};
export const sonsCasa = (e: Bruto): Som[] => {
	const fx = tCasa(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	fx.entram.forEach((x) => x.t < Infinity && s.push({t: x.t, nome: 'deslize', vol: 0.22}, {t: x.t + 0.9, nome: str(x.x.cor) === 'ruim' ? 'baque' : 'clique', vol: 0.28}));
	return fimSom(s, fx.fim);
};
export const Casa: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tCasa(e);
	const LUG = [470, 560, 650, 740];
	const ruimT = fx.entram.find((x) => str(x.x.cor) === 'ruim')?.t ?? Infinity;
	const tremor = t > ruimT + 0.9 && t < ruimT + 1.6 ? Math.sin(t * 50) * 5 : 0;
	const vermelho = t > ruimT + 0.9;
	const atual = [...fx.entram].reverse().find((x) => t >= x.t);
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				<g transform={`translate(${tremor},0)`}>
					<path d="M 260 380 L 560 245 L 860 380 Z" fill={vermelho ? '#5b2a28' : '#2a323e'} stroke="#fff" strokeWidth={5} />
					<rect x={300} y={380} width={520} height={280} fill={vermelho ? 'rgba(255,59,48,0.12)' : 'rgba(255,255,255,0.06)'} stroke="#fff" strokeWidth={5} />
					<rect x={296} y={520} width={10} height={140} fill="#10131a" />
					<rect x={440} y={600} width={330} height={14} rx={6} fill="#9aa3b2" />
					<rect x={460} y={614} width={10} height={46} fill="#9aa3b2" />
					<rect x={740} y={614} width={10} height={46} fill="#9aa3b2" />
					{[490, 580, 670].map((x) => (
						<ellipse key={x} cx={x} cy={596} rx={28} ry={7} fill="#e8edf3" />
					))}
					<rect x={360} y={420} width={70} height={60} fill="#ffd86b" opacity={0.7} />
					<rect x={700} y={420} width={70} height={60} fill="#ffd86b" opacity={0.7} />
				</g>
				{fx.entram.map((x, k) => {
					if (t < x.t) return null;
					const ruim = str(x.x.cor) === 'ruim';
					const p = suave(lin(t, x.t, x.t + 0.9));
					const xx = 150 + (LUG[k] - 150) * p;
					const andando = p < 1;
					return (
						<g key={k}>
							<Boneco x={xx} y={660} s={1.05} cor={ruim ? VERMELHO : k === 0 ? LARANJA : BRANCO} passo={andando ? t * 14 : 0} />
							{ruim && p >= 1 && <path d={`M ${xx - 30} 520 l -30 0 m 10 -10 l -10 10 l 10 10`} stroke={VERMELHO} strokeWidth={6} fill="none" />}
						</g>
					);
				})}
			</Svg>
			{atual && <Texto t={t} t0={atual.t} x={540} y={690} texto={atual.texto} tam={cabe(atual.texto, 860, 40)} caixa borda={str(atual.x.cor) === 'ruim' ? VERMELHO : LARANJA} />}
		</Moldura>
	);
};

// ================================================================ ENTREGA (abrir mão da empresa -> algo novo)
const tEnt = (e: Bruto) => ({ini: iniE(e), coisa: str(e.coisa), entrega: tOpc(e.entrega_idx), novo: opc(e.novo), fim: fimE(e)});
export const sonsEntrega = (e: Bruto): Som[] => {
	const fx = tEnt(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	if (fx.entrega < Infinity) s.push({t: fx.entrega, nome: 'riser', vol: 0.25});
	if (fx.novo && fx.novo.t < Infinity) s.push({t: fx.novo.t, nome: 'brilho', vol: 0.3});
	return fimSom(s, fx.fim);
};
export const Entrega: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tEnt(e);
	const pe = fx.entrega < Infinity ? suave(lin(t, fx.entrega, fx.entrega + 1.6)) : 0;
	const pn = fx.novo ? pop(t, fx.novo.t) : 0;
	const yC = 470 - 260 * pe;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<Svg>
				{pe > 0 && (
					<g opacity={clamp01(pe * 3)}>
						<path d="M 440 200 L 640 200 L 760 640 L 320 640 Z" fill="url(#feixe)" />
						<defs>
							<linearGradient id="feixe" x1="0" y1="0" x2="0" y2="1">
								<stop offset="0" stopColor="rgba(255,240,190,0.55)" />
								<stop offset="1" stopColor="rgba(255,240,190,0)" />
							</linearGradient>
						</defs>
					</g>
				)}
				<g opacity={1 - clamp01((pe - 0.6) * 2.5)} transform={`translate(540,${yC}) scale(${1 - 0.5 * pe})`}>
					<IconeCoisa nome="predio" x={0} y={0} s={1.1} />
				</g>
				<path d="M 330 600 Q 360 670 470 660 L 530 610 Q 470 590 430 600 Q 380 560 330 600 Z" fill={BRANCO} stroke="#fff" strokeWidth={3} transform={`rotate(${-12 * pe} 470 640)`} />
				<path d="M 750 600 Q 720 670 610 660 L 550 610 Q 610 590 650 600 Q 700 560 750 600 Z" fill={BRANCO} stroke="#fff" strokeWidth={3} transform={`rotate(${12 * pe} 610 640)`} />
				{pn > 0 && (
					<g transform={`translate(540,600) scale(${clamp01(pn)})`}>
						<circle r={80} fill="rgba(255,220,110,0.25)" />
						<path d="M 0 0 L 0 -80" stroke={LARANJA} strokeWidth={8} />
						<path d="M 0 -50 Q -40 -80 -55 -50 Q -30 -35 0 -50 Z" fill={LARANJA} />
						<path d="M 0 -70 Q 40 -105 58 -72 Q 30 -55 0 -70 Z" fill={LARANJA} />
					</g>
				)}
			</Svg>
			{pe < 0.5 && fx.coisa && <Texto t={t} t0={fx.ini + 0.2} x={540} y={330} texto={fx.coisa} tam={cabe(fx.coisa, 500, 38)} caixa />}
			{fx.novo && fx.novo.t < Infinity && <Texto t={t} t0={fx.novo.t + 0.2} x={540} y={690} texto={fx.novo.texto} tam={cabe(fx.novo.texto, 860, 42)} caixa />}
		</Moldura>
	);
};
