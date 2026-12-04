import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ARCHIVO, MONO} from '../fontes';
import {Bruto, clamp01, FPS, lin, mola, Som, suave, ta, tfim} from '../tempo';
import {Cena, Clarao, Pilula} from './Comum';

// EFEITOS NOVOS (26/11/2026, ep. 1 do Inteligência Limitada). Pedido dele: "você faz efeitos remotion muito
// repetitivos em vez de criar novos". Cada um MOSTRA a coisa funcionando:
//
//   micrometro -> corte da lataria em camadas (chapa, primer, cor, verniz) + o medidor de espessura de tinta da
//                 cautelar. No "original" o visor conta até o valor (verde); no "repintado" aparecem as camadas da
//                 repintura por cima, o número sobe e fica vermelho.
//                 {"tipo":"micrometro","idx","rotulo","original":{"idx","valor":160,"texto"},
//                  "repintado":{"idx","valor":300,"texto"},"fim_idx"}
//   dupla      -> corrida de dois carrinhos: o do câmbio MANUAL para em cada troca ("0,2 s"), o de DUPLA EMBREAGEM
//                 nunca para; embaixo de cada um o gráfico da força (o manual cai a zero em cada troca).
//                 {"tipo":"dupla","idx","rotulo","trocas":4,"esq_rotulo","dir_rotulo","tempo_troca":"0,2 s",
//                  "resultado":{"idx","texto"},"fim_idx"}
//   bateria    -> bateria com o visor de voltagem caindo; os módulos do carro piscam e apagam um por um. Com
//                 "carrega", o carregador (mantenedor) encaixa, a voltagem volta e os módulos religam.
//                 {"tipo":"bateria","idx","rotulo","cai_idx","modulos":["RÉ","PARTIDA",...],
//                  "carrega":{"idx","texto"},"fim_idx"}
// Área dos efeitos: x 40-1040, conteúdo entre y~180 e ~720 (igual aos outros de carro).
const LARANJA = '#ff8a3d';
const CLARO = '#ffb27a';
const VERDE = '#3ddc84';
const AMARELO = '#ffd23d';
const VERMELHO = '#ff3b30';
const BRANCO = 'rgba(255,255,255,0.9)';

const fundoEscuro = (y = 455, rx = 580, ry = 340) =>
	`radial-gradient(ellipse ${rx}px ${ry}px at 50% ${y}px, rgba(6,6,10,0.72) 0%, rgba(6,6,10,0.38) 65%, rgba(6,6,10,0) 100%)`;
const tOpc = (i: number | undefined | null) => (i === undefined || i === null ? Infinity : ta(i));
const num = (v: unknown, padrao: number) => (typeof v === 'number' && isFinite(v) ? v : padrao);

const Rotulo: React.FC<{e: Bruto; t0: number}> = ({e, t0}) =>
	e.rotulo ? (
		<div style={{position: 'absolute', left: 0, width: 1080, top: 186, display: 'flex', justifyContent: 'center'}}>
			<Pilula texto={String(e.rotulo)} t0={t0 + 0.1} tam={30} />
		</div>
	) : null;

// ================================================================ MICRÔMETRO (medidor de espessura da tinta)
const tempoMicro = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	const o = e.original ?? {};
	const r = e.repintado ?? null;
	return {
		ini,
		orig: {t: o.idx !== undefined ? ta(o.idx) : ini + 0.35, valor: num(o.valor, 160), texto: String(o.texto ?? 'ORIGINAL')},
		rep: r ? {t: tOpc(r.idx), valor: num(r.valor, 300), texto: String(r.texto ?? 'REPINTADO')} : null,
		fim: tfim(e.fim_idx),
	};
};

export const sonsMicrometro = (e: Bruto): Som[] => {
	const fx = tempoMicro(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}, {t: fx.orig.t, nome: 'clique', vol: 0.3}, {t: fx.orig.t + 0.8, nome: 'ding', vol: 0.3}];
	if (fx.rep && fx.rep.t < Infinity) s.push({t: fx.rep.t, nome: 'escrever', vol: 0.2}, {t: fx.rep.t + 0.9, nome: 'impacto_leve', vol: 0.4});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

export const Micrometro: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoMicro(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 14, stiffness: 150, mass: 0.7});
	const rep = fx.rep;
	const pOrig = suave(lin(t, fx.orig.t, fx.orig.t + 0.8));
	const pRep = rep ? suave(lin(t, rep.t, rep.t + 0.9)) : 0;
	const valor = Math.round(fx.orig.valor * pOrig + (rep ? (rep.valor - fx.orig.valor) * pRep : 0));
	const ruim = rep !== null && pRep > 0.5;
	const cor = ruim ? VERMELHO : pOrig >= 1 ? VERDE : CLARO;
	// camadas: 0,5 px por mícron (160 -> 80 px; 300 -> 150 px)
	const K = 0.72;
	const BASE_Y = 610; // topo da chapa
	const X0 = 80;
	const X1 = 500;
	const camadasOrig = [
		{nome: 'PRIMER', um: fx.orig.valor * 0.35, cor: '#8e8a96'},
		{nome: 'COR', um: fx.orig.valor * 0.3, cor: '#3d6fb8'},
		{nome: 'VERNIZ', um: fx.orig.valor * 0.35, cor: 'rgba(190,225,255,0.55)'},
	];
	const extra = rep ? rep.valor - fx.orig.valor : 0;
	const camadasRep = [
		{nome: 'MASSA/PRIMER', um: extra * 0.4, cor: '#a9a07f'},
		{nome: 'COR NOVA', um: extra * 0.3, cor: '#4a7cc4'},
		{nome: 'VERNIZ', um: extra * 0.3, cor: 'rgba(200,235,255,0.6)'},
	];
	let y = BASE_Y;
	const blocos: {y: number; h: number; cor: string; nome: string; novo: boolean}[] = [];
	camadasOrig.forEach((c, k) => {
		const h = c.um * K * suave(lin(t, fx.ini + 0.2 + 0.12 * k, fx.ini + 0.45 + 0.12 * k));
		y -= h;
		blocos.push({y, h, cor: c.cor, nome: c.nome, novo: false});
	});
	const topoOrig = y;
	camadasRep.forEach((c, k) => {
		const h = c.um * K * (rep ? suave(lin(t, rep.t + 0.15 * k, rep.t + 0.15 * k + 0.4)) : 0);
		y -= h;
		blocos.push({y, h, cor: c.cor, nome: c.nome, novo: true});
	});
	const topo = y;
	// ponteiro: escala 0 a 400 mícrons em 240 graus
	const ang = -210 + (240 * Math.min(valor, 400)) / 400;
	const GX = 790;
	const GY = 500;
	const GR = 120;
	const arco = (a0: number, a1: number, r: number) => {
		const p = (a: number) => [GX + r * Math.cos((a * Math.PI) / 180), GY + r * Math.sin((a * Math.PI) / 180)];
		const [x0, y0] = p(a0);
		const [x1, y1] = p(a1);
		return `M ${x0} ${y0} A ${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
	};
	const zona = (um0: number, um1: number) => arco(-210 + (240 * um0) / 400, -210 + (240 * um1) / 400, GR);
	const pulso = rep ? Math.max(0, 1 - lin(t, rep.t + 0.9, rep.t + 1.5)) * (t >= rep.t + 0.9 ? 1 : 0) : 0;
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(450), opacity: clamp01(sp * 2)}} />
			<Rotulo e={e} t0={fx.ini} />
			<AbsoluteFill style={{opacity: clamp01(sp * 3), transform: `scale(${0.86 + 0.14 * sp})`, transformOrigin: '540px 450px'}}>
				<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
					{/* chapa da lataria */}
					<rect x={X0} y={BASE_Y} width={X1 - X0} height={46} rx={4} fill="#5a5f6a" stroke={BRANCO} strokeWidth={2} />
					<text x={(X0 + X1) / 2} y={BASE_Y + 32} textAnchor="middle" fontFamily={ARCHIVO} fontSize={24} fill="#fff" opacity={0.85}>CHAPA</text>
					{/* camadas de tinta */}
					{blocos.map((b, k) =>
						b.h > 0.5 ? (
							<g key={k}>
								<rect x={X0} y={b.y} width={X1 - X0} height={b.h} fill={b.cor} stroke="rgba(0,0,0,0.35)" strokeWidth={1} />
							</g>
						) : null,
					)}
					{/* chaves ORIGINAL / REPINTURA do lado */}
					<path d={`M ${X1 + 12} ${BASE_Y} L ${X1 + 26} ${BASE_Y} L ${X1 + 26} ${topoOrig} L ${X1 + 12} ${topoOrig}`} fill="none" stroke={VERDE} strokeWidth={5} opacity={pOrig} />
					<text x={X0 + 16} y={(BASE_Y + topoOrig) / 2 + 12} fontFamily={ARCHIVO} fontSize={34} fill="#fff" opacity={pOrig} style={{textShadow: '0 2px 6px #000'}}>{`ORIGINAL ${fx.orig.valor}`}</text>
					{rep && pRep > 0 && (
						<path d={`M ${X1 + 12} ${topoOrig - 2} L ${X1 + 26} ${topoOrig - 2} L ${X1 + 26} ${topo} L ${X1 + 12} ${topo}`} fill="none" stroke={VERMELHO} strokeWidth={5} opacity={pRep} />
					)}
					{rep && pRep > 0.3 && (
						<text x={X0 + 16} y={(topoOrig + topo) / 2 + 12} fontFamily={ARCHIVO} fontSize={34} fill="#fff" opacity={pRep} style={{textShadow: '0 2px 6px #000'}}>REPINTURA</text>
					)}
					{/* sonda encostando no topo da tinta, com o cabo até o aparelho */}
					<path d={`M ${(X0 + X1) / 2 + 60} ${topo - 64} C ${(X0 + X1) / 2 + 80} ${topo - 190} ${GX - 220} ${GY + 180} ${GX - 150} ${GY + 150}`} fill="none" stroke="#2c2733" strokeWidth={9} strokeLinecap="round" />
					<rect x={(X0 + X1) / 2 + 40} y={topo - 70} width={40} height={66} rx={10} fill="#2c2733" stroke={BRANCO} strokeWidth={2.5} />
					<rect x={(X0 + X1) / 2 + 52} y={topo - 6} width={16} height={6} rx={2} fill={cor} />
					{/* aparelho (medidor) */}
					<rect x={GX - 175} y={GY - 205} width={350} height={390} rx={36} fill="rgba(18,14,24,0.95)" stroke={BRANCO} strokeWidth={3} />
					<path d={zona(0, 200)} stroke={VERDE} strokeWidth={16} fill="none" opacity={0.85} />
					<path d={zona(200, 250)} stroke={AMARELO} strokeWidth={16} fill="none" opacity={0.85} />
					<path d={zona(250, 400)} stroke={VERMELHO} strokeWidth={16} fill="none" opacity={0.85} />
					<line
						x1={GX}
						y1={GY}
						x2={GX + (GR - 18) * Math.cos((ang * Math.PI) / 180)}
						y2={GY + (GR - 18) * Math.sin((ang * Math.PI) / 180)}
						stroke="#fff"
						strokeWidth={7}
						strokeLinecap="round"
						style={{filter: `drop-shadow(0 0 6px ${cor})`}}
					/>
					<circle cx={GX} cy={GY} r={12} fill="#fff" />
					{/* visor digital */}
					<rect x={GX - 130} y={GY - 185} width={260} height={92} rx={14} fill="#0b1410" stroke={cor} strokeWidth={3} />
					<text x={GX + 40} y={GY - 122} textAnchor="end" fontFamily={MONO} fontWeight={800} fontSize={62} fill={cor}>{valor}</text>
					<text x={GX + 52} y={GY - 122} fontFamily={MONO} fontWeight={800} fontSize={30} fill={cor} opacity={0.85}>µm</text>
					<text x={GX} y={GY + 160} textAnchor="middle" fontFamily={ARCHIVO} fontSize={24} fill="#fff" opacity={0.6}>ESPESSURA DA TINTA</text>
				</svg>
			</AbsoluteFill>
			{pOrig >= 1 && !ruim && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 672, display: 'flex', justifyContent: 'center'}}>
					<Pilula texto={`✓ ${fx.orig.texto}`} t0={fx.orig.t + 0.8} tam={32} cor={VERDE} />
				</div>
			)}
			{ruim && rep && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 672, display: 'flex', justifyContent: 'center'}}>
					<Pilula texto={`✕ ${rep.texto}`} t0={rep.t + 0.45} tam={32} cor={VERMELHO} />
				</div>
			)}
			<Clarao forca={0.35 * pulso} cor="255,60,40" y={450} />
		</Cena>
	);
};

// ================================================================ CÂMBIO DE DUPLA EMBREAGEM x MANUAL
const tempoDupla = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	return {
		ini,
		trocas: Math.max(2, Math.min(5, Math.round(num(e.trocas, 4)))),
		res: e.resultado ? {t: tOpc(e.resultado.idx), texto: String(e.resultado.texto ?? '')} : null,
		fim: tfim(e.fim_idx),
	};
};
const CORRIDA = 2.6; // segundos de corrida (o de dupla embreagem)
const PARADA = 0.32; // cada troca do manual na tela (exagerado de propósito, para dar para ver)

export const sonsDupla = (e: Bruto): Som[] => {
	const fx = tempoDupla(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}, {t: fx.ini + 0.35, nome: 'riser', vol: 0.14}];
	const largada = fx.ini + 0.4;
	for (let k = 1; k < fx.trocas + 1; k++) s.push({t: largada + (CORRIDA * k) / (fx.trocas + 1) + PARADA * (k - 1), nome: 'clique', vol: 0.22});
	if (fx.res && fx.res.t < Infinity) s.push({t: fx.res.t, nome: 'sucesso', vol: 0.38});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

// força na roda de cada marcha: começa alta e cai até a troca; cada marcha seguinte é mais "baixa"
const forca = (g: number, u: number) => (1 - 0.13 * g) * (1 - 0.32 * u);

export const Dupla: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoDupla(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 14, stiffness: 150, mass: 0.7});
	const largada = fx.ini + 0.4;
	const G = fx.trocas + 1; // marchas
	const seg = CORRIDA / G; // tempo em cada marcha
	const s = Math.min(Math.max(0, t - largada), CORRIDA);
	// dupla embreagem: anda o tempo todo
	const sDupla = Math.min(s, CORRIDA);
	// manual: para PARADA a cada troca
	const estadoManual = () => {
		let rest = s;
		for (let g = 0; g < G; g++) {
			if (rest <= seg) return {anda: (g * seg + rest), g, parado: false};
			rest -= seg;
			if (g < G - 1) {
				if (rest <= PARADA) return {anda: (g + 1) * seg, g, parado: true};
				rest -= PARADA;
			}
		}
		return {anda: CORRIDA, g: G - 1, parado: false};
	};
	const man = estadoManual();
	const X0 = 110;
	const X1 = 960;
	const px = (ss: number) => X0 + ((X1 - X0) * ss) / CORRIDA;
	const pistas = [
		{nome: String(e.esq_rotulo ?? 'MANUAL'), y: 300, cor: CLARO, anda: man.anda, g: man.g, parado: man.parado, manual: true},
		{nome: String(e.dir_rotulo ?? 'DUPLA EMBREAGEM'), y: 500, cor: VERDE, anda: sDupla, g: Math.min(G - 1, Math.floor(sDupla / seg)), parado: false, manual: false},
	];
	const resOn = fx.res && t >= fx.res.t;
	// gráfico da força: pontos até onde o carrinho já andou (o manual desenha a queda a zero em cada troca)
	const grafico = (manual: boolean, ate: number, y0: number) => {
		const pts: string[] = [];
		const H = 70;
		for (let g = 0; g < G; g++) {
			const a = g * seg;
			if (a > ate) break;
			const b = Math.min((g + 1) * seg, ate);
			for (let k = 0; k <= 12; k++) {
				const ss = a + ((b - a) * k) / 12;
				pts.push(`${px(ss).toFixed(1)} ${(y0 - H * forca(g, (ss - a) / seg)).toFixed(1)}`);
			}
			if (manual && b >= (g + 1) * seg && g < G - 1) {
				pts.push(`${px(b).toFixed(1)} ${y0}`); // cai a zero na troca
			}
		}
		return pts.length ? 'M ' + pts.join(' L ') : '';
	};
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(450), opacity: clamp01(sp * 2)}} />
			<Rotulo e={e} t0={fx.ini} />
			<AbsoluteFill style={{opacity: clamp01(sp * 3), transform: `scale(${0.86 + 0.14 * sp})`, transformOrigin: '540px 450px'}}>
				<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
					{/* no fim: a distância que o manual ficou para trás */}
					{s >= CORRIDA && (
						<g opacity={lin(t, largada + CORRIDA, largada + CORRIDA + 0.3)}>
							<line x1={px(man.anda) + 50} y1={334} x2={X1 + 12} y2={334} stroke={VERMELHO} strokeWidth={6} strokeLinecap="round" />
							<text x={(px(man.anda) + X1) / 2 + 30} y={378} textAnchor="middle" fontFamily={MONO} fontWeight={800} fontSize={30} fill={VERMELHO}>FICOU PARA TRÁS</text>
						</g>
					)}
					{/* linha de chegada */}
					<line x1={X1 + 18} y1={250} x2={X1 + 18} y2={640} stroke="#fff" strokeWidth={4} strokeDasharray="10 8" opacity={0.7} />
					{pistas.map((p) => {
						const base = p.y + 110;
						const xc = px(p.anda);
						return (
							<g key={p.nome}>
								<text x={X0} y={p.y - 10} fontFamily={ARCHIVO} fontSize={34} fill={p.cor}>{p.nome}</text>
								{/* pista */}
								<line x1={X0} y1={p.y + 30} x2={X1 + 18} y2={p.y + 30} stroke="rgba(255,255,255,0.18)" strokeWidth={3} />
								{/* gráfico da força */}
								<line x1={X0} y1={base} x2={X1} y2={base} stroke="rgba(255,255,255,0.15)" strokeWidth={2} />
								<path d={grafico(p.manual, p.anda, base)} fill="none" stroke={p.cor} strokeWidth={5} strokeLinejoin="round" style={{filter: `drop-shadow(0 0 6px ${p.cor})`}} />
								{/* carrinho com a marcha engatada */}
								<g transform={`translate(${xc - 46}, ${p.y + 4})`}>
									<rect x={0} y={0} width={92} height={36} rx={14} fill={p.parado ? 'rgba(255,59,48,0.9)' : p.cor} />
									<circle cx={22} cy={38} r={9} fill="#151018" stroke="#fff" strokeWidth={2} />
									<circle cx={70} cy={38} r={9} fill="#151018" stroke="#fff" strokeWidth={2} />
									<text x={46} y={27} textAnchor="middle" fontFamily={MONO} fontWeight={800} fontSize={24} fill="#120c18">{`${p.g + 1}ª`}</text>
								</g>
								{p.parado && (
									<text x={xc + 58} y={p.y + 32} fontFamily={MONO} fontWeight={800} fontSize={30} fill={VERMELHO}>
										{String(e.tempo_troca ?? '0,2 s')}
									</text>
								)}
							</g>
						);
					})}
				</svg>
			</AbsoluteFill>
			{resOn && fx.res && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 672, display: 'flex', justifyContent: 'center'}}>
					<Pilula texto={fx.res.texto} t0={fx.res.t} tam={32} cor={VERDE} />
				</div>
			)}
		</Cena>
	);
};

// ================================================================ BATERIA DESCARREGANDO
const tempoBateria = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	const modulos = (Array.isArray(e.modulos) && e.modulos.length ? e.modulos : ['RÉ', 'MULTIMÍDIA', 'SENSORES', 'PARTIDA'])
		.slice(0, 5)
		.map((m: unknown) => String(m));
	return {
		ini,
		cai: e.cai_idx !== undefined ? ta(e.cai_idx) : ini + 0.5,
		modulos,
		carrega: e.carrega ? {t: tOpc(e.carrega.idx), texto: String(e.carrega.texto ?? 'MANTENEDOR')} : null,
		fim: tfim(e.fim_idx),
	};
};
const QUEDA = 2.6; // segundos de 12,7 V até 10,8 V

export const sonsBateria = (e: Bruto): Som[] => {
	const fx = tempoBateria(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	fx.modulos.forEach((_: string, k: number) => s.push({t: fx.cai + (QUEDA * (k + 1)) / (fx.modulos.length + 1), nome: 'tick_b', vol: 0.22}));
	if (fx.carrega && fx.carrega.t < Infinity) s.push({t: fx.carrega.t, nome: 'carga', vol: 0.3}, {t: fx.carrega.t + 0.9, nome: 'sucesso', vol: 0.32});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

export const Bateria: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoBateria(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 14, stiffness: 150, mass: 0.7});
	const ch = fx.carrega;
	const pQueda = lin(t, fx.cai, fx.cai + QUEDA);
	const pCarga = ch ? suave(lin(t, ch.t + 0.35, ch.t + 1.3)) : 0;
	const volts = 12.7 - 1.9 * pQueda + 1.9 * pQueda * pCarga;
	const nivel = clamp01((volts - 10.8) / 1.9);
	const cor = nivel > 0.6 ? VERDE : nivel > 0.3 ? AMARELO : VERMELHO;
	const n = fx.modulos.length;
	// módulo k apaga quando a queda passa de (k+1)/(n+1); pisca 0,35 s antes
	const estado = (k: number) => {
		const limite = (k + 1) / (n + 1);
		if (ch && pCarga > 0) return pCarga >= (k + 1) / (n + 1) ? 'on' : pQueda >= limite ? 'off' : 'on';
		if (pQueda >= limite) return 'off';
		if (pQueda >= limite - 0.35 / QUEDA) return Math.floor(t * 12) % 2 ? 'on' : 'pisca';
		return 'on';
	};
	// bateria (SVG)
	const BX = 110;
	const BY = 300;
	const BW = 360;
	const BH = 300;
	const plugX = ch ? BX - 160 + 120 * suave(lin(t, ch.t, ch.t + 0.35)) : -999;
	const pulsoVermelho = !pCarga && nivel < 0.3 ? 0.5 + 0.5 * Math.sin(t * 10) : 0;
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(450), opacity: clamp01(sp * 2)}} />
			<Rotulo e={e} t0={fx.ini} />
			<AbsoluteFill style={{opacity: clamp01(sp * 3), transform: `scale(${0.86 + 0.14 * sp})`, transformOrigin: '540px 450px'}}>
				<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
					{/* polos */}
					<rect x={BX + 50} y={BY - 34} width={56} height={34} rx={6} fill="#c9c3d3" />
					<rect x={BX + BW - 106} y={BY - 34} width={56} height={34} rx={6} fill="#c9c3d3" />
					<text x={BX + 78} y={BY - 44} textAnchor="middle" fontFamily={MONO} fontWeight={800} fontSize={34} fill={VERMELHO}>+</text>
					<text x={BX + BW - 78} y={BY - 44} textAnchor="middle" fontFamily={MONO} fontWeight={800} fontSize={34} fill="#9ab">−</text>
					{/* corpo */}
					<rect x={BX} y={BY} width={BW} height={BH} rx={26} fill="rgba(18,14,24,0.95)" stroke={cor} strokeWidth={5} style={{filter: `drop-shadow(0 0 ${8 + 18 * pulsoVermelho}px ${cor})`}} />
					{/* nível de carga */}
					<rect x={BX + 18} y={BY + 18 + (BH - 36) * (1 - nivel)} width={BW - 36} height={(BH - 36) * nivel} rx={14} fill={cor} opacity={0.75} />
					{/* visor da voltagem */}
					<rect x={BX + 60} y={BY + BH / 2 - 52} width={BW - 120} height={104} rx={16} fill="rgba(6,6,10,0.85)" />
					<text x={BX + BW / 2} y={BY + BH / 2 + 22} textAnchor="middle" fontFamily={MONO} fontWeight={800} fontSize={66} fill={cor}>
						{`${volts.toFixed(1).replace('.', ',')} V`}
					</text>
					{/* carregador (mantenedor) encaixando no polo positivo */}
					{ch && t >= ch.t && (
						<g>
							<path d={`M ${plugX - 200} ${BY - 120} L ${plugX} ${BY - 120} L ${BX + 78} ${BY - 40}`} fill="none" stroke="#2c2733" strokeWidth={10} strokeLinecap="round" />
							<rect x={plugX - 60} y={BY - 150} width={70} height={60} rx={10} fill={LARANJA} />
							<text x={plugX - 25} y={BY - 110} textAnchor="middle" fontFamily={MONO} fontWeight={800} fontSize={30} fill="#120c18">⚡</text>
						</g>
					)}
				</svg>
			</AbsoluteFill>
			{/* módulos do carro */}
			<div style={{position: 'absolute', left: 560, top: 262, width: 440, opacity: clamp01((t - fx.ini - 0.25) * 3)}}>
				{fx.modulos.map((m: string, k: number) => {
					const st = estado(k);
					const on = st === 'on';
					const c = on ? VERDE : st === 'pisca' ? AMARELO : VERMELHO;
					return (
						<div
							key={m + k}
							style={{
								display: 'flex',
								alignItems: 'center',
								gap: 18,
								height: 70,
								marginBottom: 12,
								padding: '0 22px',
								borderRadius: 16,
								background: 'rgba(20,16,28,0.9)',
								border: `3px solid ${on ? 'rgba(61,220,132,0.6)' : c}`,
								opacity: st === 'off' ? 0.75 : 1,
							}}
						>
							<div style={{width: 22, height: 22, borderRadius: 11, background: c, boxShadow: on ? `0 0 12px ${c}` : undefined}} />
							<div style={{flex: 1, fontFamily: ARCHIVO, fontSize: 32, color: st === 'off' ? 'rgba(255,255,255,0.45)' : '#fff', textDecoration: st === 'off' ? 'line-through' : undefined}}>{m}</div>
							<div style={{fontFamily: MONO, fontWeight: 800, fontSize: 26, color: c}}>{on ? 'OK' : st === 'pisca' ? '!' : '✕'}</div>
						</div>
					);
				})}
			</div>
			{ch && pCarga > 0.2 && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 672, display: 'flex', justifyContent: 'center'}}>
					<Pilula texto={`⚡ ${ch.texto}`} t0={ch.t + 0.4} tam={32} cor={VERDE} />
				</div>
			)}
			<Clarao forca={0.22 * pulsoVermelho * (1 - pCarga)} cor="255,60,40" y={450} />
		</Cena>
	);
};
