import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ARCHIVO, MONO} from '../fontes';
import {Bruto, clamp01, FPS, lin, mola, Som, suave, ta, tfim} from '../tempo';
import {Cena, Clarao, Pilula} from './Comum';

// EFEITOS NOVOS (26/11/2026, ep. 1 do Flow). Pedidos dele nos ajustes:
//   corte 17: "faça um efeito de um SCANNER no carro em vez de colocar esse mesmo efeito sempre, seja criativo"
//   corte 20: "quando ele fala sobre o motor rotativo crie um efeito mostrando como o motor funciona"
//
//   scanner  -> carro de lado com a bateria no assoalho; a linha do scanner passa de ponta a ponta, as células da
//               bateria acendem, as frases "linhas" aparecem uma por vez (cada uma na sua palavra) e no "resultado"
//               a bateria fica verde (ok) ou vermelha (recusada).
//               {"tipo":"scanner","idx","rotulo","linhas":[{"idx","texto"}],"resultado":{"idx","texto","ok"},"fim_idx"}
//   rotativo -> motor Wankel de verdade (carcaça epitrocoide + rotor triangular girando no eixo excêntrico); as 3
//               câmaras mudam de cor conforme a fase (admissão, compressão, explosão, escape) e a lista ao lado acende
//               a fase de cada câmara. "sub" = frase que aparece embaixo na palavra dita.
//               {"tipo":"rotativo","idx","rotulo","sub":{"idx","texto"},"fim_idx"}
// Área dos efeitos: x 40-1040, conteúdo entre y~180 e ~720 (igual aos outros de carro).
const LARANJA = '#ff8a3d';
const CLARO = '#ffb27a';
const VERDE = '#3ddc84';
const VERMELHO = '#ff3b30';

const fundoEscuro = (y = 455, rx = 560, ry = 330) =>
	`radial-gradient(ellipse ${rx}px ${ry}px at 50% ${y}px, rgba(6,6,10,0.7) 0%, rgba(6,6,10,0.36) 65%, rgba(6,6,10,0) 100%)`;
const tOpc = (i: number | undefined) => (i === undefined || i === null ? Infinity : ta(i));

// ================================================================ SCANNER
const tempoScanner = (e: Bruto) => ({
	ini: ta(e.idx) - 0.05,
	linhas: ((e.linhas ?? []) as Bruto[]).map((l) => ({t: ta(l.idx), texto: String(l.texto)})),
	resultado: e.resultado ? {t: ta(e.resultado.idx), texto: String(e.resultado.texto), ok: e.resultado.ok !== false} : null,
	fim: tfim(e.fim_idx),
});

export const sonsScanner = (e: Bruto): Som[] => {
	const fx = tempoScanner(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}, {t: fx.ini + 0.25, nome: 'energia', vol: 0.18}];
	fx.linhas.forEach((l) => s.push({t: l.t, nome: 'tick_a', vol: 0.2}));
	if (fx.resultado) s.push({t: fx.resultado.t, nome: fx.resultado.ok ? 'sucesso' : 'impacto_leve', vol: 0.4});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

// carro de lado (SVG 0..400 x 0..150): carroceria, vidros, rodas; a bateria fica entre as rodas no assoalho
const CARRO =
	'M18 112 L20 92 Q24 80 44 77 L96 72 L140 40 Q150 32 166 31 L262 31 Q280 31 292 42 L328 72 L366 78 Q386 82 388 98 L388 112 Z';
const VIDROS = 'M150 70 L176 42 L256 42 L284 70 Z';
const RODAS = [92, 316];

export const Scanner: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoScanner(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 14, stiffness: 150, mass: 0.7});
	const res = fx.resultado;
	const terminou = res !== null && t >= res.t;
	const corFinal = res && res.ok ? VERDE : VERMELHO;
	// a linha do scanner vai e volta (1,6 s por passada) até o resultado; depois para no fim
	const PASSADA = 1.6;
	const tv = terminou && res ? res.t : t;
	const fase = ((tv - fx.ini - 0.3) / PASSADA) % 2;
	const ida = fase < 1 ? fase : 2 - fase;
	const scanX = tv < fx.ini + 0.3 ? -1 : 20 + 368 * suave(clamp01(ida));
	// células da bateria: 12, acendem quando a linha passa (ficam acesas)
	const CEL = 12;
	const bx0 = 118;
	const bx1 = 290;
	const cw = (bx1 - bx0) / CEL;
	const passadas = Math.max(0, (tv - fx.ini - 0.3) / PASSADA);
	const acesa = (k: number) => {
		const cx = bx0 + cw * (k + 0.5);
		if (passadas >= 1) return 1;
		return scanX >= cx ? 1 : 0;
	};
	const pulso = terminou && res ? 1 - lin(t, res.t, res.t + 0.5) : 0;
	const atual = [...fx.linhas].reverse().find((l) => t >= l.t);
	const W = 820;
	const esc = W / 400;
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(440, 600, 340), opacity: clamp01(sp * 2)}} />
			{e.rotulo && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 190, display: 'flex', justifyContent: 'center'}}>
					<Pilula texto={String(e.rotulo)} t0={fx.ini + 0.1} tam={30} />
				</div>
			)}
			<div style={{position: 'absolute', left: 540 - W / 2, top: 262, width: W, height: 150 * esc, opacity: clamp01(sp * 3), transform: `scale(${0.85 + 0.15 * sp})`}}>
				<svg width={W} height={150 * esc} viewBox="0 0 400 150" style={{overflow: 'visible'}}>
					<defs>
						<linearGradient id="feixe" x1="0" x2="1" y1="0" y2="0">
							<stop offset="0" stopColor={LARANJA} stopOpacity={0} />
							<stop offset="0.75" stopColor={LARANJA} stopOpacity={0.35} />
							<stop offset="1" stopColor="#fff" stopOpacity={0.9} />
						</linearGradient>
					</defs>
					{/* chão */}
					<line x1={0} y1={126} x2={400} y2={126} stroke="rgba(255,255,255,0.18)" strokeWidth={1.5} strokeDasharray="6 6" />
					{/* carroceria em "raio-x" */}
					<path d={CARRO} fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.85)" strokeWidth={2.6} strokeLinejoin="round" />
					<path d={VIDROS} fill="rgba(140,200,255,0.12)" stroke="rgba(255,255,255,0.6)" strokeWidth={2} strokeLinejoin="round" />
					<line x1={216} y1={42} x2={216} y2={70} stroke="rgba(255,255,255,0.5)" strokeWidth={2} />
					{/* bateria no assoalho */}
					<rect x={bx0 - 4} y={92} width={bx1 - bx0 + 8} height={20} rx={3} fill="rgba(10,8,16,0.85)" stroke={terminou ? corFinal : 'rgba(255,255,255,0.7)'} strokeWidth={2} />
					{Array.from({length: CEL}, (_, k) => {
						const on = acesa(k);
						const cor = terminou ? corFinal : LARANJA;
						return (
							<rect
								key={k}
								x={bx0 + cw * k + 1.2}
								y={95}
								width={cw - 2.4}
								height={14}
								rx={1.5}
								fill={cor}
								opacity={0.15 + 0.75 * on}
								style={{filter: on ? `drop-shadow(0 0 ${3 + 6 * pulso}px ${cor})` : undefined}}
							/>
						);
					})}
					{/* rodas */}
					{RODAS.map((x) => (
						<g key={x}>
							<circle cx={x} cy={112} r={20} fill="#120c18" stroke="rgba(255,255,255,0.85)" strokeWidth={2.6} />
							<circle cx={x} cy={112} r={7} fill="rgba(255,255,255,0.85)" />
						</g>
					))}
					{/* linha do scanner */}
					{scanX > 0 && !terminou && (
						<g>
							<rect x={scanX - 46} y={20} width={46} height={110} fill="url(#feixe)" />
							<line x1={scanX} y1={16} x2={scanX} y2={132} stroke="#fff" strokeWidth={2.2} style={{filter: `drop-shadow(0 0 6px ${LARANJA})`}} />
						</g>
					)}
				</svg>
			</div>
			{/* frase atual (uma por vez) */}
			{atual && !terminou && (
				<div key={atual.texto} style={{position: 'absolute', left: 0, width: 1080, top: 640, textAlign: 'center', fontFamily: MONO, fontWeight: 800, fontSize: 34, letterSpacing: '0.08em', color: CLARO}}>
					{atual.texto.slice(0, Math.ceil(lin(t, atual.t, atual.t + atual.texto.length * 0.03) * atual.texto.length))}
					<span style={{opacity: Math.floor(t * 3) % 2 ? 1 : 0}}>_</span>
				</div>
			)}
			{terminou && res && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 628, display: 'flex', justifyContent: 'center'}}>
					<Pilula texto={(res.ok ? '✓ ' : '✕ ') + res.texto} t0={res.t} tam={34} cor={corFinal} />
				</div>
			)}
			<Clarao forca={0.35 * pulso} cor={res && res.ok ? '61,220,132' : '255,60,40'} y={440} />
		</Cena>
	);
};

// ================================================================ MOTOR ROTATIVO (WANKEL)
const tempoRotativo = (e: Bruto) => ({ini: ta(e.idx) - 0.05, sub: e.sub ? {t: tOpc(e.sub.idx), texto: String(e.sub.texto)} : null, fim: tfim(e.fim_idx)});

export const sonsRotativo = (e: Bruto): Som[] => {
	const fx = tempoRotativo(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}, {t: fx.ini + 0.2, nome: 'mecanico', vol: 0.15}];
	if (fx.sub && fx.sub.t < Infinity) s.push({t: fx.sub.t, nome: 'clique', vol: 0.25});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

const FASES = [
	{nome: 'ADMISSÃO', cor: '#4aa8ff'},
	{nome: 'COMPRESSÃO', cor: '#ffd23d'},
	{nome: 'EXPLOSÃO', cor: '#ff5a2b'},
	{nome: 'ESCAPE', cor: '#9a96a6'},
];

export const Rotativo: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoRotativo(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 14, stiffness: 150, mass: 0.7});
	// geometria: carcaça x = R cos θ + E cos 3θ (girada 90°: lóbulos em cima/embaixo, "cintura" dos lados)
	const R = 168;
	const E = 25;
	const CX = 360;
	const CY = 462;
	const gira = (x: number, y: number): [number, number] => [CX - y, CY + x];
	const carcaca = (th: number) => gira(R * Math.cos(th) + E * Math.cos(3 * th), R * Math.sin(th) + E * Math.sin(3 * th));
	// eixo excêntrico: 1,25 volta por segundo; o rotor gira 1/3 disso (e o vértice k fica sempre na carcaça)
	const phi = Math.max(0, t - fx.ini - 0.2) * 2 * Math.PI * 1.25;
	const th0 = phi / 3;
	const centro = gira(E * Math.cos(phi), E * Math.sin(phi));
	const vert = [0, 1, 2].map((k) => carcaca(th0 + (2 * Math.PI * k) / 3));
	// lado do rotor levemente curvo (para fora), sem encostar na carcaça
	const lado = (a: [number, number], b: [number, number]) => {
		const mx = (a[0] + b[0]) / 2;
		const my = (a[1] + b[1]) / 2;
		const dx = mx - centro[0];
		const dy = my - centro[1];
		const d = Math.hypot(dx, dy) || 1;
		const bojo = 0.16 * R;
		return `Q ${mx + (dx / d) * bojo} ${my + (dy / d) * bojo} ${b[0]} ${b[1]}`;
	};
	const rotorPath = `M ${vert[0][0]} ${vert[0][1]} ${lado(vert[0], vert[1])} ${lado(vert[1], vert[2])} ${lado(vert[2], vert[0])} Z`;
	const contorno = Array.from({length: 121}, (_, k) => carcaca((2 * Math.PI * k) / 120));
	const contornoPath = 'M ' + contorno.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L ') + ' Z';
	// câmaras: entre o vértice k e o k+1 (pela carcaça) e o lado do rotor de volta
	const camaras = [0, 1, 2].map((k) => {
		const a = th0 + (2 * Math.PI * k) / 3;
		const pts = Array.from({length: 25}, (_, j) => carcaca(a + ((2 * Math.PI) / 3) * (j / 24)));
		const v0 = vert[k];
		const v1 = vert[(k + 1) % 3];
		const d = 'M ' + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L ') + ' ' + lado(v1, v0) + ' Z';
		// fase pela posição da câmara (ângulo na tela, sentido horário): esquerda admissão, cima compressão,
		// direita (vela) explosão, baixo escape
		const meio = pts[12];
		let ang = (Math.atan2(meio[1] - CY, meio[0] - CX) * 180) / Math.PI; // 0 = direita, 90 = baixo
		if (ang < 0) ang += 360;
		const f = ang >= 135 && ang < 225 ? 0 : ang >= 225 && ang < 315 ? 1 : ang >= 315 || ang < 45 ? 2 : 3;
		// explosão: brilho forte logo que a câmara passa pela vela (ângulo ~ 315 -> 360)
		const fogo = f === 2 ? 1 - clamp01((((ang - 315 + 360) % 360) / 90)) : 0;
		return {d, f, fogo};
	});
	const ativas = new Set(camaras.map((c) => c.f));
	const fogo = Math.max(...camaras.map((c) => c.fogo));
	const subOn = fx.sub && t >= fx.sub.t;
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(460, 600, 340), opacity: clamp01(sp * 2)}} />
			{e.rotulo && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 186, display: 'flex', justifyContent: 'center'}}>
					<Pilula texto={String(e.rotulo)} t0={fx.ini + 0.1} tam={30} />
				</div>
			)}
			<AbsoluteFill style={{opacity: clamp01(sp * 3), transform: `scale(${0.8 + 0.2 * sp})`, transformOrigin: `${CX}px ${CY}px`}}>
				<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
					{/* bloco do motor */}
					<path d={contornoPath} fill="#15111c" stroke="rgba(255,255,255,0.18)" strokeWidth={34} strokeLinejoin="round" />
					{/* câmaras coloridas pela fase */}
					{camaras.map((c, k) => (
						<path key={k} d={c.d} fill={FASES[c.f].cor} opacity={c.f === 2 ? 0.45 + 0.5 * c.fogo : 0.42} />
					))}
					<path d={contornoPath} fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth={5} strokeLinejoin="round" />
					{/* entrada (admissão) e saída (escape) na cintura da esquerda */}
					<path d={`M ${CX - R + E - 6} ${CY - 58} L ${CX - R - 70} ${CY - 74}`} stroke={FASES[0].cor} strokeWidth={22} strokeLinecap="round" opacity={0.85} />
					<path d={`M ${CX - R + E - 6} ${CY + 58} L ${CX - R - 70} ${CY + 74}`} stroke={FASES[3].cor} strokeWidth={22} strokeLinecap="round" opacity={0.85} />
					{[0, 1, 2].map((k) => {
						const f = ((t * 1.6 + k / 3) % 1);
						return (
							<g key={k}>
								<circle cx={CX - R - 70 + (R - E + 64) * f} cy={CY - 74 + 16 * f} r={6} fill="#cfe6ff" opacity={1 - f} />
								<circle cx={CX - R + E - 6 - (R - E + 64) * f} cy={CY + 58 + 16 * f} r={6} fill="#d9d6e0" opacity={f} />
							</g>
						);
					})}
					{/* velas na cintura da direita */}
					{[-26, 26].map((dy) => (
						<g key={dy}>
							<rect x={CX + R - E + 8} y={CY + dy - 9} width={46} height={18} rx={4} fill="#d8d2e0" />
							<rect x={CX + R - E + 54} y={CY + dy - 13} width={22} height={26} rx={4} fill="#9b93a8" />
						</g>
					))}
					{fogo > 0.05 && <circle cx={CX + R - E - 6} cy={CY} r={18 + 40 * fogo} fill={`rgba(255,180,80,${0.55 * fogo})`} style={{filter: 'blur(6px)'}} />}
					{/* rotor */}
					<path d={rotorPath} fill="#d9d3e2" stroke="#fff" strokeWidth={4} strokeLinejoin="round" style={{filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.5))'}} />
					{/* engrenagem interna do rotor (raio 3E) e fixa do eixo (raio 2E) */}
					<circle cx={centro[0]} cy={centro[1]} r={3 * E} fill="#2a2333" stroke="rgba(0,0,0,0.5)" strokeWidth={3} />
					<circle cx={CX} cy={CY} r={2 * E} fill="#3a3346" stroke={LARANJA} strokeWidth={4} strokeDasharray="7 5" />
					<line x1={CX} y1={CY} x2={centro[0]} y2={centro[1]} stroke={LARANJA} strokeWidth={9} strokeLinecap="round" />
					<circle cx={CX} cy={CY} r={9} fill="#fff" />
					{/* vértices (as vedações) */}
					{vert.map((v, k) => (
						<circle key={k} cx={v[0]} cy={v[1]} r={6} fill={LARANJA} />
					))}
				</svg>
			</AbsoluteFill>
			{/* lista das fases: acende a fase de cada câmara */}
			<div style={{position: 'absolute', left: 660, top: 300, width: 380, opacity: clamp01((t - fx.ini - 0.3) * 3)}}>
				{FASES.map((f, k) => {
					const on = ativas.has(k);
					return (
						<div
							key={f.nome}
							style={{
								display: 'flex',
								alignItems: 'center',
								gap: 16,
								height: 64,
								marginBottom: 12,
								padding: '0 20px',
								borderRadius: 16,
								background: on ? 'rgba(20,16,28,0.92)' : 'rgba(20,16,28,0.55)',
								border: `3px solid ${on ? f.cor : 'rgba(255,255,255,0.12)'}`,
								boxShadow: on && k === 2 && fogo > 0.3 ? `0 0 ${24 * fogo}px ${f.cor}` : undefined,
							}}
						>
							<div style={{width: 22, height: 22, borderRadius: 11, background: f.cor, opacity: on ? 1 : 0.35}} />
							<div style={{fontFamily: ARCHIVO, fontSize: 32, color: on ? '#fff' : 'rgba(255,255,255,0.4)', letterSpacing: '0.02em'}}>{f.nome}</div>
						</div>
					);
				})}
			</div>
			{subOn && fx.sub && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 668, display: 'flex', justifyContent: 'center'}}>
					<Pilula texto={fx.sub.texto} t0={fx.sub.t} tam={30} />
				</div>
			)}
		</Cena>
	);
};
