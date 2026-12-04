import React from 'react';
import {AbsoluteFill, random, useCurrentFrame} from 'remotion';
import {ARCHIVO, MONO} from '../fontes';
import {Bruto, clamp01, FPS, lin as linBase, mola, saiRapido, Som, suave, ta, tfim, tremida} from '../tempo';
import {Cena, Clarao, Estrelas, Pilula} from './Comum';

// EFEITOS NOVOS DE CARRO (22/10/2026, episódio do Flow com Rubens Barrichello e Ricardinho). Pedido dele: "seja
// criativo para fazer novos efeitos em vez de ficar usando os mesmos" e "não faça efeitos que não têm a ver com o
// assunto". Ele aprovou os 7 (lista no chat de 22/10/2026). Destaque LARANJA, lado aprovado VERDE e sempre à DIREITA,
// número só se a pessoa DISSE. Área: x 40-1040, conteúdo entre y~180 e ~715 (o app diminui para 0,66).
//   pneu          -> pneu na lâmina d'água: de lado (murcho / cheio / aquaplanagem) ou de frente (largo x estreito)
//   etiqueta      -> etiqueta do pneu (A até E, igual à da geladeira) com a seta parando na nota
//   ultrapassagem -> estrada vista de cima: colado no caminhão x com distância; ou a seta do caminhão + carro vindo
//   faixas        -> carro lento na faixa da esquerda e a fila crescendo atrás; vai para a direita e a fila anda
//   suspensao     -> Fiorino de lado: traseira empinada vazia; a carga cai e ela fica nivelada
//   volta         -> traçado da pista com o carrinho dando voltas e o tempo caindo ("-0,5 s"), contador de voltas
//   baliza        -> vaga vista de cima: o carrinho entra de ré entre dois carros; um cone cai
// 23/10/2026: campo opcional que não veio (Infinity) dava NaN e o desenho sumia (pneu do corte 3 sem a roda)
const lin = (t: number, a: number, b: number) => (Number.isFinite(a) && Number.isFinite(b) ? linBase(t, a, b) : 0);
const LARANJA = '#ff8a3d';
const CLARO = '#ffb27a';
const VERMELHO = '#ff3b30';
const VERM = '255,59,48';
const VERDE = '#34d36b';
const VERDE_RGB = '52,211,107';
const AGUA = 'rgba(80,160,255,0.75)';

const fimDe = (e: Bruto) => tfim(e.fim_idx);
const tOpc = (i: number | undefined) => (i === undefined || i === null ? Infinity : ta(i));
const cabe = (texto: string, largura: number, max: number) => Math.min(max, largura / (Math.max(1, texto.length) * 0.78));
const fundoEscuro = (y = 455, rx = 580, ry = 340) =>
	`radial-gradient(ellipse ${rx}px ${ry}px at 50% ${y}px, rgba(6,6,10,0.7) 0%, rgba(6,6,10,0.36) 65%, rgba(6,6,10,0) 100%)`;

// texto grande que entra com "pulo"
const Texto: React.FC<{texto: string; t0: number; y: number; cor?: string; tam?: number; largura?: number; x?: number; treme?: boolean}> = ({texto, t0, y, cor = LARANJA, tam = 60, largura = 940, x = 540, treme = false}) => {
	const t = useCurrentFrame() / FPS;
	if (t < t0 || !texto) return null;
	const sp = mola(t, t0, {damping: 12, stiffness: 190, mass: 0.6});
	const tr = treme ? tremida(t, t0, 10) : {x: 0, y: 0};
	// texto com \n = em linhas (letra maior: o tamanho vem da linha mais comprida)
	const maior = texto.split('\n').reduce((a, b) => (b.length > a.length ? b : a), '');
	const fonte = cabe(maior, largura, tam);
	return (
		<div
			style={{
				position: 'absolute',
				left: x - largura / 2 + tr.x,
				width: largura,
				top: y + tr.y,
				textAlign: 'center',
				fontFamily: ARCHIVO,
				fontSize: fonte,
				lineHeight: 1.05,
				color: cor,
				textShadow: `0 4px 14px rgba(0,0,0,0.9), 0 0 26px ${cor}66`,
				whiteSpace: 'pre-line',
				opacity: clamp01(sp * 2.5),
				transform: `scale(${0.55 + 0.45 * sp})`,
			}}
		>
			{texto}
		</div>
	);
};

const Marca: React.FC<{ok: boolean; x: number; y: number; t0: number; tam?: number}> = ({ok, x, y, t0, tam = 70}) => {
	const t = useCurrentFrame() / FPS;
	if (t < t0) return null;
	const sp = mola(t, t0, {damping: 11, stiffness: 220, mass: 0.5});
	return (
		<div
			style={{
				position: 'absolute',
				left: x - tam / 2,
				top: y - tam / 2,
				width: tam,
				height: tam,
				borderRadius: tam,
				background: ok ? VERDE : VERMELHO,
				boxShadow: `0 0 30px ${ok ? `rgba(${VERDE_RGB},0.9)` : `rgba(${VERM},0.8)`}`,
				display: 'flex',
				alignItems: 'center',
				justifyContent: 'center',
				fontFamily: ARCHIVO,
				fontSize: tam * 0.62,
				color: '#fff',
				transform: `scale(${sp})`,
			}}
		>
			{ok ? '✓' : '✗'}
		</div>
	);
};

// carrinho visto de cima (frente para cima). cor do corpo, "pisca" = 0..1 aceso (esq/dir)
const CarroCima: React.FC<{x: number; y: number; w?: number; cor?: string; giro?: number; piscaEsq?: number; piscaDir?: number; opac?: number}> = ({x, y, w = 70, cor = CLARO, giro = 0, piscaEsq = 0, piscaDir = 0, opac = 1}) => {
	const h = w * 1.75;
	const luz = (on: number, lx: number, ly: number) =>
		on > 0 ? <circle cx={lx} cy={ly} r={w * 0.13} fill="#ffb000" style={{filter: `drop-shadow(0 0 ${10 * on}px #ffb000)`}} opacity={on} /> : null;
	return (
		<svg width={w + 40} height={h + 40} viewBox={`${-20} ${-20} ${w + 40} ${h + 40}`} style={{position: 'absolute', left: x - w / 2 - 20, top: y - h / 2 - 20, transform: `rotate(${giro}deg)`, opacity: opac, overflow: 'visible'}}>
			<rect x={0} y={0} width={w} height={h} rx={w * 0.28} fill={cor} stroke="rgba(0,0,0,0.55)" strokeWidth={3} />
			<rect x={w * 0.14} y={h * 0.2} width={w * 0.72} height={h * 0.2} rx={w * 0.1} fill="rgba(20,30,45,0.85)" />
			<rect x={w * 0.16} y={h * 0.66} width={w * 0.68} height={h * 0.14} rx={w * 0.08} fill="rgba(20,30,45,0.75)" />
			{luz(piscaEsq, w * 0.1, h * 0.05)}
			{luz(piscaEsq, w * 0.1, h * 0.95)}
			{luz(piscaDir, w * 0.9, h * 0.05)}
			{luz(piscaDir, w * 0.9, h * 0.95)}
		</svg>
	);
};

// caminhão visto de cima (cavalo + baú), frente para cima
const CaminhaoCima: React.FC<{x: number; y: number; w?: number; piscaEsq?: number}> = ({x, y, w = 92, piscaEsq = 0}) => {
	const h = w * 3.1;
	return (
		<svg width={w + 40} height={h + 40} viewBox={`-20 -20 ${w + 40} ${h + 40}`} style={{position: 'absolute', left: x - w / 2 - 20, top: y - h / 2 - 20, overflow: 'visible'}}>
			<rect x={w * 0.06} y={0} width={w * 0.88} height={h * 0.2} rx={w * 0.16} fill="#d9dde3" stroke="rgba(0,0,0,0.5)" strokeWidth={3} />
			<rect x={w * 0.16} y={h * 0.03} width={w * 0.68} height={h * 0.07} rx={6} fill="rgba(20,30,45,0.85)" />
			<rect x={0} y={h * 0.23} width={w} height={h * 0.77} rx={10} fill="#8b93a1" stroke="rgba(0,0,0,0.5)" strokeWidth={3} />
			{[0.38, 0.55, 0.72, 0.89].map((k) => (
				<line key={k} x1={6} x2={w - 6} y1={h * k} y2={h * k} stroke="rgba(0,0,0,0.25)" strokeWidth={3} />
			))}
			{piscaEsq > 0 && (
				<>
					<circle cx={w * 0.08} cy={h * 0.03} r={w * 0.12} fill="#ffb000" opacity={piscaEsq} style={{filter: 'drop-shadow(0 0 14px #ffb000)'}} />
					<circle cx={w * 0.04} cy={h * 0.98} r={w * 0.12} fill="#ffb000" opacity={piscaEsq} style={{filter: 'drop-shadow(0 0 14px #ffb000)'}} />
				</>
			)}
		</svg>
	);
};

// pista vista de cima (vertical), com as faixas pontilhadas descendo (andando para frente)
const Estrada: React.FC<{x0: number; x1: number; y0: number; y1: number; anda: number; meio?: 'pontilhada' | 'dupla'}> = ({x0, x1, y0, y1, anda, meio = 'pontilhada'}) => {
	const cx = (x0 + x1) / 2;
	const passo = 70;
	const off = (anda * passo) % passo;
	const n = Math.ceil((y1 - y0) / passo) + 2;
	return (
		<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
			<defs>
				<clipPath id={`est${x0}`}>
					<rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} rx={22} />
				</clipPath>
			</defs>
			<rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} rx={22} fill="#26242b" stroke="rgba(255,255,255,0.25)" strokeWidth={3} />
			<g clipPath={`url(#est${x0})`}>
				<line x1={x0 + 10} x2={x0 + 10} y1={y0} y2={y1} stroke="rgba(255,255,255,0.75)" strokeWidth={5} />
				<line x1={x1 - 10} x2={x1 - 10} y1={y0} y2={y1} stroke="rgba(255,255,255,0.75)" strokeWidth={5} />
				{Array.from({length: n}, (_, k) => {
					const y = y0 - passo + k * passo + off;
					return <rect key={k} x={cx - 4} y={y} width={8} height={36} rx={3} fill={meio === 'dupla' ? '#ffcc33' : 'rgba(255,255,255,0.85)'} />;
				})}
			</g>
		</svg>
	);
};

// ================================================================ PNEU NA ÁGUA
const tempoPneu = (e: Bruto) => ({
	ini: ta(e.idx) - 0.05,
	murcho: tOpc(e.murcho?.idx),
	cheio: tOpc(e.cheio?.idx),
	aqua: tOpc(e.aquaplana_idx),
	fim: fimDe(e),
});

export const sonsPneu = (e: Bruto): Som[] => {
	const fx = tempoPneu(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.35}, {t: fx.ini + 0.25, nome: 'swish', vol: 0.3}];
	if (fx.murcho < Infinity) s.push({t: fx.murcho, nome: 'vapor', vol: 0.35});
	if (fx.cheio < Infinity) s.push({t: fx.cheio, nome: 'estica', vol: 0.35}, {t: fx.cheio + 0.3, nome: 'ding', vol: 0.3});
	if (fx.aqua < Infinity) s.push({t: fx.aqua, nome: 'deslize', vol: 0.4}, {t: fx.aqua + 0.35, nome: 'impacto_leve', vol: 0.4});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.25});
	return s;
};

// pneu de lado (roda girando), centro (cx, cy), raio R, "murcho" 0..1 achata embaixo
const PneuLado: React.FC<{cx: number; cy: number; R: number; giro: number; murcho: number; cor: string}> = ({cx, cy, R, giro, murcho, cor}) => {
	const rx = R * (1 + 0.07 * murcho);
	const ry = R * (1 - 0.09 * murcho);
	return (
		<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
			<ellipse cx={cx} cy={cy + R - ry} rx={rx} ry={ry} fill="#17161b" stroke={cor} strokeWidth={5} />
			{/* gomos da banda de rodagem girando */}
			{Array.from({length: 28}, (_, k) => {
				const a = ((k / 28) * 360 + giro) * (Math.PI / 180);
				const x1 = cx + Math.cos(a) * rx * 0.88;
				const y1 = cy + R - ry + Math.sin(a) * ry * 0.88;
				const x2 = cx + Math.cos(a) * rx * 0.99;
				const y2 = cy + R - ry + Math.sin(a) * ry * 0.99;
				return <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(255,255,255,0.28)" strokeWidth={6} strokeLinecap="round" />;
			})}
			<circle cx={cx} cy={cy + R - ry} r={R * 0.58} fill="#3a3a44" stroke="rgba(255,255,255,0.55)" strokeWidth={4} />
			{Array.from({length: 5}, (_, k) => {
				const a = ((k / 5) * 360 + giro) * (Math.PI / 180);
				return <line key={k} x1={cx} y1={cy + R - ry} x2={cx + Math.cos(a) * R * 0.52} y2={cy + R - ry + Math.sin(a) * R * 0.52} stroke="rgba(255,255,255,0.7)" strokeWidth={14} strokeLinecap="round" />;
			})}
			<circle cx={cx} cy={cy + R - ry} r={R * 0.12} fill="#ddd" />
		</svg>
	);
};

export const Pneu: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoPneu(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 13, stiffness: 150, mass: 0.7});
	const aq = saiRapido(lin(t, fx.aqua, fx.aqua + 0.7));
	const CHAO = 605;
	const LAMINA = 22;
	const ondas = (x0: number, x1: number, y: number, h: number) => {
		const pts: string[] = [];
		for (let x = x0; x <= x1; x += 20) pts.push(`${x},${y - h + Math.sin(x / 38 + t * 9) * 4}`);
		return `M${x0},${y} L${pts.join(' L')} L${x1},${y} Z`;
	};
	if (e.modo === 'comparar') {
		// de FRENTE: largo (esquerda, flutua) x estreito (direita, corta a água) -> o certo fica à direita, verde
		const lados = [
			{cx: 300, w: 250, rot: (e.esq_rotulo as string) ?? 'PNEU LARGO', res: (e.esq_resultado as string) ?? 'FLUTUA NA ÁGUA', ok: false},
			{cx: 780, w: 120, rot: (e.dir_rotulo as string) ?? 'PNEU ESTREITO', res: (e.dir_resultado as string) ?? 'CORTA A ÁGUA', ok: true},
		];
		return (
			<Cena ini={fx.ini} fim={fx.fim}>
				<AbsoluteFill style={{background: fundoEscuro(), opacity: clamp01(sp * 2)}} />
				<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0, opacity: clamp01(sp * 3)}}>
					<rect x={60} y={CHAO} width={960} height={60} rx={10} fill="#2a282f" />
					<path d={ondas(60, 1020, CHAO, LAMINA)} fill={AGUA} />
				</svg>
				{lados.map((l, k) => {
					const sobe = l.ok ? 0 : aq * 30;
					const H = 300;
					const y = CHAO - H - sobe + 6;
					const cor = aq > 0 ? (l.ok ? VERDE : VERMELHO) : '#fff';
					return (
						<React.Fragment key={k}>
							<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0, opacity: clamp01(sp * 3)}}>
								{/* água entrando embaixo do largo */}
								{!l.ok && aq > 0 && <rect x={l.cx - l.w / 2 - 10} y={CHAO - LAMINA - sobe} width={l.w + 20} height={LAMINA + sobe} rx={8} fill={AGUA} />}
								<rect x={l.cx - l.w / 2} y={y} width={l.w} height={H} rx={l.w * 0.22} fill="#17161b" stroke={cor} strokeWidth={5} />
								{/* sulcos */}
								{Array.from({length: l.ok ? 2 : 4}, (_, s) => {
									const n = l.ok ? 2 : 4;
									const gx = l.cx - l.w / 2 + ((s + 1) * l.w) / (n + 1);
									return <rect key={s} x={gx - 5} y={y + 18} width={10} height={H - 36} rx={5} fill="rgba(255,255,255,0.18)" />;
								})}
							</svg>
							{/* respingos saindo pelos lados do estreito (escoa) */}
							{l.ok &&
								Array.from({length: 10}, (_, s) => {
									const f = ((t - fx.ini) * 1.6 + random(`pe${s}`)) % 1;
									const lado = s % 2 ? 1 : -1;
									return <div key={s} style={{position: 'absolute', left: l.cx + lado * (l.w / 2 + 10 + f * 120), top: CHAO - 20 - Math.sin(f * Math.PI) * 90, width: 12, height: 12, borderRadius: 6, background: 'rgba(170,215,255,0.95)', opacity: (1 - f) * clamp01(sp * 2)}} />;
								})}
							<Texto texto={l.rot} t0={fx.ini + 0.15 + k * 0.15} y={190} x={l.cx} largura={460} tam={44} cor="#fff" />
							{aq > 0 && <Texto texto={l.res} t0={fx.aqua + 0.2 + k * 0.25} y={CHAO + 2} x={l.cx} largura={460} tam={40} cor={l.ok ? VERDE : VERMELHO} />}
							{aq > 0 && <Marca ok={l.ok} x={l.cx + l.w / 2 + 50} y={y + 40} t0={fx.aqua + 0.3 + k * 0.25} />}
						</React.Fragment>
					);
				})}
				<Clarao forca={0.25 * (1 - lin(t, fx.aqua, fx.aqua + 0.35)) * (t >= fx.aqua ? 1 : 0)} cor="80,160,255" y={500} />
			</Cena>
		);
	}
	// DE LADO: roda girando na lâmina d'água; murcho achata; aquaplanagem = cunha d'água entra e o pneu sobe
	const murcho = t >= fx.cheio ? 1 - suave(lin(t, fx.cheio, fx.cheio + 0.6)) : suave(lin(t, fx.murcho, fx.murcho + 0.6));
	const R = 182;
	const sobe = aq * 30;
	const cx = 440;
	const cy = CHAO - LAMINA * 0.3 - 2 * R - sobe + R;
	const giro = (t - fx.ini) * 540 * (1 + aq * 0.6);
	const corPneu = aq > 0 ? VERMELHO : t >= fx.cheio ? VERDE : murcho > 0.3 ? '#ff7a6e' : 'rgba(255,255,255,0.75)';
	const jatos = (1 - murcho) * (1 - aq);
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(), opacity: clamp01(sp * 2)}} />
			<AbsoluteFill style={{opacity: clamp01(sp * 3), transform: `translateY(${(1 - sp) * 50}px)`}}>
				<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
					<rect x={60} y={CHAO} width={960} height={60} rx={10} fill="#2a282f" />
					{/* faixas do asfalto passando (o carro anda para a direita) */}
					{Array.from({length: 8}, (_, k) => {
						const x = 1020 - (((t - fx.ini) * 520 + k * 140) % 1000);
						return <rect key={k} x={x} y={CHAO + 26} width={70} height={8} rx={4} fill="rgba(255,255,255,0.35)" />;
					})}
					<path d={ondas(60, 1020, CHAO, LAMINA)} fill={AGUA} />
					{/* cunha de água na frente do pneu entrando por baixo */}
					{aq > 0 && <path d={`M ${cx + R * 1.15} ${CHAO - LAMINA} Q ${cx + R * 0.5} ${CHAO - LAMINA - 6} ${cx - R * 0.55 * aq} ${CHAO - sobe * 0.2} L ${cx - R * 0.55 * aq} ${CHAO} L ${cx + R * 1.15} ${CHAO} Z`} fill="rgba(90,170,255,0.9)" />}
				</svg>
				<PneuLado cx={cx} cy={cy} R={R} giro={giro} murcho={murcho} cor={corPneu} />
				{/* água saindo pelos sulcos, para trás e para cima (escoando) */}
				{Array.from({length: 16}, (_, k) => {
					const f = ((t - fx.ini) * 1.9 + random(`pj${k}`)) % 1;
					const x = cx - R * 0.6 - f * (220 + 80 * random(`px${k}`));
					const y = CHAO - 16 - Math.sin(f * Math.PI) * (110 + 60 * random(`py${k}`));
					return <div key={k} style={{position: 'absolute', left: x, top: y, width: 14, height: 14, borderRadius: 7, background: 'rgba(170,215,255,0.95)', opacity: (1 - f) * jatos}} />;
				})}
				{e.rotulo && t < fx.aqua && (
					<div style={{position: 'absolute', left: 0, width: 1080, top: 186, display: 'flex', justifyContent: 'center'}}>
						<Pilula texto={e.rotulo} t0={fx.ini + 0.1} tam={34} />
					</div>
				)}
				{/* pressão dita (ex.: "18 PSI" vermelho, depois "35 PSI" verde) */}
				{t >= fx.murcho && t < fx.cheio && t < fx.aqua && <Texto texto={e.murcho?.texto ?? 'PNEU MURCHO'} t0={fx.murcho} y={290} x={830} largura={380} tam={84} cor={VERMELHO} treme />}
				{t >= fx.cheio && <Texto texto={e.cheio?.texto ?? 'CALIBRADO'} t0={fx.cheio} y={290} x={830} largura={380} tam={84} cor={VERDE} />}
				{t >= fx.aqua && <Texto texto={(e.texto as string) ?? 'AQUAPLANAGEM'} t0={fx.aqua + 0.25} y={CHAO + 10} largura={940} tam={62} cor={VERMELHO} treme />}
			</AbsoluteFill>
			{t >= fx.cheio && <Estrelas t0={fx.cheio + 0.2} x={840} y={340} n={10} raio={200} cor="#7dffb0" />}
		</Cena>
	);
};

// ================================================================ ETIQUETA DO PNEU (A até E)
const LETRAS = ['A', 'B', 'C', 'D', 'E'];
const CORES_ETQ = ['#1fa34a', '#7cc242', '#f2d22e', '#f39a24', '#e5352b'];
const tempoEtq = (e: Bruto) => ({ini: ta(e.idx) - 0.05, nota: tOpc(e.nota_idx), geladeira: tOpc(e.geladeira_idx), fim: fimDe(e)});

export const sonsEtiqueta = (e: Bruto): Som[] => {
	const fx = tempoEtq(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.35}, {t: fx.ini + 0.2, nome: 'pagina', vol: 0.3}];
	for (let k = 0; k < 5; k++) s.push({t: fx.ini + 0.35 + k * 0.12, nome: k % 2 ? 'tick_b' : 'tick_a', vol: 0.2});
	if (fx.nota < Infinity) s.push({t: fx.nota, nome: 'deslize', vol: 0.3}, {t: fx.nota + 0.35, nome: 'impacto_leve', vol: 0.45});
	if (fx.geladeira < Infinity) s.push({t: fx.geladeira, nome: 'clique', vol: 0.35});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.25});
	return s;
};

export const Etiqueta: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoEtq(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 13, stiffness: 160, mass: 0.7});
	const nota = Math.max(0, LETRAS.indexOf(String(e.nota ?? 'A').toUpperCase()));
	const temGeladeira = fx.geladeira < Infinity;
	const X = temGeladeira ? 170 : 300;
	const W = 480;
	const Y = 185;
	const LIN = 72;
	const pn = saiRapido(lin(t, fx.nota, fx.nota + 0.45));
	const setaY = Y + 120 + (4 + 0.6) * LIN - pn * (4 - nota + 0.6) * LIN;
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(), opacity: clamp01(sp * 2)}} />
			<div
				style={{
					position: 'absolute',
					left: X,
					top: Y,
					width: W,
					height: 520,
					borderRadius: 26,
					background: '#f6f7f9',
					boxShadow: '0 40px 80px rgba(0,0,0,0.55)',
					opacity: clamp01(sp * 3),
					transform: `perspective(1400px) rotateX(${(1 - sp) * -50}deg) scale(${0.75 + 0.25 * sp})`,
					overflow: 'hidden',
				}}
			>
				<div style={{height: 96, background: '#1d4fa8', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18, color: '#fff', fontFamily: ARCHIVO, fontSize: cabe((e.titulo as string) ?? 'ADERÊNCIA NA CHUVA', 380, 40)}}>
					{/* nuvem com gotas */}
					<svg width={64} height={56} viewBox="0 0 64 56">
						<path d="M16 34 Q4 34 4 24 Q4 14 15 13 Q19 3 31 4 Q42 4 45 14 Q58 13 59 24 Q59 34 48 34 Z" fill="#fff" />
						{[18, 32, 46].map((x) => (
							<path key={x} d={`M${x} 40 l-4 10`} stroke="#9fd0ff" strokeWidth={5} strokeLinecap="round" />
						))}
					</svg>
					<span>{(e.titulo as string) ?? 'ADERÊNCIA NA CHUVA'}</span>
				</div>
				{LETRAS.map((l, k) => {
					const p = saiRapido(lin(t, fx.ini + 0.35 + k * 0.12, fx.ini + 0.6 + k * 0.12));
					const largura = 150 + k * 52;
					const escolhida = t >= fx.nota + 0.35 && k === nota;
					return (
						<div
							key={l}
							style={{
								position: 'absolute',
								left: 28,
								top: 120 + k * LIN,
								height: LIN - 14,
								width: largura * p,
								background: CORES_ETQ[k],
								clipPath: 'polygon(0 0, calc(100% - 30px) 0, 100% 50%, calc(100% - 30px) 100%, 0 100%)',
								display: 'flex',
								alignItems: 'center',
								paddingLeft: 18,
								fontFamily: ARCHIVO,
								fontSize: 40,
								color: '#fff',
								textShadow: '0 2px 6px rgba(0,0,0,0.35)',
								filter: escolhida ? 'brightness(1.15)' : undefined,
							}}
						>
							{p > 0.6 ? l : ''}
						</div>
					);
				})}
			</div>
			{/* a seta preta com a nota, subindo até a letra */}
			{t >= fx.nota && (
				<div style={{position: 'absolute', left: X + W - 150, top: setaY - Y + Y, width: 132, height: LIN - 10, background: '#121214', clipPath: 'polygon(30px 0, 100% 0, 100% 100%, 30px 100%, 0 50%)', display: 'flex', alignItems: 'center', justifyContent: 'center', paddingLeft: 20, fontFamily: ARCHIVO, fontSize: 44, color: '#fff', boxShadow: '0 10px 20px rgba(0,0,0,0.4)', transform: `scale(${t >= fx.nota + 0.35 ? 1 + 0.15 * (1 - lin(t, fx.nota + 0.35, fx.nota + 0.6)) : 1})`}}>
					{LETRAS[nota]}
				</div>
			)}
			{/* "igual à da geladeira" */}
			{temGeladeira && t >= fx.geladeira && (
				<>
					<div style={{position: 'absolute', left: 720, top: 240, opacity: clamp01((t - fx.geladeira) / 0.25), transform: `scale(${0.6 + 0.4 * mola(t, fx.geladeira)})`}}>
						<svg width={190} height={300} viewBox="0 0 190 300">
							<rect x={10} y={6} width={170} height={288} rx={20} fill="#e9edf2" stroke="#fff" strokeWidth={5} />
							<line x1={10} y1={110} x2={180} y2={110} stroke="#aab2bd" strokeWidth={5} />
							<rect x={150} y={36} width={12} height={50} rx={6} fill="#aab2bd" />
							<rect x={150} y={140} width={12} height={70} rx={6} fill="#aab2bd" />
							{CORES_ETQ.map((c, k) => (
								<rect key={c} x={36} y={140 + k * 22} width={40 + k * 14} height={16} rx={3} fill={c} />
							))}
						</svg>
					</div>
					<Texto texto={(e.geladeira_texto as string) ?? 'IGUAL GELADEIRA'} t0={fx.geladeira + 0.15} y={560} x={815} largura={330} tam={36} cor={CLARO} />
				</>
			)}
		</Cena>
	);
};

// ================================================================ ULTRAPASSAGEM (vista de cima)
const tempoUltra = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	return {
		ini,
		esq: e.esq?.idx !== undefined ? ta(e.esq.idx) : ini + 0.2,
		dir: e.dir?.idx !== undefined ? ta(e.dir.idx) : Infinity,
		seta: tOpc(e.seta_idx),
		vem: tOpc(e.vem_idx),
		fim: fimDe(e),
	};
};

export const sonsUltrapassagem = (e: Bruto): Som[] => {
	const fx = tempoUltra(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.35}];
	if (e.modo === 'seta') {
		if (fx.seta < Infinity) for (let k = 0; k < 6; k++) s.push({t: fx.seta + k * 0.5, nome: 'clique', vol: 0.25});
		if (fx.vem < Infinity) s.push({t: fx.vem, nome: 'whoosh', vol: 0.4});
		for (const x of (e.textos as Bruto[]) ?? []) s.push({t: ta(x.idx), nome: 'impacto_leve', vol: 0.35});
	} else {
		s.push({t: fx.esq + 0.5, nome: 'swish', vol: 0.25}, {t: fx.esq + 1.3, nome: 'swish', vol: 0.25});
		if (fx.dir < Infinity) s.push({t: fx.dir + 0.6, nome: 'whoosh', vol: 0.4}, {t: fx.dir + 2.0, nome: 'ding', vol: 0.35});
	}
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.25});
	return s;
};

// um lado do "colado x com distância": x da estrada, t0, colado?, retorna o desenho + quanto tempo ficou na contramão
const LadoUltra: React.FC<{t: number; t0: number; cx: number; colado: boolean; rot: string; res: string}> = ({t, t0, cx, colado, rot, res}) => {
	const L = 340;
	const Y0 = 236;
	const Y1 = 580;
	const faixaD = cx + L / 4;
	const faixaE = cx - L / 4;
	const q = t - t0;
	let carroX = faixaD;
	let carroY = colado ? 525 : 555;
	let contra = 0; // segundos na contramão
	if (colado) {
		// duas "tiradinhas" e volta, depois vai e demora para passar
		const tira = (a: number) => Math.sin(clamp01((q - a) / 0.7) * Math.PI) * 0.45;
		const ida = suave(lin(q, 1.7, 2.1));
		const passa = lin(q, 2.1, 4.6);
		const volta = suave(lin(q, 4.6, 5.0));
		carroX = faixaD + (faixaE - faixaD) * Math.min(1, tira(0.2) + tira(0.95) + ida - volta);
		carroY = 525 - passa * 240;
		contra = Math.max(0, Math.min(q, 4.8) - 1.7);
	} else {
		// fica longe, acelera ainda na faixa dele e passa rápido
		const acel = Math.pow(lin(q, 0.2, 1.4), 2);
		const ida = suave(lin(q, 1.1, 1.4));
		const passa = lin(q, 1.4, 2.3);
		const volta = suave(lin(q, 2.3, 2.6));
		carroX = faixaD + (faixaE - faixaD) * (ida - volta);
		carroY = 555 - acel * 55 - passa * 215;
		contra = Math.max(0, Math.min(q, 2.45) - 1.15);
	}
	const ok = !colado;
	const corCarro = colado ? '#ff7a6e' : '#7dffb0';
	const fimDaPassada = colado ? 5.0 : 2.6;
	const barra = clamp01(contra / 3.2);
	return (
		<>
			<Estrada x0={cx - L / 2} x1={cx + L / 2} y0={Y0} y1={Y1} anda={q * 2.2} />
			{/* caminhão e carro recortados dentro da estrada (não passam por cima do título) */}
			<div style={{position: 'absolute', left: cx - L / 2, top: Y0, width: L, height: Y1 - Y0, overflow: 'hidden', borderRadius: 22}}>
				<div style={{position: 'absolute', left: -(cx - L / 2), top: -Y0}}>
					<CaminhaoCima x={faixaD} y={385} w={70} />
					<CarroCima x={carroX} y={carroY} w={62} cor={corCarro} />
				</div>
			</div>
			<Texto texto={rot} t0={t0} y={180} x={cx} largura={480} tam={50} cor="#fff" />
			{/* barra "na contramão" */}
			<div style={{position: 'absolute', left: cx - 140, top: Y1 + 16, width: 280, height: 20, borderRadius: 10, background: 'rgba(255,255,255,0.12)'}}>
				<div style={{width: `${barra * 100}%`, height: '100%', borderRadius: 10, background: ok ? VERDE : VERMELHO, boxShadow: `0 0 16px ${ok ? VERDE : VERMELHO}`}} />
			</div>
			{q <= fimDaPassada && <div style={{position: 'absolute', left: cx - 200, width: 400, top: Y1 + 42, textAlign: 'center', fontFamily: MONO, fontWeight: 800, fontSize: 24, color: 'rgba(255,255,255,0.75)'}}>NA CONTRAMÃO</div>}
			{q > fimDaPassada && <Texto texto={res} t0={t0 + fimDaPassada} y={Y1 + 34} x={cx} largura={460} tam={48} cor={ok ? VERDE : VERMELHO} />}
			{q > fimDaPassada && <Marca ok={ok} x={cx + L / 2 + 6} y={Y0 + 14} t0={t0 + fimDaPassada + 0.1} tam={60} />}
		</>
	);
};

export const Ultrapassagem: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoUltra(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 13, stiffness: 160, mass: 0.6});
	if (e.modo === 'seta') {
		// o caminhão pisca a seta para a ESQUERDA e vem um carro no sentido contrário
		const L = 500;
		const cx = 540;
		const Y0 = 200;
		const Y1 = 600;
		const faixaD = cx + L / 4;
		const faixaE = cx - L / 4;
		const pisca = t >= fx.seta ? (Math.floor((t - fx.seta) / 0.25) % 2 === 0 ? 1 : 0) : 0;
		const vemY = Y0 - 120 + lin(t, fx.vem, fx.vem + 1.6) * (Y1 - Y0 + 260);
		const textos = ((e.textos as Bruto[]) ?? []).filter((x) => t >= ta(x.idx));
		const atual = textos[textos.length - 1];
		return (
			<Cena ini={fx.ini} fim={fx.fim}>
				<AbsoluteFill style={{background: fundoEscuro(), opacity: clamp01(sp * 2)}} />
				<AbsoluteFill style={{opacity: clamp01(sp * 3), transform: `translateY(${(1 - sp) * 50}px)`}}>
					<Estrada x0={cx - L / 2} x1={cx + L / 2} y0={Y0} y1={Y1} anda={(t - fx.ini) * 2} />
					<div style={{position: 'absolute', left: cx - L / 2, top: Y0, width: L, height: Y1 - Y0, overflow: 'hidden', borderRadius: 22}}>
						<div style={{position: 'absolute', left: -(cx - L / 2), top: -Y0}}>
							<CaminhaoCima x={faixaD} y={385} w={118} piscaEsq={pisca} />
							<CarroCima x={faixaD} y={580} w={88} cor={CLARO} />
							{t >= fx.vem && <CarroCima x={faixaE} y={vemY} w={92} cor="#d6e4ff" giro={180} />}
						</div>
					</div>
					{e.rotulo && (
						<div style={{position: 'absolute', left: 0, width: 1080, top: 140, display: 'flex', justifyContent: 'center'}}>
							<Pilula texto={e.rotulo} t0={fx.ini + 0.1} tam={30} />
						</div>
					)}
					{/* setinha mostrando o pisca */}
					{t >= fx.seta && <Texto texto="◀ SETA" t0={fx.seta} y={300} x={160} largura={240} tam={50} cor="#ffb000" />}
				</AbsoluteFill>
				{atual && <Texto key={atual.idx} texto={atual.texto} t0={ta(atual.idx)} y={Y1 + 12} largura={900} tam={64} cor={atual.cor === 'vermelho' ? VERMELHO : atual.cor === 'verde' ? VERDE : CLARO} treme={atual.cor === 'vermelho'} />}
			</Cena>
		);
	}
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(), opacity: clamp01(sp * 2)}} />
			<AbsoluteFill style={{opacity: clamp01(sp * 3), transform: `translateY(${(1 - sp) * 50}px)`}}>
				<LadoUltra t={t} t0={fx.esq} cx={270} colado rot={(e.esq?.rotulo as string) ?? 'COLADO'} res={(e.esq?.resultado as string) ?? 'MUITO TEMPO'} />
				{t >= fx.dir && <LadoUltra t={t} t0={fx.dir} cx={810} colado={false} rot={(e.dir?.rotulo as string) ?? 'COM DISTÂNCIA'} res={(e.dir?.resultado as string) ?? 'PASSA RÁPIDO'} />}
			</AbsoluteFill>
		</Cena>
	);
};

// ================================================================ FAIXA DA ESQUERDA (o lento e a fila)
const tempoFaixas = (e: Bruto) => ({ini: ta(e.idx) - 0.05, fila: tOpc(e.fila_idx), direita: tOpc(e.direita_idx), fim: fimDe(e)});

export const sonsFaixas = (e: Bruto): Som[] => {
	const fx = tempoFaixas(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.35}];
	if (fx.fila < Infinity) s.push({t: fx.fila, nome: 'impacto_leve', vol: 0.4});
	if (fx.direita < Infinity) s.push({t: fx.direita, nome: 'swish', vol: 0.35}, {t: fx.direita + 0.7, nome: 'whoosh', vol: 0.4}, {t: fx.direita + 0.9, nome: 'ding', vol: 0.3});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.25});
	return s;
};

const duasLinhas = (txt: string) => {
	if (txt.length <= 9 || !txt.includes(' ')) return txt;
	const meio = txt.length / 2;
	const espacos = [...txt].map((c, i) => (c === ' ' ? i : -1)).filter((i) => i > 0);
	const k = espacos.reduce((a, b) => (Math.abs(b - meio) < Math.abs(a - meio) ? b : a));
	return txt.slice(0, k) + '\n' + txt.slice(k + 1);
};

export const Faixas: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoFaixas(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 13, stiffness: 160, mass: 0.6});
	const L = 400;
	const cx = 300;
	const Y0 = 185;
	const Y1 = 700;
	const fE = cx - L / 4;
	const fD = cx + L / 4;
	const q = t - fx.ini;
	const sai = suave(lin(t, fx.direita, fx.direita + 0.7));
	const libera = Math.pow(lin(t, fx.direita + 0.5, fx.direita + 2.2), 1.6);
	// fila: carros chegando um atrás do outro (cada vez mais) e, ao liberar, todos sobem rápido
	const nFila = Math.min(6, 1 + Math.floor(q / 0.55));
	const lentoY = 330;
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(450, 600, 340), opacity: clamp01(sp * 2)}} />
			<AbsoluteFill style={{opacity: clamp01(sp * 3), transform: `translateY(${(1 - sp) * 50}px)`}}>
				<Estrada x0={cx - L / 2} x1={cx + L / 2} y0={Y0} y1={Y1} anda={q * (0.8 + libera * 3)} />
				<div style={{position: 'absolute', left: cx - L / 2, top: Y0, width: L, height: Y1 - Y0, overflow: 'hidden', borderRadius: 22}}>
					<div style={{position: 'absolute', left: -(cx - L / 2), top: -Y0}}>
						<CarroCima x={fE + (fD - fE) * sai} y={lentoY + sai * 40} w={86} cor="#c9c9d1" giro={sai > 0 && sai < 1 ? 14 * Math.sin(sai * Math.PI) : 0} />
						{Array.from({length: nFila}, (_, k) => {
							const chegou = clamp01((q - k * 0.55) / 0.4);
							const y = lentoY + 150 + k * 125 + (1 - chegou) * 260 - libera * (900 + k * 40);
							return <CarroCima key={k} x={fE} y={y} w={76} cor={libera > 0 ? '#7dffb0' : '#ff7a6e'} opac={chegou} />;
						})}
					</div>
				</div>
				{/* "60 KM/H" no lento */}
				{t < fx.fila && <Texto texto={(e.velocidade as string) ?? ''} t0={fx.ini + 0.3} y={330} x={770} largura={500} tam={92} cor={CLARO} />}
				{t >= fx.fila && t < fx.direita && (
					<>
						<Texto texto={(e.velocidade as string) ?? ''} t0={fx.fila} y={250} x={770} largura={500} tam={70} cor={CLARO} />
						<Texto texto={duasLinhas((e.fila_texto as string) ?? 'FILA')} t0={fx.fila} y={345} x={770} largura={500} tam={86} cor={VERMELHO} treme />
						<div style={{position: 'absolute', left: 740, top: 540, fontSize: 80, color: VERMELHO, opacity: clamp01((t - fx.fila) / 0.3)}}>⬇</div>
					</>
				)}
				{t >= fx.direita && <Texto texto={duasLinhas((e.direita_texto as string) ?? 'VAI PRA DIREITA')} t0={fx.direita + 0.3} y={300} x={770} largura={500} tam={86} cor={VERDE} />}
				{t >= fx.direita && <Marca ok x={770} y={560} t0={fx.direita + 0.6} tam={90} />}
				{e.rotulo && (
					<div style={{position: 'absolute', left: 620, width: 400, top: 230, display: 'flex', justifyContent: 'center'}}>
						<Pilula texto={e.rotulo} t0={fx.ini + 0.1} tam={28} />
					</div>
				)}
			</AbsoluteFill>
		</Cena>
	);
};

// ================================================================ SUSPENSÃO DA FIORINO (empinada vazia, nivelada com carga)
const tempoSusp = (e: Bruto) => ({ini: ta(e.idx) - 0.05, carga: tOpc(e.carga_idx), fim: fimDe(e)});

export const sonsSuspensao = (e: Bruto): Som[] => {
	const fx = tempoSusp(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.35}, {t: fx.ini + 0.3, nome: 'estica', vol: 0.35}];
	if (fx.carga < Infinity) for (let k = 0; k < 3; k++) s.push({t: fx.carga + 0.3 + k * 0.22, nome: 'impacto_leve', vol: 0.35});
	if (fx.carga < Infinity) s.push({t: fx.carga + 1.0, nome: 'ding', vol: 0.3});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.25});
	return s;
};

// furgãozinho de lado (frente à direita), SVG 0..240 x 0..110, rodas em (58,92) e (186,92)
const Furgao: React.FC<{w: number; cor: string}> = ({w, cor}) => (
	<svg width={w} height={w * 0.46} viewBox="0 0 240 110" style={{overflow: 'visible'}}>
		<path d="M14 88 L14 22 Q14 12 24 12 L150 12 Q160 12 166 20 L186 46 L216 54 Q228 58 228 70 L228 88 Z" fill="rgba(255,255,255,0.1)" stroke={cor} strokeWidth={4} strokeLinejoin="round" />
		<path d="M156 20 L176 46 L156 46 Z" fill="rgba(140,200,255,0.25)" stroke={cor} strokeWidth={3} />
		<line x1={150} y1={14} x2={150} y2={86} stroke={cor} strokeWidth={3} />
		{[58, 186].map((x) => (
			<g key={x}>
				<circle cx={x} cy={92} r={17} fill="#120c18" stroke={cor} strokeWidth={4} />
				<circle cx={x} cy={92} r={6} fill={cor} />
			</g>
		))}
	</svg>
);

export const Suspensao: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoSusp(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 13, stiffness: 150, mass: 0.7});
	const empina = suave(lin(t, fx.ini + 0.3, fx.ini + 1.0));
	const caiu = t >= fx.carga ? mola(t, fx.carga + 0.75, {damping: 9, stiffness: 140, mass: 0.8}) : 0;
	const ang = -9 * empina * (1 - caiu); // traseira (esquerda) para cima
	const W = 620;
	const X = 540 - W / 2;
	const CHAO = 600;
	const H = W * 0.46;
	const corpo = caiu > 0.5 ? VERDE : empina > 0.5 ? CLARO : '#fff';
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(), opacity: clamp01(sp * 2)}} />
			<AbsoluteFill style={{opacity: clamp01(sp * 3), transform: `translateY(${(1 - sp) * 50}px)`}}>
				<div style={{position: 'absolute', left: 80, right: 80, top: CHAO, height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.4)'}} />
				<div style={{position: 'absolute', left: X, top: CHAO - H + 4, transform: `rotate(${ang}deg)`, transformOrigin: `${(186 / 240) * 100}% ${(92 / 110) * 100}%`}}>
					{/* caixas de carga caindo DENTRO do baú (recortadas no baú, atrás do contorno do furgão) */}
					<div style={{position: 'absolute', left: (16 / 240) * W, top: (14 / 110) * H, width: (132 / 240) * W, height: (72 / 110) * H, overflow: 'hidden'}}>
						{t >= fx.carga &&
							[0, 1, 2].map((k) => {
								const p = saiRapido(lin(t, fx.carga + k * 0.22, fx.carga + 0.3 + k * 0.22));
								const fundo = (72 / 110) * H - 74;
								return <div key={k} style={{position: 'absolute', left: 14 + k * 108, top: -90 + p * (fundo + 90), width: 96, height: 70, borderRadius: 8, background: '#c98a4b', border: '3px solid #8a5a2b', boxShadow: '0 6px 14px rgba(0,0,0,0.4)'}} />;
							})}
					</div>
					<div style={{position: 'absolute', left: 0, top: 0}}>
						<Furgao w={W} cor={corpo} />
					</div>
				</div>
				{/* "empinada" com a seta mostrando a traseira alta */}
				{empina > 0.5 && t < fx.carga + 0.8 && <Texto texto={(e.vazia_rotulo as string) ?? 'VAZIA = EMPINADA'} t0={fx.ini + 0.9} y={200} largura={900} tam={54} cor={CLARO} />}
				{t >= fx.carga + 0.8 && <Texto texto={(e.carga_rotulo as string) ?? 'CARREGADA = NIVELADA'} t0={fx.carga + 0.8} y={200} largura={900} tam={54} cor={VERDE} />}
				{t >= fx.carga + 0.9 && <Marca ok x={900} y={420} t0={fx.carga + 0.9} />}
			</AbsoluteFill>
		</Cena>
	);
};

// ================================================================ TEMPO DE VOLTA (traçado + voltas + "-0,5 s")
const tempoVolta = (e: Bruto) => ({ini: ta(e.idx) - 0.05, fim: fimDe(e)});

export const sonsVolta = (e: Bruto): Som[] => {
	const fx = tempoVolta(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.35}];
	for (const c of (e.cortes as Bruto[]) ?? []) s.push({t: ta(c.idx), nome: 'impacto_leve', vol: 0.4}, {t: ta(c.idx) + 0.05, nome: 'brilho', vol: 0.2});
	if (e.contador) {
		const a = ta(e.contador.idx);
		for (let k = 0; k < 6; k++) s.push({t: a + k * 0.18, nome: k % 2 ? 'tick_b' : 'tick_a', vol: 0.2});
		s.push({t: a + 1.2, nome: 'ding', vol: 0.3});
	}
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.25});
	return s;
};

// traçado da pista (curva fechada) e o ponto t (0..1) nele
const PISTA_CX = 300;
const PISTA_CY = 445;
const pontoPista = (u: number) => {
	const a = u * Math.PI * 2;
	const r = 1 + 0.16 * Math.cos(3 * a) + 0.06 * Math.sin(2 * a);
	const x = PISTA_CX + 215 * r * Math.cos(a);
	const y = PISTA_CY + 150 * r * Math.sin(a);
	return {x, y};
};

export const Volta: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoVolta(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 13, stiffness: 160, mass: 0.6});
	const cortes = ((e.cortes as Bruto[]) ?? []).filter((c) => t >= ta(c.idx));
	// cada tempo que cai deixa o carrinho mais rápido na pista
	let u = 0;
	let antes = fx.ini;
	let vel = 0.32;
	for (const c of (e.cortes as Bruto[]) ?? []) {
		const tc = ta(c.idx);
		if (t < tc) break;
		u += (tc - antes) * vel;
		antes = tc;
		vel *= 1.35;
	}
	u += (t - antes) * vel;
	const d = Array.from({length: 121}, (_, k) => {
		const p = pontoPista(k / 120);
		return `${k ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`;
	}).join(' ');
	const p = pontoPista(u % 1);
	const rastro = Array.from({length: 10}, (_, k) => pontoPista((u - k * 0.012 + 10) % 1));
	const cont = e.contador as Bruto | undefined;
	const tCont = cont ? ta(cont.idx) : Infinity;
	const n = cont ? Math.round(Number(cont.ate) * saiRapido(lin(t, tCont, tCont + 1.2))) : 0;
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(), opacity: clamp01(sp * 2)}} />
			<AbsoluteFill style={{opacity: clamp01(sp * 3), transform: `translateY(${(1 - sp) * 50}px)`}}>
				<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
					<path d={d} fill="none" stroke="#2a282f" strokeWidth={46} strokeLinejoin="round" />
					<path d={d} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={4} strokeDasharray="18 16" />
					{(() => {
						const a = pontoPista(0);
						return <rect x={a.x - 4} y={a.y - 30} width={8} height={60} fill="#fff" />;
					})()}
					{rastro.map((r, k) => (
						<circle key={k} cx={r.x} cy={r.y} r={14 - k} fill={`rgba(255,138,61,${0.5 - k * 0.05})`} />
					))}
					<circle cx={p.x} cy={p.y} r={17} fill={LARANJA} stroke="#fff" strokeWidth={4} style={{filter: 'drop-shadow(0 0 12px #ff8a3d)'}} />
				</svg>
				{e.rotulo && (
					<div style={{position: 'absolute', left: 560, width: 460, top: 200, display: 'flex', justifyContent: 'center'}}>
						<Pilula texto={e.rotulo} t0={fx.ini + 0.1} tam={28} />
					</div>
				)}
				{/* cronômetro */}
				<svg width={120} height={120} viewBox="0 0 120 120" style={{position: 'absolute', left: 730, top: 270}}>
					<circle cx={60} cy={66} r={46} fill="rgba(18,16,24,0.85)" stroke="#fff" strokeWidth={6} />
					<rect x={52} y={6} width={16} height={14} rx={3} fill="#fff" />
					<line x1={60} y1={66} x2={60 + 34 * Math.sin((t - fx.ini) * 6)} y2={66 - 34 * Math.cos((t - fx.ini) * 6)} stroke={LARANJA} strokeWidth={6} strokeLinecap="round" />
				</svg>
				{cortes.map((c, k) => (
					<Texto key={k} texto={c.texto} t0={ta(c.idx)} y={410 + k * 76} x={790} largura={420} tam={64} cor={VERDE} />
				))}
				{cont && t >= tCont && (
					<div style={{position: 'absolute', left: 580, width: 420, top: cortes.length ? 410 + cortes.length * 76 : 420, textAlign: 'center', fontFamily: ARCHIVO, color: '#fff', textShadow: '0 4px 14px rgba(0,0,0,0.9)'}}>
						<span style={{fontSize: 96, color: CLARO}}>{n}</span>
						<span style={{fontSize: 44, marginLeft: 14}}>{cont.texto ?? 'VOLTAS'}</span>
					</div>
				)}
			</AbsoluteFill>
			{cortes.length > 0 && <Clarao forca={0.22 * (1 - lin(t, ta(cortes[cortes.length - 1].idx), ta(cortes[cortes.length - 1].idx) + 0.3))} cor={VERDE_RGB} y={450} />}
		</Cena>
	);
};

// ================================================================ BALIZA (vista de cima)
const tempoBaliza = (e: Bruto) => ({ini: ta(e.idx) - 0.05, cone: tOpc(e.cone_idx), texto: tOpc(e.texto_idx), fim: fimDe(e)});

export const sonsBaliza = (e: Bruto): Som[] => {
	const fx = tempoBaliza(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.35}];
	for (let k = 0; k < 4; k++) s.push({t: fx.ini + 0.4 + k * 0.5, nome: k % 2 ? 'tick_b' : 'tick_a', vol: 0.2});
	if (fx.cone < Infinity) s.push({t: fx.cone, nome: 'impacto_leve', vol: 0.5});
	if (fx.texto < Infinity) s.push({t: fx.texto, nome: 'swish', vol: 0.3});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.25});
	return s;
};

// carro horizontal (frente à direita) visto de cima, centro (x, y), ângulo em graus
const CarroDeitado: React.FC<{x: number; y: number; ang?: number; cor: string; w?: number}> = ({x, y, ang = 0, cor, w = 190}) => {
	const h = w * 0.5;
	return (
		<svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{position: 'absolute', left: x - w / 2, top: y - h / 2, transform: `rotate(${ang}deg)`, overflow: 'visible'}}>
			<rect x={0} y={0} width={w} height={h} rx={h * 0.32} fill={cor} stroke="rgba(0,0,0,0.5)" strokeWidth={3} />
			<rect x={w * 0.58} y={h * 0.14} width={w * 0.18} height={h * 0.72} rx={8} fill="rgba(20,30,45,0.85)" />
			<rect x={w * 0.16} y={h * 0.16} width={w * 0.12} height={h * 0.68} rx={6} fill="rgba(20,30,45,0.75)" />
		</svg>
	);
};

export const Baliza: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoBaliza(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 13, stiffness: 160, mass: 0.6});
	const CALCADA = 600;
	const VAGA_X0 = 360;
	const VAGA_X1 = 720;
	// a manobra de ré (3,2 s): para trás, gira entrando na vaga, endireita
	const dur = fx.cone < Infinity ? Math.max(1.6, fx.cone - fx.ini - 0.2) : 3.2;
	const p = lin(t, fx.ini + 0.3, fx.ini + 0.3 + dur);
	let x = 820;
	let y = 425;
	let ang = 0;
	if (p < 0.3) x = 820 - (p / 0.3) * 170;
	else if (p < 0.7) {
		const k = suave((p - 0.3) / 0.4);
		x = 650 - k * 120;
		y = 425 + k * 75;
		ang = -32 * k;
	} else {
		const k = suave((p - 0.7) / 0.3);
		x = 530 - k * 6;
		y = 500 + k * 42;
		ang = -32 * (1 - k);
	}
	const bateu = t >= fx.cone;
	const tr = tremida(t, fx.cone, 12);
	const cone = (cx: number, cy: number, cai: boolean) => {
		const q = cai ? saiRapido(lin(t, fx.cone, fx.cone + 0.35)) : 0;
		return (
			<svg key={cx} width={60} height={60} viewBox="-30 -30 60 60" style={{position: 'absolute', left: cx - 30 - q * 40, top: cy - 30 + q * 10, transform: `rotate(${-q * 100}deg)`}}>
				<circle r={26} fill="#ff7a1a" stroke="#fff" strokeWidth={4} />
				<circle r={11} fill="#fff" />
				<circle r={5} fill="#ff7a1a" />
			</svg>
		);
	};
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(), opacity: clamp01(sp * 2)}} />
			<AbsoluteFill style={{opacity: clamp01(sp * 3), transform: `translate(${tr.x}px, ${(1 - sp) * 50 + tr.y}px)`}}>
				{/* rua e calçada */}
				<div style={{position: 'absolute', left: 60, right: 60, top: 330, height: 330, borderRadius: 20, background: '#26242b'}} />
				<div style={{position: 'absolute', left: 60, right: 60, top: CALCADA + 40, height: 22, background: '#9a98a3'}} />
				<div style={{position: 'absolute', left: VAGA_X0, width: VAGA_X1 - VAGA_X0, top: 470, height: 168, border: '4px dashed rgba(255,255,255,0.55)', borderRadius: 10}} />
				<CarroDeitado x={250} y={555} cor="#8b8f99" />
				<CarroDeitado x={830} y={555} cor="#8b8f99" />
				{cone(VAGA_X0 + 18, 488, false)}
				{cone(VAGA_X1 - 18, 488, false)}
				{cone(VAGA_X0 + 18, 620, bateu)}
				{cone(VAGA_X1 - 18, 620, false)}
				<CarroDeitado x={x} y={y} ang={ang} cor={bateu ? '#ff7a6e' : CLARO} w={180} />
				{e.rotulo && (
					<div style={{position: 'absolute', left: 0, width: 1080, top: 210, display: 'flex', justifyContent: 'center'}}>
						<Pilula texto={e.rotulo} t0={fx.ini + 0.1} tam={30} />
					</div>
				)}
				{bateu && <Marca ok={false} x={VAGA_X0 - 40} y={560} t0={fx.cone + 0.1} />}
			</AbsoluteFill>
			{t >= fx.texto && <Texto texto={e.texto} t0={fx.texto} y={200} largura={940} tam={58} cor={bateu ? VERMELHO : CLARO} treme={bateu} />}
		</Cena>
	);
};
