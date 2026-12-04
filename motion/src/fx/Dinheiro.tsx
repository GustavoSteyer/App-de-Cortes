import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ARCHIVO, MONO} from '../fontes';
import {Bruto, clamp01, FPS, lin, mola, Som, suave, ta, tfim} from '../tempo';
import {Cena, Pilula} from './Comum';

// EFEITOS NOVOS (01/12/2026, episódio do Flow com o investidor de finanças). Regra do manual: antes de cada episódio,
// 2 efeitos NOVOS ligados aos assuntos do podcast, que MOSTRAM a coisa funcionando. Escritos em laranja: nos cortes de
// finanças o tema-loader troca sozinho para o verde do "Finanças do Dia".
//
//   rendimento -> gráfico do dinheiro crescendo no tempo: cada linha entra NA palavra em que a taxa é dita
//                 ("SELIC 15%", "CDB 17%"); a "meta" é a linha tracejada (ex.: "1% AO MÊS"); no "resultado" aparece
//                 a conclusão dita (ex.: "CONSEGUE ATÉ MAIS").
//                 {"tipo":"rendimento","idx","rotulo","itens":[{"idx","rotulo","taxa":15}],
//                  "meta":{"idx","rotulo","taxa":12.7},"resultado":{"idx","texto"},"fim_idx"}
//   datacenter -> data center ligando (racks com luzinhas), medidor de ENERGIA subindo até o vermelho no
//                 "energia_idx"; o cartão do ELETRICISTA entra e o preço dele cresce em cada "mult" (×2, ×3).
//                 {"tipo":"datacenter","idx","rotulo","energia_idx","energia_texto","eletricista":{"idx","texto"},
//                  "mult":[{"idx","texto":"×2"}],"fim_idx"}
// Área dos efeitos: x 40-1040, conteúdo entre y~180 e ~720 (igual aos outros).
const LARANJA = '#ff8a3d';
const AZUL = '#4fc3ff';
const AMARELO = '#ffd23d';
const VERMELHO = '#ff3b30';
const BRANCO = 'rgba(255,255,255,0.9)';
const CORES = [LARANJA, AZUL, '#c792ff'];

const fundoEscuro = (y = 455, rx = 580, ry = 340) =>
	`radial-gradient(ellipse ${rx}px ${ry}px at 50% ${y}px, rgba(6,6,10,0.72) 0%, rgba(6,6,10,0.38) 65%, rgba(6,6,10,0) 100%)`;
const tOpc = (i: unknown) => (typeof i === 'number' && isFinite(i) ? ta(i) : Infinity);
const num = (v: unknown, padrao: number) => (typeof v === 'number' && isFinite(v) ? v : padrao);

const Rotulo: React.FC<{e: Bruto; t0: number}> = ({e, t0}) =>
	e.rotulo ? (
		<div style={{position: 'absolute', left: 0, width: 1080, top: 186, display: 'flex', justifyContent: 'center'}}>
			<Pilula texto={String(e.rotulo)} t0={t0 + 0.1} tam={30} />
		</div>
	) : null;

// ================================================================ RENDIMENTO (gráfico do dinheiro crescendo)
const tempoRend = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	const itens = ((e.itens ?? []) as Bruto[]).slice(0, 3).map((x, k) => ({
		t: x.idx !== undefined ? ta(x.idx) : ini + 0.3 + 0.6 * k,
		rotulo: String(x.rotulo ?? ''),
		taxa: num(x.taxa, 10),
		cor: CORES[k % CORES.length],
	}));
	const m = e.meta ?? null;
	const meta = m ? {t: m.idx !== undefined ? ta(m.idx) : ini + 0.2, rotulo: String(m.rotulo ?? ''), taxa: num(m.taxa, 10)} : null;
	const r = e.resultado ?? null;
	const resultado = r ? {t: tOpc(r.idx), texto: String(r.texto ?? '')} : null;
	return {ini, itens, meta, resultado, fim: tfim(e.fim_idx)};
};

export const sonsRendimento = (e: Bruto): Som[] => {
	const fx = tempoRend(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	if (fx.meta) s.push({t: fx.meta.t, nome: 'risco', vol: 0.2});
	fx.itens.forEach((x) => s.push({t: x.t, nome: 'riser', vol: 0.18}, {t: x.t + 0.9, nome: 'ding', vol: 0.25}));
	if (fx.resultado && fx.resultado.t < Infinity) s.push({t: fx.resultado.t, nome: 'sucesso', vol: 0.3});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

export const Rendimento: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoRend(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 14, stiffness: 150, mass: 0.7});
	// gráfico: x = tempo (10 anos), y = quanto o dinheiro vale (juros compostos)
	const X0 = 110;
	const X1 = 720;
	const Y0 = 600;
	const Y1 = 290;
	const ANOS = 20; // ilustrativo: deixa a diferença entre as taxas visível
	const taxas = [...fx.itens.map((x) => x.taxa), fx.meta ? fx.meta.taxa : 0];
	const maior = Math.pow(1 + Math.max(...taxas, 1) / 100, ANOS);
	const py = (v: number) => Y0 - ((v - 1) / (maior - 1)) * (Y0 - Y1);
	const curva = (taxa: number, p: number) => {
		const pts: string[] = [];
		const n = Math.max(2, Math.round(40 * p));
		for (let k = 0; k <= n; k++) {
			const a = (k / 40) * ANOS;
			pts.push(`${X0 + ((X1 - X0) * a) / ANOS},${py(Math.pow(1 + taxa / 100, a))}`);
		}
		return pts.join(' ');
	};
	const pMeta = fx.meta ? suave(lin(t, fx.meta.t, fx.meta.t + 0.8)) : 0;
	const rotulos = [
		...fx.itens.map((x, k) => ({k, y: py(Math.pow(1 + x.taxa / 100, ANOS)), texto: x.rotulo, cor: x.cor, p: suave(lin(t, x.t + 0.5, x.t + 0.9))})),
		...(fx.meta ? [{k: -1, y: py(Math.pow(1 + fx.meta.taxa / 100, ANOS)), texto: fx.meta.rotulo, cor: AMARELO, p: pMeta}] : []),
	].sort((a, b) => a.y - b.y);
	for (let k = 1; k < rotulos.length; k++) rotulos[k].y = Math.max(rotulos[k].y, rotulos[k - 1].y + 50);
	const res = fx.resultado;
	const pRes = res ? mola(t, res.t, {damping: 12, stiffness: 180, mass: 0.6}) : 0;
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(460), opacity: clamp01(sp * 2)}} />
			<Rotulo e={e} t0={fx.ini} />
			<AbsoluteFill style={{opacity: clamp01(sp * 3), transform: `scale(${0.86 + 0.14 * sp})`, transformOrigin: '540px 470px'}}>
				<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
					{/* eixos */}
					<line x1={X0} y1={Y0} x2={X1 + 20} y2={Y0} stroke={BRANCO} strokeWidth={3} />
					<line x1={X0} y1={Y0} x2={X0} y2={Y1 - 30} stroke={BRANCO} strokeWidth={3} />
					{[0.25, 0.5, 0.75].map((f) => (
						<line key={f} x1={X0} y1={Y0 - f * (Y0 - Y1)} x2={X1} y2={Y0 - f * (Y0 - Y1)} stroke="rgba(255,255,255,0.12)" strokeWidth={2} />
					))}
					<text x={X1} y={Y0 + 34} textAnchor="end" fontFamily={ARCHIVO} fontSize={24} fill="#fff" opacity={0.6}>TEMPO</text>
					<text x={X0 - 14} y={Y1 - 44} fontFamily={ARCHIVO} fontSize={24} fill="#fff" opacity={0.6}>R$</text>
					{/* meta tracejada */}
					{fx.meta && pMeta > 0 && (
						<g opacity={pMeta}>
							<polyline points={curva(fx.meta.taxa, pMeta)} fill="none" stroke={AMARELO} strokeWidth={5} strokeDasharray="14 12" />
						</g>
					)}
					{/* linhas de cada taxa */}
					{fx.itens.map((x, k) => {
						const p = suave(lin(t, x.t, x.t + 0.9));
						if (p <= 0) return null;
						const fimY = py(Math.pow(1 + (x.taxa / 100), ANOS * p));
						const fimX = X0 + (X1 - X0) * p;
						return (
							<g key={k}>
								<polyline points={curva(x.taxa, p)} fill="none" stroke={x.cor} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" style={{filter: `drop-shadow(0 0 10px ${x.cor})`}} />
								<circle cx={fimX} cy={fimY} r={11} fill="#fff" stroke={x.cor} strokeWidth={5} />
							</g>
						);
					})}
					{rotulos.map((r) =>
						r.p > 0 ? (
							<text key={r.k} x={X1 + 26} y={r.y + 12} fontFamily={ARCHIVO} fontSize={36} fill={r.cor} opacity={r.p} style={{textShadow: '0 3px 8px #000'}}>
								{r.texto}
							</text>
						) : null,
					)}
				</svg>
				{res && pRes > 0 && (
					<div style={{position: 'absolute', left: 0, width: 1080, top: 640, display: 'flex', justifyContent: 'center', opacity: clamp01(pRes * 2), transform: `scale(${0.7 + 0.3 * pRes})`}}>
						<div style={{padding: '12px 30px', borderRadius: 18, background: 'rgba(12,8,22,0.85)', border: `3px solid ${LARANJA}`, boxShadow: `0 0 24px ${LARANJA}`, fontFamily: ARCHIVO, fontSize: 40, color: '#fff', whiteSpace: 'nowrap'}}>
							✓ {res.texto}
						</div>
					</div>
				)}
			</AbsoluteFill>
		</Cena>
	);
};

// ================================================================ DATACENTER (energia da IA e o eletricista)
const tempoData = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	const el = e.eletricista ?? null;
	return {
		ini,
		energia: tOpc(e.energia_idx) < Infinity ? tOpc(e.energia_idx) : ini + 0.6,
		energiaTexto: String(e.energia_texto ?? 'ENERGIA'),
		eletricista: el ? {t: tOpc(el.idx), texto: String(el.texto ?? 'ELETRICISTA')} : null,
		mult: ((e.mult ?? []) as Bruto[]).slice(0, 3).map((m) => ({t: tOpc(m.idx), texto: String(m.texto ?? '')})),
		fim: tfim(e.fim_idx),
	};
};

export const sonsDatacenter = (e: Bruto): Som[] => {
	const fx = tempoData(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}, {t: fx.energia, nome: 'energia', vol: 0.25}];
	if (fx.eletricista && fx.eletricista.t < Infinity) s.push({t: fx.eletricista.t, nome: 'swish', vol: 0.3});
	fx.mult.forEach((m) => m.t < Infinity && s.push({t: m.t, nome: 'impacto_leve', vol: 0.35}));
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

const Rack: React.FC<{x: number; y: number; t: number; ini: number; k: number}> = ({x, y, t, ini, k}) => {
	const p = suave(lin(t, ini + 0.12 * k, ini + 0.45 + 0.12 * k));
	return (
		<g opacity={p} transform={`translate(${x},${y + 30 * (1 - p)})`}>
			<rect x={0} y={0} width={110} height={300} rx={10} fill="#1b1d26" stroke={BRANCO} strokeWidth={2.5} />
			{Array.from({length: 7}, (_, j) => {
				const pisca = Math.sin(t * (7 + j * 1.7 + k * 2.3) + j) > 0.1;
				return (
					<g key={j}>
						<rect x={10} y={14 + j * 40} width={90} height={28} rx={4} fill="#2a2d3a" />
						<circle cx={24} cy={28 + j * 40} r={5} fill={pisca ? '#3ddc84' : '#164a2c'} />
						<circle cx={40} cy={28 + j * 40} r={5} fill={pisca && j % 2 ? AZUL : '#1c3a4a'} />
						<rect x={56} y={25 + j * 40} width={36} height={6} rx={3} fill="rgba(255,255,255,0.25)" />
					</g>
				);
			})}
		</g>
	);
};

export const Datacenter: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoData(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 14, stiffness: 150, mass: 0.7});
	// energia: sobe devagar até ~45% e, no "energia_idx", dispara para o vermelho
	const pE = 0.45 * suave(lin(t, fx.ini + 0.2, fx.ini + 1.2)) + 0.5 * suave(lin(t, fx.energia, fx.energia + 0.9));
	const corE = pE > 0.8 ? VERMELHO : pE > 0.55 ? AMARELO : '#3ddc84';
	const el = fx.eletricista;
	const pEl = el ? mola(t, el.t, {damping: 13, stiffness: 170, mass: 0.6}) : 0;
	const atual = fx.mult.filter((m) => t >= m.t);
	const ultimo = atual[atual.length - 1];
	const batida = ultimo ? Math.max(0, 1 - (t - ultimo.t) / 0.35) : 0;
	const cresce = 1 + 0.12 * atual.length;
	const MX = 455; // medidor de energia
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(460), opacity: clamp01(sp * 2)}} />
			<Rotulo e={e} t0={fx.ini} />
			<AbsoluteFill style={{opacity: clamp01(sp * 3), transform: `scale(${0.86 + 0.14 * sp})`, transformOrigin: '540px 470px'}}>
				<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
					{/* racks do data center */}
					{[0, 1, 2].map((k) => (
						<Rack key={k} x={70 + k * 120} y={300} t={t} ini={fx.ini} k={k} />
					))}
					<text x={245} y={650} textAnchor="middle" fontFamily={ARCHIVO} fontSize={28} fill="#fff" opacity={0.7}>DATA CENTER</text>
					{/* medidor de energia */}
					<rect x={MX} y={300} width={70} height={300} rx={14} fill="rgba(18,14,24,0.95)" stroke={BRANCO} strokeWidth={3} />
					<rect x={MX + 9} y={300 + 9 + (282 * (1 - pE))} width={52} height={282 * pE} rx={8} fill={corE} style={{filter: `drop-shadow(0 0 12px ${corE})`}} />
					<path d={`M ${MX + 40} 262 L ${MX + 22} 292 L ${MX + 38} 292 L ${MX + 28} 320`} stroke={AMARELO} strokeWidth={6} fill="none" strokeLinejoin="round" opacity={t >= fx.energia ? 1 : 0.4} />
					<text x={MX + 35} y={650} textAnchor="middle" fontFamily={ARCHIVO} fontSize={28} fill={t >= fx.energia ? corE : '#fff'} opacity={0.9}>{fx.energiaTexto}</text>
				</svg>
				{/* cartão do eletricista */}
				{el && pEl > 0 && (
					<div
						style={{
							position: 'absolute',
							left: 600,
							top: 270,
							width: 400,
							height: 400,
							borderRadius: 30,
							background: 'rgba(12,8,22,0.88)',
							border: `3px solid ${atual.length ? LARANJA : 'rgba(255,255,255,0.4)'}`,
							boxShadow: atual.length ? `0 0 ${20 + 30 * batida}px ${LARANJA}` : '0 12px 30px rgba(0,0,0,0.45)',
							opacity: clamp01(pEl * 2),
							transform: `scale(${(0.7 + 0.3 * pEl) * (1 + 0.06 * batida)})`,
							display: 'flex',
							flexDirection: 'column',
							alignItems: 'center',
							justifyContent: 'center',
							gap: 10,
						}}
					>
						<svg width={170} height={170} viewBox="0 0 170 170">
							<path d="M 35 72 A 50 50 0 0 1 135 72 L 142 80 L 28 80 Z" fill={AMARELO} stroke="#fff" strokeWidth={3} />
							<rect x={78} y={30} width={14} height={30} rx={4} fill="#e0b52c" />
							<circle cx={85} cy={104} r={28} fill="#d9a77a" />
							<path d="M 30 170 Q 30 132 85 132 Q 140 132 140 170 Z" fill={AZUL} />
							<path d="M 120 140 L 160 100" stroke="#bbb" strokeWidth={9} strokeLinecap="round" />
						</svg>
						<div style={{fontFamily: ARCHIVO, fontSize: 40, color: '#fff'}}>{el.texto}</div>
						<div style={{fontFamily: MONO, fontWeight: 800, fontSize: 64 * cresce, color: atual.length ? LARANJA : '#fff', lineHeight: 1}}>
							{ultimo ? ultimo.texto : 'R$'}
						</div>
					</div>
				)}
			</AbsoluteFill>
		</Cena>
	);
};
