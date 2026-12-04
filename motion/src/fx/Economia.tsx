import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ARCHIVO, MONO} from '../fontes';
import {cabe, Bruto, clamp01, FPS, lin, mola, Som, suave, ta, tfim} from '../tempo';
import {Cena, Pilula} from './Comum';

// EFEITOS NOVOS de 01/12/2026.
// Cada um MOSTRA a coisa acontecendo. Destaque em LARANJA (#ff8a3d): nos cortes de finanças vira verde sozinho.
// Todo texto vem do efeitos.json (nunca escrever o que a pessoa não disse); os textos padrão são só reserva.
//
//   reduflacao -> rolo de papel higiênico que ENCOLHE no "depois" (30 → 20 METROS) com a etiqueta de preço parada;
//                 opcional: bucha de pia cortada ao meio no "bucha_idx".
//                 {"tipo":"reduflacao","idx","rotulo","antes":{"texto"},"depois":{"idx","texto"},"preco":{"texto"},
//                  "mesmo_texto","bucha_idx","bucha_texto","fim_idx"}
//   parcelas   -> celular + carnê virando 1/48 … 48/48 (chega no "conta_fim"); no "tres_idx" viram 3 celulares;
//                 no "banco_idx" 2 deles vão para o BANCO.
//                 {"tipo":"parcelas","idx","rotulo","total":48,"conta_fim","tres_idx","tres_texto","banco_idx","banco_texto","fim_idx"}
//   entregador -> moto de entrega rodando + painel: "faturou" conta até o valor; cada custo dito tira um pedaço;
//                 "sobra" mostra o que fica; "clt" põe o cartão da CLT ao lado.
//                 {"tipo":"entregador","idx","rotulo","faturou":{"idx","valor"},"custos":[{"idx","rotulo"}],
//                  "sobra":{"idx","valor","texto"},"clt":{"idx","texto"},"fim_idx"}
//   vaga       -> vitrine com cartaz de vaga balançando (título + linhas); contador de dias aberta; pessoas passam
//                 e não entram (uma por palavra de "passa").
//                 {"tipo":"vaga","idx","rotulo","titulo","linhas":[{"idx","texto"}],"dias":{"idx","ate"},"passa":[idx],
//                  "texto":{"idx","texto"},"fim_idx"}
//   piramide   -> pirâmide ALTA / MÉDIA / BAIXA com um nível aceso; etiquetas ao lado; "imposto_idx" = moedas caindo
//                 do nível aceso; "desce" = bonequinho cai um nível; "sobe" = escada longa que ele não termina.
//                 {"tipo":"piramide","idx","rotulo","destaque":"media","niveis":["ALTA","MÉDIA","BAIXA"],
//                  "marcas":[{"idx","texto"}],"imposto_idx","imposto_texto","desce":{"idx","texto"},"sobe":{"idx","texto"},"fim_idx"}
//   mandato    -> 4 blocos (ANO 1 … ANO 4); cada rótulo entra na palavra dele; "cor": bom (aceso) | ruim (vermelho) |
//                 neutro; "metro" = estações de metrô pipocando em cima de um ano; "zera_idx" = tudo zera.
//                 {"tipo":"mandato","idx","rotulo","anos":[{"idx","rotulo","cor"}],"metro":{"idx","ano":3,"texto"},
//                  "zera_idx","zera_texto","fim_idx"}
//   heranca    -> pais com a casa e o dinheiro + 3 filhos; no "tudo_idx" casa e dinheiro vão para o mais velho;
//                 no "nada_idx" os outros ficam com NADA; no "cuidar_idx" os pais idosos vão para o mais velho.
//                 {"tipo":"heranca","idx","rotulo","filhos":["MAIS VELHO","MAIS NOVO","MAIS NOVO"],"tudo_idx","tudo_texto",
//                  "nada_idx","nada_texto","cuidar_idx","cuidar_texto","fim_idx"}
//   trem       -> estrada com caminhões lentos e trilho onde o trem-bala passa voando (a partir do "trem"); contador
//                 de km e etiqueta do custo caindo.
//                 {"tipo":"trem","idx","rotulo","caminhao_rotulo","trem":{"idx","rotulo"},"km":{"idx","valor","sufixo"},
//                  "custo":{"idx","texto"},"fim_idx"}
//   blusinha   -> caixa de encomenda com blusinha saindo e a etiqueta vermelha da TAXA pendurada; no "cai_idx" o
//                 fio arrebenta e a etiqueta cai.
//                 {"tipo":"blusinha","idx","rotulo","taxa_texto","cai_idx","cai_texto","fim_idx"}
// Área dos efeitos: x 40-1040, conteúdo entre y~180 e ~720 (igual aos outros).
export const LARANJA = '#ff8a3d';
export const AMARELO = '#ffd23d';
export const VERMELHO = '#ff3b30';
const AZUL = '#4fc3ff';
export const BRANCO = 'rgba(255,255,255,0.9)';
export const CINZA = 'rgba(255,255,255,0.35)';

const fundoEscuro = (y = 455, rx = 580, ry = 340) =>
	`radial-gradient(ellipse ${rx}px ${ry}px at 50% ${y}px, rgba(6,6,10,0.74) 0%, rgba(6,6,10,0.4) 65%, rgba(6,6,10,0) 100%)`;
export const tOpc = (i: unknown) => (typeof i === 'number' && isFinite(i) ? ta(i) : Infinity);
export const num = (v: unknown, padrao: number) => (typeof v === 'number' && isFinite(v) ? v : padrao);
export const str = (v: unknown, padrao = '') => (v === undefined || v === null ? padrao : String(v));
const brl = (v: number) => 'R$ ' + Math.round(v).toLocaleString('pt-BR');
export const sombra = '0 3px 10px rgba(0,0,0,0.9)';

const Rotulo: React.FC<{e: Bruto; t0: number}> = ({e, t0}) =>
	e.rotulo ? (
		<div style={{position: 'absolute', left: 0, width: 1080, top: 186, display: 'flex', justifyContent: 'center'}}>
			<Pilula texto={String(e.rotulo)} t0={t0 + 0.1} tam={30} />
		</div>
	) : null;

// texto centralizado que entra com mola
export const Texto: React.FC<{t: number; t0: number; x: number; y: number; texto: string; tam?: number; cor?: string; caixa?: boolean; borda?: string}> = ({
	t,
	t0,
	x,
	y,
	texto,
	tam = 40,
	cor = '#fff',
	caixa = false,
	borda = LARANJA,
}) => {
	if (t < t0 || !texto) return null;
	const p = mola(t, t0, {damping: 12, stiffness: 190, mass: 0.6});
	return (
		<div style={{position: 'absolute', left: x - 500, width: 1000, top: y - tam, display: 'flex', justifyContent: 'center', opacity: clamp01(p * 2), transform: `scale(${0.6 + 0.4 * p})`}}>
			<div
				style={{
					fontFamily: ARCHIVO,
					fontSize: tam,
					color: cor,
					whiteSpace: 'nowrap',
					textShadow: caixa ? undefined : sombra,
					...(caixa ? {padding: '10px 26px', borderRadius: 16, background: 'rgba(12,8,22,0.88)', border: `3px solid ${borda}`, boxShadow: `0 0 22px ${borda}`} : {}),
				}}
			>
				{texto}
			</div>
		</div>
	);
};

// bonequinho (cabeça + corpo) com o pé em (x, y)
export const Boneco: React.FC<{x: number; y: number; s?: number; cor?: string; passo?: number; bengala?: boolean}> = ({x, y, s = 1, cor = BRANCO, passo = 0, bengala = false}) => {
	const pe = Math.sin(passo) * 9;
	return (
		<g transform={`translate(${x},${y}) scale(${s})`}>
			<circle cx={0} cy={-78} r={15} fill={cor} />
			<path d="M -16 -58 Q 0 -66 16 -58 L 13 -24 L -13 -24 Z" fill={cor} />
			<line x1={-7} y1={-25} x2={-7 - pe} y2={0} stroke={cor} strokeWidth={8} strokeLinecap="round" />
			<line x1={7} y1={-25} x2={7 + pe} y2={0} stroke={cor} strokeWidth={8} strokeLinecap="round" />
			{bengala && <path d="M 24 -42 L 26 0 M 24 -42 Q 24 -50 16 -50" stroke={AMARELO} strokeWidth={5} fill="none" strokeLinecap="round" />}
		</g>
	);
};

export const Moeda: React.FC<{x: number; y: number; r?: number; op?: number}> = ({x, y, r = 20, op = 1}) => (
	<g opacity={op}>
		<circle cx={x} cy={y} r={r} fill={AMARELO} stroke="#b8860b" strokeWidth={3} />
		<text x={x} y={y + r * 0.38} textAnchor="middle" fontFamily={ARCHIVO} fontSize={r * 1.05} fill="#7a5a00">$</text>
	</g>
);

const Celular: React.FC<{x: number; y: number; s?: number; op?: number}> = ({x, y, s = 1, op = 1}) => (
	<g transform={`translate(${x},${y}) scale(${s})`} opacity={op}>
		<rect x={-80} y={-160} width={160} height={320} rx={26} fill="#15161d" stroke={BRANCO} strokeWidth={4} />
		<rect x={-68} y={-140} width={136} height={268} rx={14} fill="url(#telaCel)" />
		<rect x={-24} y={-152} width={48} height={8} rx={4} fill="#333" />
		<circle cx={0} cy={144} r={8} fill="#333" />
	</g>
);

const Defs: React.FC = () => (
	<defs>
		<linearGradient id="telaCel" x1="0" y1="0" x2="1" y2="1">
			<stop offset="0" stopColor="#3a6cff" />
			<stop offset="1" stopColor={LARANJA} />
		</linearGradient>
		<linearGradient id="vidroVit" x1="0" y1="0" x2="1" y2="1">
			<stop offset="0" stopColor="rgba(80,110,150,0.55)" />
			<stop offset="1" stopColor="rgba(20,26,40,0.75)" />
		</linearGradient>
	</defs>
);

export const Moldura: React.FC<{e: Bruto; ini: number; fim: number; y?: number; children: React.ReactNode}> = ({e, ini, fim, y = 460, children}) => {
	const t = useCurrentFrame() / FPS;
	const sp = mola(t, ini, {damping: 14, stiffness: 150, mass: 0.7});
	return (
		<Cena ini={ini} fim={fim}>
			<AbsoluteFill style={{background: fundoEscuro(y), opacity: clamp01(sp * 2)}} />
			<Rotulo e={e} t0={ini} />
			<AbsoluteFill style={{opacity: clamp01(sp * 3), transform: `scale(${0.86 + 0.14 * sp})`, transformOrigin: '540px 470px'}}>{children}</AbsoluteFill>
		</Cena>
	);
};

// ================================================================ REDUFLAÇÃO (papel higiênico encolhendo)
const tempoRedu = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	return {
		ini,
		antes: str(e.antes?.texto, ''),
		depois: tOpc(e.depois?.idx),
		depoisTexto: str(e.depois?.texto, ''),
		preco: str(e.preco?.texto, ''),
		mesmo: str(e.mesmo_texto, 'MESMO PREÇO'),
		bucha: tOpc(e.bucha_idx),
		buchaTexto: str(e.bucha_texto, 'PELA METADE'),
		fim: tfim(e.fim_idx),
	};
};

export const sonsReduflacao = (e: Bruto): Som[] => {
	const fx = tempoRedu(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	if (fx.depois < Infinity) s.push({t: fx.depois, nome: 'estica', vol: 0.3}, {t: fx.depois + 0.7, nome: 'ding', vol: 0.22});
	if (fx.bucha < Infinity) s.push({t: fx.bucha + 0.2, nome: 'risco', vol: 0.3});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

export const Reduflacao: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoRedu(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const temBucha = fx.bucha < Infinity;
	const pD = suave(lin(t, fx.depois, fx.depois + 0.8));
	const R = 150 - 52 * pD;
	const CX = temBucha ? 250 : 330;
	const CY = 420;
	const balanco = Math.sin(t * 2.2) * 4;
	const pB = suave(lin(t, fx.bucha + 0.15, fx.bucha + 0.85));
	const pBe = mola(t, fx.bucha, {damping: 12, stiffness: 170, mass: 0.6});
	const TX = temBucha ? 520 : 720; // etiqueta de preço
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				{/* folha pendurada */}
				<rect x={CX + R - 62} y={CY} width={62} height={R + 60} fill="#f1ede4" stroke="#cfc8b8" strokeWidth={2} />
				{[1].map((k) => (
					<line key={k} x1={CX + R - 62} y1={CY + R + k * 28} x2={CX + R} y2={CY + R + k * 28} stroke="#b9b2a2" strokeWidth={2} strokeDasharray="5 5" />
				))}
				{/* rolo */}
				<circle cx={CX} cy={CY} r={R} fill="#f6f3ec" stroke="#d3ccbc" strokeWidth={4} style={{filter: 'drop-shadow(0 12px 22px rgba(0,0,0,0.5))'}} />
				{[0.82, 0.66, 0.5].map((f) => (
					<circle key={f} cx={CX} cy={CY} r={R * f} fill="none" stroke="#e2dccf" strokeWidth={2} />
				))}
				<circle cx={CX} cy={CY} r={40} fill="#b98b5a" />
				<circle cx={CX} cy={CY} r={27} fill="#3a2a1a" />
				{/* etiqueta de preço */}
				{(
					<g transform={`translate(${TX},300) rotate(${-8 + balanco})`}>
						<path d="M 0 0 L 40 -36 L 240 -36 L 240 36 L 40 36 Z" fill={AMARELO} stroke="#fff" strokeWidth={3} />
						<circle cx={36} cy={0} r={8} fill="#222" />
						<text x={140} y={14} textAnchor="middle" fontFamily={MONO} fontWeight={800} fontSize={40} fill="#1a1a1a">{fx.preco || 'R$'}</text>
					</g>
				)}
				{/* bucha de pia */}
				{temBucha && pBe > 0 && (
					<g opacity={clamp01(pBe * 2)} transform={`translate(830,540) scale(${0.6 + 0.4 * pBe})`}>
						<g transform={`translate(${-25 * pB},0)`}>
							<rect x={-130} y={-60} width={130} height={110} rx={12} fill={AMARELO} />
							<rect x={-130} y={-82} width={130} height={30} rx={8} fill="#2e9e4f" />
						</g>
						<g transform={`translate(${90 * pB},${120 * pB}) rotate(${35 * pB})`} opacity={1 - 0.75 * pB}>
							<rect x={0} y={-60} width={130} height={110} rx={12} fill={AMARELO} />
							<rect x={0} y={-82} width={130} height={30} rx={8} fill="#2e9e4f" />
						</g>
						{pB > 0 && pB < 1 && <line x1={0} y1={-110} x2={0} y2={80} stroke="#fff" strokeWidth={5} strokeDasharray="10 8" opacity={1 - pB} />}
					</g>
				)}
			</svg>
			{/* medida do rolo: antes (riscado no "depois") e depois em vermelho */}
			{fx.antes && (
				<div style={{position: 'absolute', left: CX - 250, width: 500, top: 600, display: 'flex', justifyContent: 'center'}}>
					<div style={{position: 'relative', fontFamily: ARCHIVO, fontSize: 44, color: '#fff', opacity: 1 - 0.5 * pD, textShadow: sombra}}>
						{fx.antes}
						<div style={{position: 'absolute', left: -6, top: '52%', height: 6, width: `${(100 + 6) * pD}%`, background: VERMELHO, borderRadius: 3}} />
					</div>
				</div>
			)}
			<Texto t={t} t0={fx.depois} x={CX} y={712} texto={fx.depoisTexto} tam={52} cor={VERMELHO} />
			{<Texto t={t} t0={fx.depois + 0.5} x={TX + 125} y={420} texto={fx.mesmo} tam={34} caixa />}
			{temBucha && <Texto t={t} t0={fx.bucha + 0.6} x={800} y={712} texto={fx.buchaTexto} tam={36} cor={VERMELHO} />}
		</Moldura>
	);
};

// ================================================================ PARCELAS (carnê de 48 vezes e os 3 celulares)
const tempoParc = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	const conta = tOpc(e.conta_fim);
	return {
		ini,
		total: Math.max(2, Math.round(num(e.total, 48))),
		conta: conta < Infinity ? Math.max(conta, ini + 0.8) : ini + 2.6,
		tres: tOpc(e.tres_idx),
		tresTexto: str(e.tres_texto, ''),
		banco: tOpc(e.banco_idx),
		bancoTexto: str(e.banco_texto, ''),
		fim: tfim(e.fim_idx),
	};
};

export const sonsParcelas = (e: Bruto): Som[] => {
	const fx = tempoParc(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	for (let k = 0; k < 6; k++) s.push({t: fx.ini + 0.3 + ((fx.conta - fx.ini - 0.3) * k) / 6, nome: k % 2 ? 'tick_b' : 'tick_a', vol: 0.25});
	s.push({t: fx.conta, nome: 'ding', vol: 0.28});
	if (fx.tres < Infinity) s.push({t: fx.tres, nome: 'junta', vol: 0.32});
	if (fx.banco < Infinity) s.push({t: fx.banco, nome: 'swish', vol: 0.3}, {t: fx.banco + 0.6, nome: 'cartao1', vol: 0.3});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

export const Parcelas: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoParc(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const n = 1 + Math.floor((fx.total - 1) * suave(lin(t, fx.ini + 0.3, fx.conta)));
	const pT = mola(t, fx.tres, {damping: 13, stiffness: 170, mass: 0.6});
	const pTo = suave(lin(t, fx.tres, fx.tres + 0.5));
	const pB = suave(lin(t, fx.banco, fx.banco + 0.8));
	const pBe = mola(t, fx.banco - 0.15, {damping: 13, stiffness: 170, mass: 0.6});
	const temTres = fx.tres < Infinity && t >= fx.tres;
	// posições: 1 celular grande à esquerda; com os 3, eles ficam em fila
	const xs = [240 - 70 * pTo, 360, 560];
	const escala = 1 - 0.28 * pTo;
	const BX = 860;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				<Defs />
				<Celular x={xs[0]} y={450} s={escala} />
				{temTres &&
					[1, 2].map((k) => {
						const x = xs[k] + (BX - xs[k]) * pB;
						return <Celular key={k} x={x} y={450 - 40 * Math.sin(Math.PI * pB)} s={0.72 * clamp01(pT) * (1 - 0.6 * pB)} op={1 - 0.9 * suave(lin(t, fx.banco + 0.55, fx.banco + 0.85))} />;
					})}
				{/* carnê */}
				{pTo < 1 && (
					<g opacity={1 - pTo} transform="translate(450,290)">
						<rect x={16} y={16} width={430} height={280} rx={16} fill="#d9d2c0" />
						<rect x={8} y={8} width={430} height={280} rx={16} fill="#ebe5d6" />
						<rect x={0} y={0} width={430} height={280} rx={16} fill="#fbf8f0" stroke={BRANCO} strokeWidth={3} />
						<rect x={0} y={0} width={430} height={62} rx={16} fill={LARANJA} />
						<text x={215} y={43} textAnchor="middle" fontFamily={ARCHIVO} fontSize={32} fill="#fff">PARCELA</text>
						<text x={215} y={190} textAnchor="middle" fontFamily={MONO} fontWeight={800} fontSize={110} fill="#1a1a1a">
							{n}/{fx.total}
						</text>
						<line x1={30} y1={240} x2={400} y2={240} stroke="#bbb" strokeWidth={3} strokeDasharray="8 8" />
					</g>
				)}
				{/* banco */}
				{fx.banco < Infinity && pBe > 0 && (
					<g transform={`translate(${BX},470) scale(${0.6 + 0.4 * pBe})`} opacity={clamp01(pBe * 2)}>
						<path d="M -130 -60 L 0 -140 L 130 -60 Z" fill={AMARELO} stroke="#fff" strokeWidth={4} />
						{[-95, -40, 15, 70].map((x) => (
							<rect key={x} x={x} y={-52} width={26} height={140} rx={4} fill="#f0f0f0" />
						))}
						<rect x={-140} y={88} width={280} height={26} rx={6} fill="#f0f0f0" />
						<text x={0} y={-74} textAnchor="middle" fontFamily={ARCHIVO} fontSize={30} fill="#5a4300">$</text>
					</g>
				)}
			</svg>
			{temTres && <Texto t={t} t0={fx.tres + 0.2} x={400} y={710} texto={fx.tresTexto} tam={48} caixa />}
			{fx.banco < Infinity && <Texto t={t} t0={fx.banco + 0.7} x={BX} y={680} texto={fx.bancoTexto} tam={40} cor={LARANJA} />}
		</Moldura>
	);
};

// ================================================================ ENTREGADOR (a conta da moto)
const tempoEnt = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	const f = e.faturou ?? {};
	const so = e.sobra ?? null;
	const c = e.clt ?? null;
	return {
		ini,
		fat: {t: f.idx !== undefined ? ta(f.idx) : ini + 0.3, valor: num(f.valor, 0)},
		custos: ((e.custos ?? []) as Bruto[]).slice(0, 3).map((x, k) => ({t: x.idx !== undefined ? ta(x.idx) : ini + 1.5 + 0.6 * k, rotulo: str(x.rotulo)})),
		sobra: so ? {t: tOpc(so.idx), valor: num(so.valor, 0), texto: str(so.texto, 'SOBRA')} : null,
		clt: c ? {t: tOpc(c.idx), texto: str(c.texto, 'CLT')} : null,
		fim: tfim(e.fim_idx),
	};
};

export const sonsEntregador = (e: Bruto): Som[] => {
	const fx = tempoEnt(e);
	const s: Som[] = [{t: fx.ini, nome: 'carro_vento', vol: 0.25}, {t: fx.fat.t, nome: 'riser', vol: 0.2}, {t: fx.fat.t + 0.9, nome: 'ding', vol: 0.25}];
	fx.custos.forEach((c) => s.push({t: c.t, nome: 'baque', vol: 0.3}));
	if (fx.sobra && fx.sobra.t < Infinity) s.push({t: fx.sobra.t, nome: 'zero', vol: 0.28});
	if (fx.clt && fx.clt.t < Infinity) s.push({t: fx.clt.t, nome: 'cartao2', vol: 0.3});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

export const Entregador: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoEnt(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const fat = fx.fat.valor * suave(lin(t, fx.fat.t, fx.fat.t + 0.9));
	const alvo = fx.sobra ? fx.sobra.valor : fx.fat.valor; // sem 'sobra' dita, o número não muda (só aparecem os custos)
	const nC = Math.max(1, fx.custos.length);
	let valor = fat;
	fx.custos.forEach((c) => (valor -= ((fx.fat.valor - alvo) / nC) * suave(lin(t, c.t, c.t + 0.6))));
	const naSobra = fx.sobra && t >= fx.sobra.t;
	if (naSobra && fx.sobra) valor = valor + (fx.sobra.valor - valor) * suave(lin(t, fx.sobra.t, fx.sobra.t + 0.5));
	const caiu = fx.custos.filter((c) => t >= c.t).length > 0;
	const cor = naSobra || caiu ? VERMELHO : LARANJA;
	const roda = t * 14;
	const bob = Math.sin(t * 18) * 2.5;
	const pClt = fx.clt ? mola(t, fx.clt.t, {damping: 12, stiffness: 180, mass: 0.6}) : 0;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				{/* rua andando */}
				<line x1={40} y1={600} x2={480} y2={600} stroke={CINZA} strokeWidth={4} />
				{Array.from({length: 7}, (_, k) => {
					const x = 40 + (((k * 80 - t * 420) % 560) + 560) % 560;
					return x < 470 ? <line key={k} x1={x} y1={628} x2={x + 40} y2={628} stroke={CINZA} strokeWidth={5} strokeLinecap="round" /> : null;
				})}
				{/* moto de entrega */}
				<g transform={`translate(250,${520 + bob})`}>
					{[-110, 100].map((cx) => (
						<g key={cx} transform={`translate(${cx},50)`}>
							<circle r={42} fill="#111" stroke={BRANCO} strokeWidth={5} />
							{[0, 60, 120].map((a) => (
								<line key={a} x1={0} y1={0} x2={34 * Math.cos(roda + (a * Math.PI) / 180)} y2={34 * Math.sin(roda + (a * Math.PI) / 180)} stroke={CINZA} strokeWidth={4} />
							))}
						</g>
					))}
					<path d="M -110 50 L -40 0 L 60 0 L 100 50" fill="none" stroke={BRANCO} strokeWidth={9} strokeLinejoin="round" />
					<path d="M -60 -6 Q 10 -40 70 -6 Z" fill={VERMELHO} />
					<line x1={80} y1={-4} x2={110} y2={-70} stroke={BRANCO} strokeWidth={8} strokeLinecap="round" />
					<line x1={98} y1={-72} x2={130} y2={-76} stroke={BRANCO} strokeWidth={8} strokeLinecap="round" />
					<rect x={-150} y={-120} width={110} height={100} rx={10} fill={LARANJA} stroke="#fff" strokeWidth={3} />
					<line x1={-150} y1={-88} x2={-40} y2={-88} stroke="rgba(0,0,0,0.25)" strokeWidth={4} />
					<Boneco x={20} y={-4} s={0.95} />
				</g>
			</svg>
			{/* painel da conta */}
			<div style={{position: 'absolute', left: 560, top: 250, width: 460, padding: '22px 26px', borderRadius: 26, background: 'rgba(12,8,22,0.86)', border: `3px solid ${cor}`, boxShadow: `0 0 26px ${cor}`}}>
				<div style={{fontFamily: ARCHIVO, fontSize: 32, color: '#fff', opacity: 0.85}}>{naSobra && fx.sobra ? fx.sobra.texto : 'FATUROU'}</div>
				<div style={{fontFamily: MONO, fontWeight: 800, fontSize: 84, color: cor, lineHeight: 1.1}}>{brl(Math.max(0, valor))}</div>
				{fx.custos.map((c, k) => {
					const p = mola(t, c.t, {damping: 12, stiffness: 190, mass: 0.6});
					return p > 0 ? (
						<div key={k} style={{fontFamily: ARCHIVO, fontSize: 34, color: VERMELHO, opacity: clamp01(p * 2), transform: `translateX(${40 * (1 - p)}px)`, marginTop: 6}}>
							− {c.rotulo}
						</div>
					) : null;
				})}
			</div>
			{fx.clt && pClt > 0 && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 660, display: 'flex', justifyContent: 'center', opacity: clamp01(pClt * 2), transform: `scale(${0.7 + 0.3 * pClt})`}}>
					<div style={{fontFamily: ARCHIVO, fontSize: 44, color: '#fff', padding: '10px 28px', borderRadius: 16, background: 'rgba(12,8,22,0.9)', border: `3px solid ${LARANJA}`, boxShadow: `0 0 24px ${LARANJA}`}}>
						≈ {fx.clt.texto}
					</div>
				</div>
			)}
		</Moldura>
	);
};

// ================================================================ VAGA (cartaz na vitrine que ninguém pega)
const tempoVaga = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	const linhas = ((e.linhas ?? []) as unknown[]).slice(0, 3).map((x, k) =>
		typeof x === 'object' && x !== null ? {t: (x as Bruto).idx !== undefined ? ta((x as Bruto).idx) : ini + 0.4 + 0.35 * k, texto: str((x as Bruto).texto)} : {t: ini + 0.4 + 0.35 * k, texto: str(x)},
	);
	const d = e.dias ?? null;
	return {
		ini,
		titulo: str(e.titulo, 'PRECISA-SE'),
		linhas,
		dias: d ? {t: d.idx !== undefined ? ta(d.idx) : ini + 0.8, ate: Math.max(1, Math.round(num(d.ate, 30)))} : null,
		passa: ((e.passa ?? []) as number[]).slice(0, 5).map((i) => ta(i)),
		texto: e.texto ? {t: tOpc(e.texto.idx), texto: str(e.texto.texto)} : null,
		fim: tfim(e.fim_idx),
	};
};

export const sonsVaga = (e: Bruto): Som[] => {
	const fx = tempoVaga(e);
	const s: Som[] = [{t: fx.ini, nome: 'pagina', vol: 0.3}];
	fx.linhas.forEach((l) => s.push({t: l.t, nome: 'escrever', vol: 0.22}));
	fx.passa.forEach((p) => s.push({t: p, nome: 'deslize', vol: 0.2}));
	if (fx.texto && fx.texto.t < Infinity) s.push({t: fx.texto.t, nome: 'ding', vol: 0.25});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

export const Vaga: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoVaga(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const giro = Math.sin(t * 2.4) * 2.5;
	const dias = fx.dias ? Math.max(1, Math.round(fx.dias.ate * suave(lin(t, fx.dias.t, fx.dias.t + 1.6)))) : 0;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				<Defs />
				{/* toldo e vitrine */}
				<rect x={120} y={250} width={840} height={400} rx={10} fill="url(#vidroVit)" stroke={BRANCO} strokeWidth={5} />
				{[0, 1, 2].map((k) => (
					<line key={k} x1={180 + k * 70} y1={630} x2={330 + k * 70} y2={270} stroke="rgba(255,255,255,0.12)" strokeWidth={14} />
				))}
				{Array.from({length: 8}, (_, k) => (
					<path key={k} d={`M ${120 + k * 105} 226 L ${225 + k * 105} 226 L ${225 + k * 105} 262 Q ${172 + k * 105} 290 ${120 + k * 105} 262 Z`} fill={k % 2 ? '#f4f4f4' : LARANJA} />
				))}
				{/* cartaz pendurado */}
				<g transform={`rotate(${giro} 540 280)`}>
					<line x1={430} y1={280} x2={450} y2={320} stroke={BRANCO} strokeWidth={3} />
					<line x1={650} y1={280} x2={630} y2={320} stroke={BRANCO} strokeWidth={3} />
					<rect x={360} y={318} width={360} height={250} rx={8} fill="#fffdf6" stroke="#ddd" strokeWidth={3} style={{filter: 'drop-shadow(0 10px 18px rgba(0,0,0,0.5))'}} />
					<text x={540} y={372} textAnchor="middle" fontFamily={ARCHIVO} fontSize={40} fill={VERMELHO}>{fx.titulo}</text>
					{fx.linhas.map((l, k) =>
						t >= l.t ? (
							<text key={k} x={540} y={436 + k * 58} textAnchor="middle" fontFamily={MONO} fontWeight={800} fontSize={46} fill="#1a1a1a" opacity={suave(lin(t, l.t, l.t + 0.25))}>
								{l.texto}
							</text>
						) : null,
					)}
				</g>
				{/* gente passando sem entrar */}
				{fx.passa.map((p, k) => {
					const q = lin(t, p, p + 2.4);
					if (q <= 0 || q >= 1) return null;
					return <Boneco key={k} x={60 + 960 * q} y={720} s={1.15} cor="rgba(255,255,255,0.85)" passo={t * 12} />;
				})}
			</svg>
			{fx.dias && t >= fx.dias.t && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 590, display: 'flex', justifyContent: 'center'}}>
					<div style={{fontFamily: ARCHIVO, fontSize: 32, color: '#fff', textShadow: sombra}}>
						ABERTA HÁ <span style={{fontFamily: MONO, fontWeight: 800, color: LARANJA, fontSize: 40}}>{dias}</span> DIAS
					</div>
				</div>
			)}
			{fx.texto && <Texto t={t} t0={fx.texto.t} x={540} y={712} texto={fx.texto.texto} tam={42} caixa />}
		</Moldura>
	);
};

// ================================================================ PIRÂMIDE (classes sociais)
const NIVEIS = ['alta', 'media', 'baixa'];
const tempoPir = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	const nomes = ((e.niveis ?? ['CLASSE ALTA', 'CLASSE MÉDIA', 'CLASSE BAIXA']) as unknown[]).slice(0, 3).map((x) => str(x));
	const tags: {t: number; texto: string; cor: string}[] = ((e.marcas ?? []) as Bruto[]).slice(0, 3).map((m) => ({t: tOpc(m.idx), texto: str(m.texto), cor: LARANJA}));
	const desce = e.desce ? {t: tOpc(e.desce.idx), texto: str(e.desce.texto)} : null;
	const sobe = e.sobe ? {t: tOpc(e.sobe.idx), texto: str(e.sobe.texto)} : null;
	if (desce) tags.push({t: desce.t, texto: desce.texto, cor: VERMELHO});
	if (sobe) tags.push({t: sobe.t, texto: sobe.texto, cor: AZUL});
	tags.sort((a, b) => a.t - b.t);
	return {
		ini,
		nomes,
		destaque: Math.max(0, NIVEIS.indexOf(str(e.destaque, 'media'))),
		tags: tags.slice(0, 4),
		imposto: tOpc(e.imposto_idx),
		impostoTexto: str(e.imposto_texto, 'IMPOSTO'),
		desce,
		sobe,
		fim: tfim(e.fim_idx),
	};
};

export const sonsPiramide = (e: Bruto): Som[] => {
	const fx = tempoPir(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}, {t: fx.ini + 0.5, nome: 'brilho', vol: 0.22}];
	fx.tags.forEach((g) => g.t < Infinity && s.push({t: g.t, nome: 'cartao3', vol: 0.28}));
	if (fx.imposto < Infinity) s.push({t: fx.imposto, nome: 'carga', vol: 0.28});
	if (fx.desce && fx.desce.t < Infinity) s.push({t: fx.desce.t + 0.25, nome: 'baque', vol: 0.32});
	if (fx.sobe && fx.sobe.t < Infinity) s.push({t: fx.sobe.t, nome: 'riser', vol: 0.2});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

export const Piramide: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoPir(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const CX = 320;
	// níveis: [y topo, y base, meia largura em cima, meia largura embaixo]
	const N = [
		[250, 368, 40, 120],
		[376, 494, 128, 210],
		[502, 620, 218, 300],
	];
	const pD = suave(lin(t, fx.ini + 0.4, fx.ini + 0.9));
	const brilho = 0.75 + 0.25 * Math.sin(t * 5);
	// bonequinho na borda direita do nível do meio
	const pDesce = fx.desce ? suave(lin(t, fx.desce.t, fx.desce.t + 0.5)) : 0;
	const pSobe = fx.sobe ? suave(lin(t, fx.sobe.t + 0.2, fx.sobe.t + 2.4)) * 0.55 : 0;
	const temEscada = fx.sobe && t >= fx.sobe.t;
	const bx0 = CX + 228;
	const by0 = 494;
	// escada: da borda do meio até o topo
	const ex1 = CX + 70;
	const ey1 = 250;
	const bx = pDesce > 0 ? bx0 + 60 * pDesce : bx0 + (ex1 - bx0) * pSobe;
	const by = pDesce > 0 ? by0 + 126 * pDesce - 60 * Math.sin(Math.PI * pDesce) : by0 + (ey1 - by0) * pSobe;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				{/* moedas do imposto saindo do nível aceso */}
				{fx.imposto < Infinity &&
					t >= fx.imposto &&
					Array.from({length: 6}, (_, k) => {
						const q = (((t - fx.imposto) / 1.1 + k / 6) % 1 + 1) % 1;
						const y0 = (N[fx.destaque][0] + N[fx.destaque][1]) / 2;
						return <Moeda key={k} x={CX + (k % 2 ? 1 : -1) * (150 + 40 * (k % 3))} y={y0 + (690 - y0) * q} r={18} op={Math.min(1, (1 - q) * 3)} />;
					})}
				{N.map(([y0, y1, a, b], k) => {
					const aceso = k === fx.destaque;
					return (
						<g key={k}>
							<path
								d={`M ${CX - a} ${y0} L ${CX + a} ${y0} L ${CX + b} ${y1} L ${CX - b} ${y1} Z`}
								fill={aceso ? `rgba(255,138,61,${0.35 + 0.25 * pD * brilho})` : 'rgba(255,255,255,0.1)'}
								stroke={aceso ? LARANJA : CINZA}
								strokeWidth={aceso ? 5 : 3}
								style={aceso ? {filter: `drop-shadow(0 0 ${16 * pD}px ${LARANJA})`} : undefined}
							/>
							<text x={CX} y={(y0 + y1) / 2 + 12} textAnchor="middle" fontFamily={ARCHIVO} fontSize={k === 0 ? 26 : 32} fill="#fff">
								{fx.nomes[k]}
							</text>
						</g>
					);
				})}
				{fx.imposto < Infinity && t >= fx.imposto && (
					<g opacity={suave(lin(t, fx.imposto, fx.imposto + 0.3))}>
						<rect x={CX - 120} y={660} width={240} height={64} rx={12} fill="rgba(12,8,22,0.92)" stroke={VERMELHO} strokeWidth={4} />
						<text x={CX} y={704} textAnchor="middle" fontFamily={ARCHIVO} fontSize={34} fill="#fff">{fx.impostoTexto}</text>
					</g>
				)}
				{/* escada que não acaba */}
				{temEscada &&
					Array.from({length: 9}, (_, k) => {
						const f = k / 9;
						const x = bx0 + (ex1 - bx0) * f;
						const y = by0 + (ey1 - by0) * f;
						return <path key={k} d={`M ${x} ${y} L ${x - 13} ${y} L ${x - 13} ${y - 27}`} fill="none" stroke={AZUL} strokeWidth={4} opacity={suave(lin(t, fx.sobe!.t + 0.05 * k, fx.sobe!.t + 0.05 * k + 0.2))} />;
					})}
				{(fx.desce || fx.sobe) && <Boneco x={bx} y={by} s={0.7} cor={pDesce > 0 ? VERMELHO : '#fff'} passo={pSobe > 0 && pSobe < 0.55 ? t * 10 : 0} />}
				{fx.desce && pDesce > 0 && <path d={`M ${bx0 + 40} ${by0 - 70} L ${bx0 + 40} ${by0 + 60}`} stroke={VERMELHO} strokeWidth={6} markerEnd="" opacity={pDesce} />}
			</svg>
			{/* etiquetas ao lado */}
			{fx.tags.map((g, k) => {
				const p = mola(t, g.t, {damping: 12, stiffness: 190, mass: 0.6});
				if (p <= 0) return null;
				return (
					<div key={k} style={{position: 'absolute', left: 640, top: 270 + k * 106, opacity: clamp01(p * 2), transform: `translateX(${50 * (1 - p)}px)`}}>
						<div style={{fontFamily: ARCHIVO, fontSize: 34, color: '#fff', padding: '12px 22px', borderRadius: 14, background: 'rgba(12,8,22,0.88)', borderLeft: `8px solid ${g.cor}`, boxShadow: `0 0 18px rgba(0,0,0,0.5)`, maxWidth: 400, lineHeight: 1.1}}>
							{g.texto}
						</div>
					</div>
				);
			})}
		</Moldura>
	);
};

// ================================================================ MANDATO (os 4 anos do governo)
const tempoMand = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	const anos = ((e.anos ?? []) as Bruto[]).slice(0, 4).map((a, k) => ({t: a.idx !== undefined ? ta(a.idx) : ini + 0.3 + 0.4 * k, rotulo: str(a.rotulo), cor: str(a.cor, 'neutro')}));
	const m = e.metro ?? null;
	return {
		ini,
		anos,
		metro: m ? {t: tOpc(m.idx), ano: Math.min(3, Math.max(0, Math.round(num(m.ano, 3)))), texto: str(m.texto)} : null,
		zera: tOpc(e.zera_idx),
		zeraTexto: str(e.zera_texto, 'ZERA'),
		fim: tfim(e.fim_idx),
	};
};

export const sonsMandato = (e: Bruto): Som[] => {
	const fx = tempoMand(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	fx.anos.forEach((a) => s.push({t: a.t, nome: 'clique', vol: 0.3}));
	if (fx.metro && fx.metro.t < Infinity) s.push({t: fx.metro.t, nome: 'brilho', vol: 0.28});
	if (fx.zera < Infinity) s.push({t: fx.zera, nome: 'rebobinar', vol: 0.25});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

export const Mandato: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoMand(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const pZ = suave(lin(t, fx.zera, fx.zera + 0.6));
	const giroZ = 360 * suave(lin(t, fx.zera, fx.zera + 0.9));
	const ativos = fx.anos.filter((a) => t >= a.t);
	const atual = ativos.length - 1;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				{/* linha do tempo */}
				<line x1={90} y1={480} x2={990} y2={480} stroke={CINZA} strokeWidth={4} />
				{[0, 1, 2, 3].map((k) => {
					const a = fx.anos[k];
					const on = a && t >= a.t;
					const p = a ? mola(t, a.t, {damping: 12, stiffness: 180, mass: 0.6}) : 0;
					const corB = !on || pZ > 0.5 ? CINZA : a.cor === 'bom' ? LARANJA : a.cor === 'ruim' ? VERMELHO : 'rgba(255,255,255,0.7)';
					const x = 100 + k * 225;
					return (
						<g key={k} transform={`translate(${x + 100},385) scale(${on ? 1 + 0.08 * Math.max(0, 1 - Math.abs(p - 1) * 4) : 0.96}) translate(${-(x + 100)},-385)`}>
							<rect x={x} y={300} width={200} height={170} rx={20} fill={on && pZ < 0.5 && a.cor === 'bom' ? 'rgba(255,138,61,0.28)' : 'rgba(12,8,22,0.8)'} stroke={corB} strokeWidth={on ? 5 : 3} style={on && a.cor === 'bom' && pZ < 0.5 ? {filter: `drop-shadow(0 0 16px ${LARANJA})`} : undefined} />
							<text x={x + 100} y={360} textAnchor="middle" fontFamily={ARCHIVO} fontSize={30} fill="#fff" opacity={0.75}>ANO</text>
							<text x={x + 100} y={436} textAnchor="middle" fontFamily={MONO} fontWeight={800} fontSize={76} fill={corB === CINZA ? '#fff' : corB}>{k + 1}</text>
						</g>
					);
				})}
				{/* marcador do ano de agora */}
				{atual >= 0 && pZ < 0.5 && <path d={`M ${200 + atual * 225 - 16} 284 L ${200 + atual * 225 + 16} 284 L ${200 + atual * 225} 262 Z`} fill={LARANJA} transform={`rotate(180 ${200 + atual * 225} 273)`} />}
				{/* estações de metrô pipocando */}
				{fx.metro &&
					t >= fx.metro.t &&
					pZ < 0.5 &&
					[0, 1, 2].map((k) => {
						const p = mola(t, fx.metro!.t + 0.18 * k, {damping: 11, stiffness: 200, mass: 0.5});
						const x = 200 + fx.metro!.ano * 225 + (k - 1) * 62;
						return p > 0 ? (
							<g key={k} transform={`translate(${x},${248 - 18 * (k % 2)}) scale(${p})`}>
								<rect x={-26} y={-26} width={52} height={52} rx={10} fill="#e8202a" stroke="#fff" strokeWidth={3} />
								<text x={0} y={14} textAnchor="middle" fontFamily={ARCHIVO} fontSize={38} fill="#fff">M</text>
							</g>
						) : null;
					})}
				{/* zera */}
				{fx.zera < Infinity && t >= fx.zera && (
					<g transform={`translate(540,385) rotate(${-giroZ})`} opacity={Math.min(1, pZ * 2)}>
						<circle r={86} fill="rgba(12,8,22,0.9)" stroke={VERMELHO} strokeWidth={6} />
						<path d="M 0 -50 A 50 50 0 1 1 -48 -14" fill="none" stroke="#fff" strokeWidth={9} strokeLinecap="round" />
						<path d="M -64 -30 L -48 -6 L -30 -30 Z" fill="#fff" />
					</g>
				)}
			</svg>
			{/* rótulo de cada ano embaixo */}
			{fx.anos.map((a, k) => {
				if (t < a.t || !a.rotulo || pZ > 0.5) return null;
				const p = mola(t, a.t, {damping: 12, stiffness: 190, mass: 0.6});
				return (
					<div key={k} style={{position: 'absolute', left: 100 + k * 225 - 10, width: 220, top: 500, textAlign: 'center', fontFamily: ARCHIVO, fontSize: 28, lineHeight: 1.12, color: a.cor === 'bom' ? LARANJA : a.cor === 'ruim' ? VERMELHO : '#fff', opacity: clamp01(p * 2), transform: `translateY(${20 * (1 - p)}px)`, textShadow: sombra}}>
						{a.rotulo}
					</div>
				);
			})}
			{fx.metro && fx.metro.texto && pZ < 0.5 && <Texto t={t} t0={fx.metro.t + 0.4} x={540} y={700} texto={fx.metro.texto} tam={38} caixa />}
			{fx.zera < Infinity && <Texto t={t} t0={fx.zera + 0.3} x={540} y={640} texto={fx.zeraTexto} tam={48} cor={VERMELHO} />}
		</Moldura>
	);
};

// ================================================================ HERANÇA (tudo para o mais velho)
const tempoHer = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	return {
		ini,
		filhos: ((e.filhos ?? ['MAIS VELHO', 'MAIS NOVO', 'MAIS NOVO']) as unknown[]).slice(0, 3).map((x) => str(x)),
		tudo: tOpc(e.tudo_idx),
		tudoTexto: str(e.tudo_texto, ''),
		nada: tOpc(e.nada_idx),
		nadaTexto: str(e.nada_texto, 'NADA'),
		cuidar: tOpc(e.cuidar_idx),
		cuidarTexto: str(e.cuidar_texto, ''),
		fim: tfim(e.fim_idx),
	};
};

export const sonsHeranca = (e: Bruto): Som[] => {
	const fx = tempoHer(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	if (fx.tudo < Infinity) s.push({t: fx.tudo, nome: 'swish', vol: 0.3}, {t: fx.tudo + 0.6, nome: 'sucesso', vol: 0.28});
	if (fx.nada < Infinity) s.push({t: fx.nada, nome: 'zero', vol: 0.3});
	if (fx.cuidar < Infinity) s.push({t: fx.cuidar, nome: 'deslize', vol: 0.28});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

const Casa: React.FC<{x: number; y: number; s?: number}> = ({x, y, s = 1}) => (
	<g transform={`translate(${x},${y}) scale(${s})`}>
		<path d="M -60 0 L 0 -52 L 60 0 Z" fill={VERMELHO} stroke="#fff" strokeWidth={3} />
		<rect x={-48} y={0} width={96} height={70} fill="#f2efe8" stroke="#fff" strokeWidth={3} />
		<rect x={-14} y={28} width={28} height={42} fill="#8a5a33" />
	</g>
);
const Saco: React.FC<{x: number; y: number; s?: number}> = ({x, y, s = 1}) => (
	<g transform={`translate(${x},${y}) scale(${s})`}>
		<path d="M -20 -40 L 20 -40 L 10 -26 Q 56 0 46 40 Q 40 64 0 64 Q -40 64 -46 40 Q -56 0 -10 -26 Z" fill={AMARELO} stroke="#b8860b" strokeWidth={3} />
		<text x={0} y={36} textAnchor="middle" fontFamily={ARCHIVO} fontSize={46} fill="#7a5a00">$</text>
	</g>
);

export const Heranca: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoHer(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const FX = [260, 540, 820];
	const FY = 600;
	const pT = suave(lin(t, fx.tudo, fx.tudo + 0.8));
	const pN = suave(lin(t, fx.nada, fx.nada + 0.4));
	const pC = suave(lin(t, fx.cuidar, fx.cuidar + 0.9));
	const arco = (p: number) => -120 * Math.sin(Math.PI * p);
	// casa e dinheiro: do lado dos pais até em cima do mais velho
	const casa = {x: 380 + (FX[0] - 70 - 380) * pT, y: 300 + (FY - 210 - 300) * pT + arco(pT)};
	const saco = {x: 700 + (FX[0] + 70 - 700) * pT, y: 290 + (FY - 220 - 290) * pT + arco(pT)};
	// pais descem para o lado do mais velho
	const pais = {x: 540 + (FX[0] + 150 - 540) * pC, y: 340 + (FY - 340) * pC};
	const brilho = 0.7 + 0.3 * Math.sin(t * 6);
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				{/* galhos da família */}
				<g stroke={CINZA} strokeWidth={4} fill="none" opacity={1 - pC}>
					<path d={`M 540 352 L 540 410 M ${FX[0]} 410 L ${FX[2]} 410 M ${FX[0]} 410 L ${FX[0]} 470 M 540 410 L 540 470 M ${FX[2]} 410 L ${FX[2]} 470`} />
				</g>
				{/* filhos */}
				{FX.map((x, k) => {
					const velho = k === 0;
					const cor = velho && pT > 0 ? LARANJA : !velho && pN > 0 ? 'rgba(255,255,255,0.4)' : '#fff';
					return (
						<g key={k}>
							{velho && pT > 0 && <circle cx={x} cy={FY - 50} r={70} fill={`rgba(255,138,61,${0.25 * pT * brilho})`} style={{filter: `drop-shadow(0 0 18px ${LARANJA})`}} />}
							<Boneco x={x} y={FY} s={velho ? 1.15 : 1} cor={cor} />
						</g>
					);
				})}
				{/* pais */}
				<g transform={`translate(${pais.x},${pais.y}) scale(${1 - 0.25 * pC})`}>
					<Boneco x={-30} y={0} s={1} cor="#cfd8e3" bengala={pC > 0} />
					<Boneco x={30} y={0} s={0.95} cor="#e8cfe0" bengala={pC > 0} />
				</g>
				<Casa x={casa.x} y={casa.y} s={1 - 0.35 * pT} />
				<Saco x={saco.x} y={saco.y} s={1 - 0.35 * pT} />
			</svg>
			{/* nomes dos filhos */}
			{FX.map((x, k) => (
				<div key={k} style={{position: 'absolute', left: x - 130, width: 260, top: FY + 8, textAlign: 'center', fontFamily: ARCHIVO, fontSize: 28, color: k === 0 && pT > 0 ? LARANJA : '#fff', opacity: k > 0 ? 1 - 0.5 * pN : 1, textShadow: sombra}}>
					{fx.filhos[k]}
				</div>
			))}
			{[1, 2].map((k) => (fx.nada < Infinity ? <Texto key={k} t={t} t0={fx.nada} x={FX[k]} y={FY - 150} texto={fx.nadaTexto} tam={46} cor={VERMELHO} /> : null))}
			{fx.tudoTexto && <Texto t={t} t0={fx.tudo + 0.7} x={FX[0]} y={FY - 270} texto={fx.tudoTexto} tam={40} caixa />}
			{fx.cuidarTexto && <Texto t={t} t0={fx.cuidar + 0.6} x={540} y={712} texto={fx.cuidarTexto} tam={40} caixa />}
		</Moldura>
	);
};

// ================================================================ TREM (caminhão x trem-bala)
const tempoTrem = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	const tr = e.trem ?? {};
	const km = e.km ?? null;
	return {
		ini,
		caminhao: str(e.caminhao_rotulo, ''),
		trem: {t: tr.idx !== undefined ? ta(tr.idx) : ini + 0.8, rotulo: str(tr.rotulo, '')},
		km: km ? {t: tOpc(km.idx), valor: num(km.valor, 0), sufixo: str(km.sufixo, ' KM')} : null,
		custo: e.custo ? {t: tOpc(e.custo.idx), texto: str(e.custo.texto)} : null,
		fim: tfim(e.fim_idx),
	};
};

export const sonsTrem = (e: Bruto): Som[] => {
	const fx = tempoTrem(e);
	const s: Som[] = [{t: fx.ini, nome: 'mecanico', vol: 0.2}];
	for (let k = 0; k < 3; k++) s.push({t: fx.trem.t + 2.2 * k, nome: 'whoosh', vol: 0.3});
	if (fx.km && fx.km.t < Infinity) s.push({t: fx.km.t, nome: 'riser', vol: 0.2});
	if (fx.custo && fx.custo.t < Infinity) s.push({t: fx.custo.t, nome: 'sucesso', vol: 0.28});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

const Caminhao: React.FC<{x: number; y: number}> = ({x, y}) => (
	<g transform={`translate(${x},${y})`}>
		<rect x={-110} y={-62} width={150} height={72} rx={6} fill="#e9e9e9" stroke="#999" strokeWidth={2} />
		<path d="M 42 -50 L 82 -50 L 100 -22 L 100 10 L 42 10 Z" fill={VERMELHO} />
		<rect x={58} y={-44} width={26} height={18} rx={3} fill={AZUL} />
		{[-80, -40, 72].map((cx) => (
			<circle key={cx} cx={cx} cy={16} r={14} fill="#111" stroke="#666" strokeWidth={3} />
		))}
	</g>
);

export const Trem: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoTrem(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const km = fx.km ? Math.round(fx.km.valor * suave(lin(t, fx.km.t, fx.km.t + 1.2))) : 0;
	const voltaTrem = t >= fx.trem.t ? ((t - fx.trem.t) % 2.2) / 1.1 : -1; // 0..1 cruzando, 1..2 fora
	const pCusto = fx.custo ? mola(t, fx.custo.t, {damping: 12, stiffness: 180, mass: 0.6}) : 0;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				{/* estrada */}
				<rect x={40} y={300} width={1000} height={120} fill="#2b2d33" />
				{Array.from({length: 9}, (_, k) => (
					<rect key={k} x={60 + k * 115} y={356} width={60} height={8} rx={4} fill={AMARELO} opacity={0.7} />
				))}
				{[0, 1, 2].map((k) => {
					const x = 40 + ((((k * 360 + (t - fx.ini) * 55) % 1180) + 1180) % 1180) - 60;
					return <Caminhao key={k} x={x} y={k % 2 ? 412 : 352} />;
				})}
				{/* trilho */}
				<rect x={40} y={500} width={1000} height={110} fill="rgba(30,30,36,0.7)" />
				{Array.from({length: 26}, (_, k) => (
					<rect key={k} x={50 + k * 39} y={548} width={14} height={44} fill="#6b5137" />
				))}
				<line x1={40} y1={556} x2={1040} y2={556} stroke="#bbb" strokeWidth={5} />
				<line x1={40} y1={584} x2={1040} y2={584} stroke="#bbb" strokeWidth={5} />
				{voltaTrem >= 0 && voltaTrem <= 1 && (
					<g transform={`translate(${-640 + 1900 * voltaTrem},0)`}>
						{Array.from({length: 6}, (_, k) => (
							<line key={k} x1={-300 - k * 40} y1={505 + k * 14} x2={-90 - k * 40} y2={505 + k * 14} stroke="rgba(255,255,255,0.35)" strokeWidth={4} strokeLinecap="round" />
						))}
						<path d="M -420 520 L 120 520 Q 230 520 260 572 L -420 572 Z" fill="#f6f6f6" stroke="#ccc" strokeWidth={2} />
						<rect x={-420} y={556} width={680} height={10} fill={LARANJA} />
						{Array.from({length: 8}, (_, k) => (
							<rect key={k} x={-400 + k * 62} y={530} width={44} height={18} rx={4} fill="#223" />
						))}
						<path d="M 150 528 Q 210 530 236 552 L 150 552 Z" fill="#223" />
					</g>
				)}
			</svg>
			{fx.caminhao && (
				<div style={{position: 'absolute', left: 54, top: 258, fontFamily: ARCHIVO, fontSize: 30, color: '#fff', textShadow: sombra}}>{fx.caminhao}</div>
			)}
			{fx.trem.rotulo && t >= fx.trem.t && (
				<div style={{position: 'absolute', left: 54, top: 460, fontFamily: ARCHIVO, fontSize: 30, color: LARANJA, textShadow: sombra, opacity: suave(lin(t, fx.trem.t, fx.trem.t + 0.3))}}>{fx.trem.rotulo}</div>
			)}
			{fx.km && t >= fx.km.t && (
				<div style={{position: 'absolute', right: 54, top: 444, fontFamily: MONO, fontWeight: 800, fontSize: 52, color: LARANJA, textShadow: sombra}}>
					{km.toLocaleString('pt-BR')}
					{fx.km.sufixo}
				</div>
			)}
			{fx.custo && pCusto > 0 && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 640, display: 'flex', justifyContent: 'center', opacity: clamp01(pCusto * 2), transform: `scale(${0.7 + 0.3 * pCusto})`}}>
					<div style={{fontFamily: ARCHIVO, fontSize: 42, color: '#fff', padding: '10px 28px', borderRadius: 16, background: 'rgba(12,8,22,0.9)', border: `3px solid ${LARANJA}`, boxShadow: `0 0 24px ${LARANJA}`}}>
						↓ {fx.custo.texto}
					</div>
				</div>
			)}
		</Moldura>
	);
};

// ================================================================ BLUSINHA (a etiqueta da taxa que cai)
const tempoBlu = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	return {ini, taxa: str(e.taxa_texto, 'TAXA DAS BLUSINHAS'), cai: tOpc(e.cai_idx), caiTexto: str(e.cai_texto, ''), fim: tfim(e.fim_idx)};
};

export const sonsBlusinha = (e: Bruto): Som[] => {
	const fx = tempoBlu(e);
	const s: Som[] = [{t: fx.ini, nome: 'swish', vol: 0.3}, {t: fx.ini + 0.5, nome: 'virar', vol: 0.22}];
	if (fx.cai < Infinity) s.push({t: fx.cai, nome: 'estica', vol: 0.28}, {t: fx.cai + 0.7, nome: 'baque', vol: 0.3});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

export const Blusinha: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoBlu(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const pE = mola(t, fx.ini, {damping: 13, stiffness: 140, mass: 0.8});
	const pBlusa = suave(lin(t, fx.ini + 0.4, fx.ini + 0.9));
	const qc = Math.max(0, t - fx.cai);
	const caindo = fx.cai < Infinity && t >= fx.cai;
	const tagY = caindo ? 1400 * qc * qc : 0;
	const tagR = caindo ? -14 + 160 * qc : -14 + Math.sin(t * 2.6) * 6;
	const BX = 600;
	const BY = 470;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				<g transform={`translate(${BX + 500 * (1 - pE)},${BY})`}>
					{/* blusinha saindo da caixa */}
					<g transform={`translate(0,${-40 - 90 * pBlusa + Math.sin(t * 3) * 4})`} opacity={pBlusa}>
						<path d="M -70 -50 L -30 -70 Q 0 -54 30 -70 L 70 -50 L 96 -12 L 62 4 L 54 -14 L 54 70 L -54 70 L -54 -14 L -62 4 L -96 -12 Z" fill={LARANJA} stroke="#fff" strokeWidth={4} />
					</g>
					{/* caixa */}
					<path d="M -170 -40 L -230 -96 L -40 -96 L 0 -40 Z" fill="#c48b52" stroke="#8a5a2b" strokeWidth={3} />
					<path d="M 170 -40 L 230 -96 L 40 -96 L 0 -40 Z" fill="#c48b52" stroke="#8a5a2b" strokeWidth={3} />
					<rect x={-170} y={-40} width={340} height={230} rx={8} fill="#b07a45" stroke="#8a5a2b" strokeWidth={4} />
					<rect x={-24} y={-40} width={48} height={230} fill="rgba(255,255,255,0.25)" />
					<rect x={70} y={120} width={80} height={50} rx={4} fill="#f1ede4" />
					<line x1={80} y1={134} x2={140} y2={134} stroke="#333" strokeWidth={3} />
					<line x1={80} y1={148} x2={128} y2={148} stroke="#333" strokeWidth={3} />
					{/* fio + etiqueta da taxa */}
					{!caindo || qc < 0.05 ? <path d={`M -170 -20 Q -230 10 -240 46`} stroke={BRANCO} strokeWidth={3} fill="none" /> : <path d="M -170 -20 Q -190 -6 -196 8" stroke={BRANCO} strokeWidth={3} fill="none" />}
					<g transform={`translate(-250,${60 + tagY}) rotate(${tagR})`} opacity={caindo ? Math.max(0, 1 - qc * 1.2) : 1}>
						<rect x={-200} y={-10} width={240} height={110} rx={14} fill={VERMELHO} stroke="#fff" strokeWidth={4} />
						<circle cx={20} cy={8} r={8} fill="#fff" />
						<foreignObject x={-196} y={0} width={210} height={96}>
							<div style={{fontFamily: ARCHIVO, fontSize: 30, color: '#fff', textAlign: 'center', lineHeight: 1.05, height: 96, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>{fx.taxa}</div>
						</foreignObject>
					</g>
				</g>
			</svg>
			{fx.caiTexto && <Texto t={t} t0={fx.cai + 0.6} x={540} y={712} texto={fx.caiTexto} tam={42} caixa />}
		</Moldura>
	);
};

// ================================================================ FLUXO (o dinheiro indo de um lado para o outro)
// EFEITOS NOVOS 2 (01/12/2026, ainda no episódio 2): fluxo, balanca, termo. Mesmos cuidados dos outros: texto só do que foi dito.
//   fluxo   -> duas caixas (de → para) e moedas passando de uma para a outra; "meio" = etiqueta no caminho (JUROS, IMPOSTO...);
//              "volta" = caixa pequena embaixo recebendo o que sobra. {"tipo":"fluxo","idx","rotulo","de":{"idx","rotulo","icone"},
//              "para":{"idx","rotulo","icone"},"meio":{"idx","rotulo"},"moeda_idx","grosso_idx","texto":{"idx","texto"},"fim_idx"}
//              icone: pessoa | grupo | banco | casa | predio | cofre | montanha | ilha | diabo | mesa | video
//              (02/12/2026: casa SÓ quando falam de casa/imóvel; o ícone tem que ser a coisa dita)
//   balanca -> balança de dois pratos; ao dizer "pesa_idx" o lado mais pesado (`pesa`: esq|dir) desce.
//              {"tipo":"balanca","idx","rotulo","esq":{"idx","rotulo"},"dir":{"idx","rotulo"},"pesa":"dir","pesa_idx","texto":{"idx","texto"},"fim_idx"}
//   termo   -> a palavra-chave dita, grande, sublinhada à mão, com a explicação embaixo.
//              {"tipo":"termo","idx","palavra","sub","fim_idx"}
const Icone: React.FC<{nome: string; x: number; y: number; s?: number; cor?: string}> = ({nome, x, y, s = 1, cor = '#fff'}) => (
	<g transform={`translate(${x},${y}) scale(${s})`}>
		{nome === 'banco' && (
			<>
				<path d="M -60 -20 L 0 -64 L 60 -20 Z" fill={AMARELO} stroke={cor} strokeWidth={4} />
				{[-42, -14, 14, 42].map((k) => (
					<rect key={k} x={k - 7} y={-14} width={14} height={60} rx={3} fill="#f0f0f0" />
				))}
				<rect x={-66} y={46} width={132} height={14} rx={4} fill="#f0f0f0" />
			</>
		)}
		{nome === 'casa' && (
			<>
				<path d="M -62 0 L 0 -58 L 62 0 Z" fill={VERMELHO} stroke={cor} strokeWidth={4} />
				<rect x={-48} y={0} width={96} height={64} fill="#f2efe8" stroke={cor} strokeWidth={3} />
				<rect x={-14} y={24} width={28} height={40} fill="#8a5a33" />
			</>
		)}
		{nome === 'predio' && (
			<>
				<rect x={-40} y={-64} width={80} height={128} rx={6} fill="#2a2d3a" stroke={cor} strokeWidth={4} />
				{[0, 1, 2, 3].map((r) => [0, 1].map((c) => <rect key={`${r}${c}`} x={-26 + c * 30} y={-50 + r * 28} width={18} height={16} rx={2} fill={(r + c) % 2 ? AMARELO : '#566'} />))}
			</>
		)}
		{nome === 'cofre' && (
			<>
				<rect x={-54} y={-50} width={108} height={104} rx={12} fill="#6b7280" stroke={cor} strokeWidth={4} />
				<circle cx={0} cy={2} r={26} fill="#374151" stroke={AMARELO} strokeWidth={5} />
				<line x1={0} y1={2} x2={14} y2={-10} stroke={AMARELO} strokeWidth={5} strokeLinecap="round" />
			</>
		)}
		{/* 02/12/2026: ícones do assunto */}
		{nome === 'grupo' && (
			<>
				<Boneco x={-38} y={46} s={1.05} cor="rgba(255,255,255,0.6)" />
				<Boneco x={38} y={46} s={1.05} cor="rgba(255,255,255,0.6)" />
				<Boneco x={0} y={56} s={1.25} cor={cor} />
			</>
		)}
		{nome === 'montanha' && (
			<>
				<path d="M -70 60 L -18 -30 L 20 60 Z" fill="#5b6472" stroke={cor} strokeWidth={3} />
				<path d="M -30 60 L 18 -62 L 70 60 Z" fill="#7b8494" stroke={cor} strokeWidth={4} />
				<path d="M 18 -62 L 2 -22 L 12 -28 L 20 -18 L 30 -30 L 34 -22 Z" fill="#fff" />
			</>
		)}
		{nome === 'ilha' && (
			<>
				<path d="M -70 50 Q -35 40 0 50 T 70 50" stroke="#4fc3ff" strokeWidth={6} fill="none" />
				<ellipse cx={0} cy={40} rx={52} ry={16} fill="#e8c872" />
				<path d="M 4 38 Q 0 -6 14 -40" stroke="#7a7040" strokeWidth={9} fill="none" strokeLinecap="round" />
				{[-150, -110, -60, -20, 20].map((a, k) => (
					<path key={k} d="M 14 -40 q 22 -10 44 6" stroke="#3fbf6b" strokeWidth={10} fill="none" strokeLinecap="round" transform={`rotate(${a + 90} 14 -40)`} />
				))}
			</>
		)}
		{nome === 'diabo' && (
			<>
				<path d="M -34 -30 L -46 -66 L -16 -40 Z M 34 -30 L 46 -66 L 16 -40 Z" fill={VERMELHO} stroke={cor} strokeWidth={3} />
				<circle cx={0} cy={2} r={44} fill={VERMELHO} stroke={cor} strokeWidth={4} />
				<path d="M -24 -8 L -8 -2 M 24 -8 L 8 -2" stroke="#1a0a0a" strokeWidth={7} strokeLinecap="round" />
				<path d="M -18 20 Q 0 34 18 20" stroke="#1a0a0a" strokeWidth={6} fill="none" strokeLinecap="round" />
			</>
		)}
		{nome === 'mesa' && (
			<>
				<rect x={-6} y={-60} width={12} height={34} rx={6} fill="#ddd" />
				<rect x={-16} y={-70} width={32} height={30} rx={14} fill="#333" stroke={cor} strokeWidth={3} />
				<ellipse cx={0} cy={-6} rx={70} ry={18} fill="#a89a5a" stroke={cor} strokeWidth={4} />
				<rect x={-6} y={6} width={12} height={54} fill="#7a7040" />
				<rect x={-34} y={56} width={68} height={8} rx={4} fill="#7a7040" />
			</>
		)}
		{nome === 'video' && (
			<>
				<rect x={-64} y={-44} width={128} height={88} rx={22} fill={VERMELHO} stroke={cor} strokeWidth={4} />
				<path d="M -16 -22 L 26 0 L -16 22 Z" fill="#fff" />
			</>
		)}
		{(nome === 'pessoa' || !['banco', 'casa', 'predio', 'cofre', 'grupo', 'montanha', 'ilha', 'diabo', 'mesa', 'video'].includes(nome)) && <Boneco x={0} y={50} s={1.5} cor={cor} />}
	</g>
);

const tempoFluxo = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	const no = (x: Bruto | undefined, def: string) => ({t: x && x.idx !== undefined ? ta(x.idx) : ini + 0.2, rotulo: str(x?.rotulo, def), icone: str(x?.icone, 'pessoa')});
	return {
		ini,
		de: no(e.de, 'DE'),
		para: no(e.para, 'PARA'),
		meio: e.meio ? {t: tOpc(e.meio.idx), rotulo: str(e.meio.rotulo)} : null,
		moeda: tOpc(e.moeda_idx) < Infinity ? tOpc(e.moeda_idx) : ini + 0.8,
		grosso: tOpc(e.grosso_idx),
		texto: e.texto ? {t: tOpc(e.texto.idx), texto: str(e.texto.texto)} : null,
		fim: tfim(e.fim_idx),
	};
};

export const sonsFluxo = (e: Bruto): Som[] => {
	const fx = tempoFluxo(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}, {t: fx.moeda, nome: 'carga', vol: 0.25}];
	if (fx.meio && fx.meio.t < Infinity) s.push({t: fx.meio.t, nome: 'cartao2', vol: 0.3});
	if (fx.grosso < Infinity) s.push({t: fx.grosso, nome: 'riser', vol: 0.22});
	if (fx.texto && fx.texto.t < Infinity) s.push({t: fx.texto.t, nome: 'ding', vol: 0.25});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

export const Fluxo: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoFluxo(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const XA = 190;
	const XB = 890;
	const Y = 450;
	const pA = mola(t, fx.de.t, {damping: 13, stiffness: 170, mass: 0.6});
	const pB = mola(t, fx.para.t, {damping: 13, stiffness: 170, mass: 0.6});
	const grosso = fx.grosso < Infinity && t >= fx.grosso;
	const N = grosso ? 9 : 5;
	const pM = fx.meio ? mola(t, fx.meio.t, {damping: 12, stiffness: 190, mass: 0.6}) : 0;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				<line x1={XA + 90} y1={Y} x2={XB - 90} y2={Y} stroke={CINZA} strokeWidth={4} strokeDasharray="12 12" />
				<path d={`M ${XB - 110} ${Y - 18} L ${XB - 84} ${Y} L ${XB - 110} ${Y + 18}`} fill="none" stroke={CINZA} strokeWidth={5} />
				<g opacity={clamp01(pA * 2)} transform={`scale(${0.7 + 0.3 * pA})`} style={{transformOrigin: `${XA}px ${Y}px`}}>
					<Icone nome={fx.de.icone} x={XA} y={Y - 12} s={1.35} />
				</g>
				<g opacity={clamp01(pB * 2)} transform={`scale(${0.7 + 0.3 * pB})`} style={{transformOrigin: `${XB}px ${Y}px`}}>
					<Icone nome={fx.para.icone} x={XB} y={Y - 12} s={1.35} />
				</g>
				{t >= fx.moeda &&
					Array.from({length: N}, (_, k) => {
						const q = ((((t - fx.moeda) * (grosso ? 0.9 : 0.55) + k / N) % 1) + 1) % 1;
						const x = XA + 100 + (XB - XA - 200) * q;
						return <Moeda key={k} x={x} y={Y - 8 + Math.sin(q * 9 + k) * 14} r={grosso ? 24 : 18} op={Math.min(1, q * 5, (1 - q) * 5)} />;
					})}
				{fx.meio && pM > 0 && (
					<g transform={`translate(540,${Y - 100}) scale(${0.6 + 0.4 * pM})`} opacity={clamp01(pM * 2)}>
						<rect x={-150} y={-34} width={300} height={68} rx={34} fill="rgba(12,8,22,0.9)" stroke={LARANJA} strokeWidth={4} />
						<text x={0} y={13} textAnchor="middle" fontFamily={ARCHIVO} fontSize={38} fill="#fff">{fx.meio.rotulo}</text>
					</g>
				)}
			</svg>
			<div style={{position: 'absolute', left: XA - 160, width: 320, top: Y + 98, textAlign: 'center', fontFamily: ARCHIVO, fontSize: 32, color: '#fff', textShadow: sombra, opacity: clamp01(pA * 2)}}>{fx.de.rotulo}</div>
			<div style={{position: 'absolute', left: XB - 160, width: 320, top: Y + 98, textAlign: 'center', fontFamily: ARCHIVO, fontSize: 32, color: LARANJA, textShadow: sombra, opacity: clamp01(pB * 2)}}>{fx.para.rotulo}</div>
			{fx.texto && <Texto t={t} t0={fx.texto.t} x={540} y={712} texto={fx.texto.texto} tam={42} caixa />}
		</Moldura>
	);
};

// ================================================================ BALANÇA
const tempoBal = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	return {
		ini,
		esq: {t: e.esq?.idx !== undefined ? ta(e.esq.idx) : ini + 0.2, rotulo: str(e.esq?.rotulo)},
		dir: {t: e.dir?.idx !== undefined ? ta(e.dir.idx) : ini + 0.4, rotulo: str(e.dir?.rotulo)},
		pesa: str(e.pesa, 'dir') === 'esq' ? -1 : 1,
		pesaT: tOpc(e.pesa_idx),
		texto: e.texto ? {t: tOpc(e.texto.idx), texto: str(e.texto.texto)} : null,
		fim: tfim(e.fim_idx),
	};
};

export const sonsBalanca = (e: Bruto): Som[] => {
	const fx = tempoBal(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}, {t: fx.esq.t, nome: 'cartao1', vol: 0.28}, {t: fx.dir.t, nome: 'cartao2', vol: 0.28}];
	if (fx.pesaT < Infinity) s.push({t: fx.pesaT, nome: 'baque', vol: 0.35});
	if (fx.texto && fx.texto.t < Infinity) s.push({t: fx.texto.t, nome: 'ding', vol: 0.25});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

export const Balanca: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoBal(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const pE = mola(t, fx.esq.t, {damping: 12, stiffness: 180, mass: 0.6});
	const pD = mola(t, fx.dir.t, {damping: 12, stiffness: 180, mass: 0.6});
	const oscila = fx.pesaT < Infinity && t < fx.pesaT ? Math.sin((t - fx.ini) * 3) * 4 : 0;
	const pesa = fx.pesaT < Infinity ? mola(t, fx.pesaT, {damping: 8, stiffness: 120, mass: 0.9}) : 0;
	const ang = oscila + fx.pesa * 13 * pesa;
	const L = 270;
	const rad = (ang * Math.PI) / 180;
	const ex = 540 - L * Math.cos(rad);
	const ey = 400 - L * Math.sin(rad); // ponta esquerda
	const dx = 540 + L * Math.cos(rad);
	const dy = 400 + L * Math.sin(rad); // ponta direita (ang>0 desce)
	const Prato: React.FC<{x: number; y: number; texto: string; p: number; cor: string}> = ({x, y, texto, p, cor}) => (
		<g opacity={clamp01(p * 2)} transform={`translate(${x},${y + 150 * (1 - p)})`}>
			<line x1={-90} y1={0} x2={-60} y2={110} stroke={BRANCO} strokeWidth={3} />
			<line x1={90} y1={0} x2={60} y2={110} stroke={BRANCO} strokeWidth={3} />
			<path d="M -110 110 L 110 110 Q 90 150 0 150 Q -90 150 -110 110 Z" fill="rgba(255,255,255,0.18)" stroke={BRANCO} strokeWidth={4} />
			<foreignObject x={-120} y={30} width={240} height={80}>
				<div style={{height: 80, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontFamily: ARCHIVO, fontSize: cabe(texto, 230, 30), lineHeight: 1.05, color: cor, textShadow: sombra}}>{texto}</div>
			</foreignObject>
		</g>
	);
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				<path d="M 540 400 L 540 560 M 480 560 L 600 560" stroke={BRANCO} strokeWidth={10} strokeLinecap="round" />
				<line x1={ex} y1={ey} x2={dx} y2={dy} stroke="#fff" strokeWidth={12} strokeLinecap="round" />
				<circle cx={540} cy={400} r={18} fill={LARANJA} />
				<Prato x={ex} y={ey} texto={fx.esq.rotulo} p={pE} cor={fx.pesa === -1 && pesa > 0.5 ? LARANJA : '#fff'} />
				<Prato x={dx} y={dy} texto={fx.dir.rotulo} p={pD} cor={fx.pesa === 1 && pesa > 0.5 ? LARANJA : '#fff'} />
			</svg>
			{fx.texto && <Texto t={t} t0={fx.texto.t} x={540} y={712} texto={fx.texto.texto} tam={42} caixa />}
		</Moldura>
	);
};

// ================================================================ TERMO (a palavra-chave dita, em grande)
const tempoTermo = (e: Bruto) => ({ini: ta(e.idx) - 0.05, palavra: str(e.palavra), sub: str(e.sub), fim: tfim(e.fim_idx)});

export const sonsTermo = (e: Bruto): Som[] => {
	const fx = tempoTermo(e);
	return [{t: fx.ini, nome: 'pagina', vol: 0.3}, {t: fx.ini + 0.4, nome: 'risco', vol: 0.25}, {t: fx.ini + 0.9, nome: 'ding', vol: 0.22}, {t: fx.fim, nome: 'whoosh_curto', vol: 0.22}];
};

export const Termo: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoTermo(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const p = mola(t, fx.ini, {damping: 12, stiffness: 170, mass: 0.7});
	const risco = suave(lin(t, fx.ini + 0.35, fx.ini + 0.9));
	// 02/12: palavra comprida passava da tela (cortes 5, 7, 11, 12...): quebra em 2 linhas e reduz a letra até caber em ~800 px
	const pal = fx.palavra;
	let linhas = [pal];
	if (pal.length > 12 && pal.includes(' ')) {
		const meio = pal.length / 2;
		let melhor = -1;
		for (let i = 0; i < pal.length; i++) if (pal[i] === ' ' && (melhor < 0 || Math.abs(i - meio) < Math.abs(melhor - meio))) melhor = i;
		linhas = [pal.slice(0, melhor), pal.slice(melhor + 1)];
	}
	const maior = Math.max(...linhas.map((l) => l.length), 4);
	const tam = Math.max(54, Math.min(112, Math.floor(780 / (maior * 0.76))));
	const larg = Math.min(800, maior * tam * 0.62);
	const top = linhas.length > 1 ? 290 : 340;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<div style={{position: 'absolute', left: 0, width: 1080, top, display: 'flex', justifyContent: 'center', opacity: clamp01(p * 2), transform: `scale(${0.8 + 0.2 * p})`}}>
				<div style={{position: 'relative', fontFamily: ARCHIVO, fontSize: tam, lineHeight: 1.02, color: '#fff', textShadow: '0 6px 18px rgba(0,0,0,0.9)', textAlign: 'center', whiteSpace: 'nowrap', padding: '0 30px 26px'}}>
					<span style={{position: 'absolute', left: -2, top: -14, fontSize: tam * 1.1, color: LARANJA, lineHeight: 1}}>“</span>
					{linhas.map((l, k) => (
						<div key={k}>{l}</div>
					))}
					<svg width={larg} height={30} style={{position: 'absolute', left: '50%', marginLeft: -larg / 2, bottom: -6}}>
						<path d={`M 0 18 Q ${larg * 0.25} 2 ${larg * 0.5} 16 T ${larg} 12`} fill="none" stroke={LARANJA} strokeWidth={9} strokeLinecap="round" strokeDasharray={larg * 1.3} strokeDashoffset={larg * 1.3 * (1 - risco)} />
					</svg>
				</div>
			</div>
			{fx.sub && <Texto t={t} t0={fx.ini + 0.8} x={540} y={linhas.length > 1 ? 640 : 580} texto={fx.sub} tam={fx.sub.length > 26 ? 34 : 40} caixa />}
		</Moldura>
	);
};
