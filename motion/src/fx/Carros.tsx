import React from 'react';
import {AbsoluteFill, Img, random, staticFile, useCurrentFrame} from 'remotion';
import {ARCHIVO, MONO} from '../fontes';
import {Bruto, clamp01, FPS, lin, mola, saiRapido, Som, suave, ta, tfim, tremida} from '../tempo';
import {Cena, Clarao, Estrelas, PalavraGigante, Pilula} from './Comum';

// EFEITOS DE CARROS (19/10/2026, episódio 3 de carros: Flow com Ricardinho, Toretto e Alemão da Caravan).
// Pedido dele: "tente ser mais criativo e fazer alguns novos, até porque o assunto agora é sobre carros".
// Todos servem para qualquer corte de carro (o destaque é LARANJA; vira verde sozinho em finanças). Número = o que a
// pessoa DISSE. Área: x 40-1040, conteúdo entre y~180 e ~720 (o app diminui para 0,66 e põe embaixo da legenda).
//   bomba       -> bomba de combustível: visor contando, troca de combustível, mistura (% etanol), preço, alerta
//   turbo       -> turbina girando, fica em brasa (quente_idx) e a gota de óleo ferve (ferve_idx)
//   painel      -> painel do carro: luzes de alerta acendendo e mensagem piscando ("PARE COM CUIDADO AGORA")
//   motor       -> pistão/biela/válvula trabalhando; no quebra_idx quebra (valvula | biela | corrente | derrete)
//   guincho     -> guincho entra puxando o carro; contador ×N em cada "contas"
//   largada     -> pinheirinho de arrancada (amarelas -> verde) + 2 carros; um vence na linha de chegada
//   velocimetro -> ponteiro subindo até o número dito, contador digital, faixa vermelha
//   eixos       -> silhueta do carro com a distância entre eixos: curta (arisca) x longa (barco)
//   agua        -> carro levando jato do lava-rápido e enchendo de água por dentro
//   placa       -> placa Mercosul batendo com uma palavra curta
const LARANJA = '#ff8a3d';
const CLARO = '#ffb27a';
const VERMELHO = '#ff3b30';
const VERM = '255,59,48';

const fimDe = (e: Bruto) => tfim(e.fim_idx);
const cabe = (texto: string, largura: number, max: number) => Math.min(max, largura / (Math.max(1, texto.length) * 0.78));
const tOpc = (i: number | undefined) => (i === undefined || i === null ? Infinity : ta(i));
const fundoEscuro = (y = 455, rx = 560, ry = 330) =>
	`radial-gradient(ellipse ${rx}px ${ry}px at 50% ${y}px, rgba(6,6,10,0.66) 0%, rgba(6,6,10,0.32) 65%, rgba(6,6,10,0) 100%)`;

// silhueta lateral de um carro (SVG 0..200 x 0..80), rodas em (48,62) e (152,62) quando "longo" = 1
const Silhueta: React.FC<{w: number; cor?: string; longo?: number; preenche?: string; children?: React.ReactNode}> = ({w, cor = '#fff', longo = 1, preenche = 'rgba(255,255,255,0.08)', children}) => {
	const e = 104 * longo; // distância entre eixos
	const r1 = 100 - e / 2;
	const r2 = 100 + e / 2;
	const d = `M${r1 - 36} 60 L${r1 - 34} 46 Q${r1 - 30} 40 ${r1 - 20} 39 L${r1 + 2} 37 L${r1 + 22} 20 Q${r1 + 28} 15 ${r1 + 38} 15 L${r2 - 30} 15 Q${r2 - 20} 15 ${r2 - 12} 22 L${r2 + 2} 36 L${r2 + 22} 40 Q${r2 + 34} 42 ${r2 + 34} 52 L${r2 + 34} 60 Z`;
	return (
		<svg width={w} height={w * 0.4} viewBox="0 0 200 80" style={{overflow: 'visible'}}>
			<path d={d} fill={preenche} stroke={cor} strokeWidth={3.2} strokeLinejoin="round" />
			<path d={`M${r1 + 10} 37 L${r1 + 26} 22 L${r2 - 28} 22 L${r2 - 14} 37 Z`} fill="rgba(140,200,255,0.18)" stroke={cor} strokeWidth={2.4} strokeLinejoin="round" />
			{children}
			{[r1, r2].map((x) => (
				<g key={x}>
					<circle cx={x} cy={62} r={14} fill="#120c18" stroke={cor} strokeWidth={3.2} />
					<circle cx={x} cy={62} r={5} fill={cor} />
				</g>
			))}
		</svg>
	);
};

// ================================================================ BOMBA DE COMBUSTÍVEL
const tempoBomba = (e: Bruto) => ({
	ini: ta(e.idx) - 0.05,
	troca: e.troca ? {t: ta(e.troca.idx), para: e.troca.para as string} : null,
	mistura: e.mistura ? {t: ta(e.mistura.idx), de: Number(e.mistura.de ?? 0), ate: Number(e.mistura.ate), rotulo: (e.mistura.rotulo ?? 'ETANOL') as string} : null,
	preco: e.preco ? {t: ta(e.preco.idx), texto: e.preco.texto as string} : null,
	alerta: e.alerta ? {t: ta(e.alerta.idx), texto: e.alerta.texto as string, ok: Boolean(e.alerta.ok)} : null,
	fim: fimDe(e),
});

export const sonsBomba = (e: Bruto): Som[] => {
	const fx = tempoBomba(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.35}, {t: fx.ini + 0.3, nome: 'clique', vol: 0.4}];
	for (let k = 0; k < 5; k++) s.push({t: fx.ini + 0.45 + k * 0.22, nome: k % 2 ? 'tick_b' : 'tick_a', vol: 0.16});
	if (fx.troca) s.push({t: fx.troca.t, nome: 'clique', vol: 0.5}, {t: fx.troca.t + 0.05, nome: 'deslize', vol: 0.35});
	if (fx.mistura) s.push({t: fx.mistura.t, nome: 'estica', vol: 0.4}, {t: fx.mistura.t + 0.8, nome: 'impacto_leve', vol: 0.4});
	if (fx.preco) s.push({t: fx.preco.t, nome: 'escrever', vol: 0.35}, {t: fx.preco.t + 0.35, nome: 'impacto_leve', vol: 0.45});
	if (fx.alerta) s.push(fx.alerta.ok ? {t: fx.alerta.t, nome: 'ding', vol: 0.4} : {t: fx.alerta.t, nome: 'impacto', vol: 0.5});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.25});
	return s;
};

export const Bomba: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoBomba(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 14, stiffness: 150, mass: 0.7});
	const trocou = fx.troca && t >= fx.troca.t;
	const nomeComb = trocou ? fx.troca!.para : ((e.combustivel ?? 'GASOLINA') as string);
	const pTroca = fx.troca ? saiRapido(lin(t, fx.troca.t, fx.troca.t + 0.3)) : 0;
	// visor: litros correndo enquanto a bomba está na tela
	const litros = Math.max(0, (t - fx.ini - 0.3) * 4.7);
	const temPreco = fx.preco && t >= fx.preco.t;
	const pPreco = fx.preco ? mola(t, fx.preco.t, {damping: 11, stiffness: 200, mass: 0.5}) : 0;
	const alertaOn = fx.alerta && t >= fx.alerta.t;
	const pisca = alertaOn ? 0.6 + 0.4 * Math.abs(Math.sin((t - fx.alerta!.t) * 7)) : 0;
	const tr = alertaOn && !fx.alerta!.ok ? tremida(t, fx.alerta!.t, 14) : {x: 0, y: 0};
	// bomba à esquerda; à direita a mistura ou o preço
	const temDireita = Boolean(fx.mistura || fx.preco);
	const bx = temDireita ? 170 : 360;
	const pM = fx.mistura ? saiRapido(lin(t, fx.mistura.t, fx.mistura.t + 0.8)) : 0;
	const pct = fx.mistura ? fx.mistura.de + (fx.mistura.ate - fx.mistura.de) * pM : 0;
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(), opacity: clamp01(sp * 2)}} />
			{e.rotulo && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 190, display: 'flex', justifyContent: 'center'}}>
					<Pilula texto={e.rotulo} t0={fx.ini + 0.1} tam={30} />
				</div>
			)}
			<AbsoluteFill style={{transform: `translate(${tr.x}px, ${tr.y}px)`}}>
				{/* corpo da bomba */}
				<div
					style={{
						position: 'absolute',
						left: bx,
						top: 250,
						width: 360,
						height: 440,
						borderRadius: '34px 34px 18px 18px',
						background: 'linear-gradient(180deg, #2b2533 0%, #17121e 100%)',
						border: '3px solid rgba(255,255,255,0.22)',
						boxShadow: '0 40px 80px rgba(0,0,0,0.55)',
						opacity: clamp01(sp * 3),
						transform: `perspective(1200px) translateY(${(1 - sp) * 120}px) rotateX(${(1 - sp) * -45}deg)`,
						overflow: 'hidden',
					}}
				>
					{/* faixa colorida do combustível */}
					<div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 64, background: trocou ? `linear-gradient(90deg, ${LARANJA}, #ffd34d)` : 'linear-gradient(90deg, #3b6cff, #6aa0ff)', transition: 'none'}} />
					<div
						style={{
							position: 'absolute',
							left: 0,
							right: 0,
							top: 10,
							textAlign: 'center',
							fontFamily: ARCHIVO,
							fontSize: cabe(nomeComb, 320, 40),
							color: '#fff',
							textShadow: '0 2px 8px rgba(0,0,0,0.5)',
							transform: fx.troca ? `translateY(${(1 - pTroca) * (trocou ? -40 : 0)}px)` : undefined,
						}}
					>
						{nomeComb}
					</div>
					{/* visor */}
					<div style={{position: 'absolute', left: 28, right: 28, top: 92, height: 150, borderRadius: 16, background: '#0b1a10', border: '2px solid rgba(120,255,160,0.25)', boxShadow: 'inset 0 0 30px rgba(0,0,0,0.8)'}}>
						<div style={{position: 'absolute', left: 18, top: 12, fontFamily: MONO, fontWeight: 800, fontSize: 22, color: 'rgba(140,255,170,0.6)', letterSpacing: '0.12em'}}>
							{temPreco ? 'PREÇO' : 'LITROS'}
						</div>
						<div
							style={{
								position: 'absolute',
								right: 18,
								top: 46,
								fontFamily: MONO,
								fontWeight: 800,
								fontSize: temPreco ? cabe(fx.preco!.texto, 290, 58) : 72,
								color: temPreco ? '#ffd34d' : '#8dffae',
								textShadow: `0 0 18px ${temPreco ? 'rgba(255,211,77,0.7)' : 'rgba(120,255,160,0.7)'}`,
								transform: temPreco ? `scale(${0.6 + 0.4 * pPreco})` : undefined,
								transformOrigin: '100% 50%',
								whiteSpace: 'nowrap',
							}}
						>
							{temPreco ? fx.preco!.texto : litros.toFixed(2).replace('.', ',')}
						</div>
					</div>
					{/* botões */}
					{[0, 1, 2].map((k) => (
						<div key={k} style={{position: 'absolute', left: 40 + k * 100, top: 272, width: 80, height: 44, borderRadius: 12, background: k === 1 ? 'rgba(255,138,61,0.35)' : 'rgba(255,255,255,0.1)', border: '2px solid rgba(255,255,255,0.18)'}} />
					))}
					{/* alerta (ex.: DESLIGUE O MOTOR) */}
					{alertaOn && (
						<div
							style={{
								position: 'absolute',
								left: 20,
								right: 20,
								top: 340,
								height: 76,
								borderRadius: 14,
								background: fx.alerta!.ok ? `rgba(255,138,61,${0.25 + 0.35 * pisca})` : `rgba(${VERM},${0.25 + 0.5 * pisca})`,
								border: `3px solid ${fx.alerta!.ok ? CLARO : VERMELHO}`,
								display: 'flex',
								alignItems: 'center',
								justifyContent: 'center',
								fontFamily: ARCHIVO,
								fontSize: cabe(fx.alerta!.texto, 300, 34),
								color: '#fff',
								textAlign: 'center',
								lineHeight: 1.05,
							}}
						>
							{fx.alerta!.texto}
						</div>
					)}
				</div>
				{/* mangueira e bico */}
				<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0, opacity: clamp01(sp * 2)}}>
					<path d={`M ${bx + 360} 330 C ${bx + 470} 330, ${bx + 430} 610, ${bx + 520} 600`} fill="none" stroke="#1b1621" strokeWidth={22} strokeLinecap="round" />
					<path d={`M ${bx + 360} 330 C ${bx + 470} 330, ${bx + 430} 610, ${bx + 520} 600`} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth={4} strokeLinecap="round" />
					{!temDireita && <rect x={bx + 505} y={570} width={90} height={42} rx={10} fill="#2b2533" stroke="rgba(255,255,255,0.3)" strokeWidth={3} />}
				</svg>
				{/* mistura: tanque com a % de etanol subindo */}
				{fx.mistura && t >= fx.mistura.t && (
					<div style={{position: 'absolute', left: 640, top: 230, width: 290, height: 470, opacity: clamp01((t - fx.mistura.t) / 0.2)}}>
						<div style={{position: 'absolute', left: 0, right: 0, top: 0, textAlign: 'center', fontFamily: ARCHIVO, fontSize: 34, color: '#fff'}}>{fx.mistura.rotulo}</div>
						<div style={{position: 'absolute', left: 70, width: 150, top: 56, height: 330, borderRadius: 26, border: '4px solid rgba(255,255,255,0.6)', background: 'rgba(59,108,255,0.25)', overflow: 'hidden'}}>
							<div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: `${Math.min(100, pct * 2)}%`, background: `linear-gradient(0deg, #ff6a1f, ${CLARO})`, boxShadow: '0 0 40px rgba(255,110,40,0.7)'}} />
							<div style={{position: 'absolute', left: 0, right: 0, bottom: `${Math.min(100, pct * 2)}%`, height: 6, background: '#fff', opacity: 0.7}} />
						</div>
						<div style={{position: 'absolute', left: 0, right: 0, top: 398, textAlign: 'center', fontFamily: ARCHIVO, fontSize: 64, color: CLARO, textShadow: '0 0 24px rgba(255,110,40,0.7)'}}>
							{Math.round(pct)}%
						</div>
					</div>
				)}
				{fx.preco && !fx.mistura && temPreco && (
					<div style={{position: 'absolute', left: 600, width: 400, top: 380, display: 'flex', justifyContent: 'center'}}>
						<PalavraGigante texto={fx.preco.texto} tam={cabe(fx.preco.texto, 420, 96)} t0={fx.preco.t + 0.35} cor="laranja" inclina={false} />
					</div>
				)}
			</AbsoluteFill>
			{alertaOn && <Clarao forca={0.35 * (1 - lin(t, fx.alerta!.t, fx.alerta!.t + 0.3))} cor={fx.alerta!.ok ? '255,150,70' : '255,60,40'} y={600} />}
		</Cena>
	);
};

// ================================================================ TURBINA
const tempoTurbo = (e: Bruto) => ({ini: ta(e.idx) - 0.05, quente: tOpc(e.quente_idx), ferve: tOpc(e.ferve_idx), fim: fimDe(e)});

export const sonsTurbo = (e: Bruto): Som[] => {
	const fx = tempoTurbo(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh', vol: 0.3}];
	if (fx.quente < Infinity) s.push({t: fx.quente - 0.5, nome: 'riser', vol: 0.25}, {t: fx.quente, nome: 'impacto_leve', vol: 0.4});
	if (fx.ferve < Infinity) s.push({t: fx.ferve, nome: 'vapor', vol: 0.45});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.25});
	return s;
};

export const Turbo: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoTurbo(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 13, stiffness: 150, mass: 0.7});
	const calor = suave(lin(t, fx.quente, fx.quente + 1.2));
	const rot = (t - fx.ini) * (900 + 900 * calor);
	const cx = 330;
	const cy = 450;
	const casca = `rgb(${Math.round(150 + 105 * calor)},${Math.round(150 - 70 * calor)},${Math.round(160 - 130 * calor)})`;
	const ferveu = t >= fx.ferve;
	const pF = clamp01((t - fx.ferve) / 0.6);
	const tr = ferveu ? tremida(t, fx.ferve, 8) : {x: 0, y: 0};
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(), opacity: clamp01(sp * 2)}} />
			{e.rotulo && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 190, display: 'flex', justifyContent: 'center'}}>
					<Pilula texto={e.rotulo} t0={fx.ini + 0.1} tam={30} />
				</div>
			)}
			{/* brilho de calor */}
			<AbsoluteFill style={{background: `radial-gradient(circle at ${cx}px ${cy}px, rgba(255,90,30,${0.55 * calor}) 0px, rgba(255,60,20,${0.25 * calor}) 200px, rgba(255,60,20,0) 330px)`}} />
			<div style={{position: 'absolute', left: cx - 210, top: cy - 210, width: 420, height: 420, opacity: clamp01(sp * 3), transform: `translate(${tr.x}px, ${tr.y}px) scale(${0.6 + 0.4 * sp})`}}>
				<svg width={420} height={420} viewBox="-210 -210 420 420">
					{/* caracol */}
					<path d="M 0 -170 A 170 170 0 1 1 -170 0 L -205 0 L -205 -60 L -150 -60 A 150 150 0 0 1 0 -170 Z" fill="#1e1925" stroke={casca} strokeWidth={10} strokeLinejoin="round" />
					<circle r={150} fill="#151019" stroke={casca} strokeWidth={8} />
					<circle r={118} fill={`rgba(255,${Math.round(120 - 60 * calor)},40,${0.15 + 0.5 * calor})`} />
					{/* rotor */}
					<g transform={`rotate(${rot})`}>
						{Array.from({length: 11}, (_, k) => (
							<path key={k} transform={`rotate(${(k * 360) / 11})`} d="M 0 -18 C 30 -40, 60 -70, 40 -108 L 22 -104 C 34 -70, 14 -44, -8 -22 Z" fill={casca} opacity={0.95} />
						))}
						<circle r={24} fill="#2a2333" stroke={casca} strokeWidth={6} />
					</g>
				</svg>
			</div>
			{/* rótulo de calor */}
			{fx.quente < Infinity && t >= fx.quente && (
				<div style={{position: 'absolute', left: 590, top: 235, width: 440}}>
					<div style={{fontFamily: MONO, fontWeight: 800, fontSize: 30, color: '#ffb27a', letterSpacing: '0.12em', opacity: clamp01((t - fx.quente) / 0.3)}}>TEMPERATURA</div>
					<div style={{fontFamily: ARCHIVO, fontSize: cabe((e.quente_texto as string) ?? 'EM BRASA', 430, 70), color: calor > 0.6 ? '#ff7a6e' : CLARO, textShadow: `0 0 26px rgba(255,60,30,${calor})`, transform: `scale(${0.7 + 0.3 * mola(t, fx.quente)})`, transformOrigin: '0% 50%'}}>
						{(e.quente_texto as string) ?? 'EM BRASA'}
					</div>
				</div>
			)}
			{/* óleo fervendo: gota com bolhas */}
			{ferveu && (
				<div style={{position: 'absolute', left: 590, top: 420, width: 440, height: 280}}>
					<svg width={160} height={200} viewBox="0 0 160 200" style={{position: 'absolute', left: 10, top: 0}}>
						<path d="M80 10 C 110 60, 140 95, 140 130 A 60 60 0 0 1 20 130 C 20 95, 50 60, 80 10 Z" fill="#c98a12" stroke="#ffd34d" strokeWidth={5} />
						{Array.from({length: 7}, (_, k) => {
							const fase = ((t - fx.ferve) * 1.6 + random(`bo${k}`)) % 1;
							return <circle key={k} cx={48 + random(`bx${k}`) * 64} cy={170 - fase * 110} r={4 + 7 * random(`br${k}`) * (1 - fase)} fill="rgba(255,240,200,0.8)" />;
						})}
					</svg>
					{Array.from({length: 4}, (_, k) => {
						const f = ((t - fx.ferve) * 0.9 + k * 0.25) % 1;
						return <div key={k} style={{position: 'absolute', left: 50 + k * 24, top: -10 - f * 120, width: 26, height: 60, borderRadius: 20, background: 'rgba(255,255,255,0.28)', filter: 'blur(10px)', opacity: (1 - f) * pF}} />;
					})}
					<div style={{position: 'absolute', left: 180, top: 70}}>
						<PalavraGigante texto={(e.ferve_texto as string) ?? 'FERVE'} tam={cabe((e.ferve_texto as string) ?? 'FERVE', 190, 74)} t0={fx.ferve} cor="vermelho" inclina={false} />
					</div>
				</div>
			)}
		</Cena>
	);
};

// ================================================================ PAINEL DO CARRO
const LUZES = ['motor', 'oleo', 'bateria', 'temp', 'alerta'] as const;
const tempoPainel = (e: Bruto) => ({
	ini: ta(e.idx) - 0.05,
	luzes: ((e.luzes ?? []) as Bruto[]).map((l) => ({t: ta(l.idx), tipo: l.tipo as string})),
	todas: tOpc(e.todas_idx),
	msg: e.mensagem ? {t: ta(e.mensagem.idx), texto: e.mensagem.texto as string, ok: Boolean(e.mensagem.ok)} : null,
	fim: fimDe(e),
});

export const sonsPainel = (e: Bruto): Som[] => {
	const fx = tempoPainel(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.35}];
	fx.luzes.forEach((l) => s.push({t: l.t, nome: 'clique', vol: 0.45}));
	if (fx.todas < Infinity) for (let k = 0; k < 5; k++) s.push({t: fx.todas + k * 0.07, nome: 'clique', vol: 0.3});
	if (fx.msg) s.push(fx.msg.ok ? {t: fx.msg.t, nome: 'ding', vol: 0.35} : {t: fx.msg.t, nome: 'impacto_leve', vol: 0.5});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.25});
	return s;
};

const LuzIcone: React.FC<{tipo: string; on: number}> = ({tipo, on}) => {
	const cor = on > 0 ? (tipo === 'bateria' || tipo === 'oleo' || tipo === 'temp' ? '#ff3b30' : '#ffb000') : 'rgba(255,255,255,0.18)';
	const brilho = on > 0 ? `drop-shadow(0 0 ${10 + 8 * on}px ${cor})` : undefined;
	const p = {fill: 'none', stroke: cor, strokeWidth: 6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};
	let corpo: React.ReactNode;
	if (tipo === 'motor')
		corpo = <path {...p} d="M18 40 L28 40 L28 32 L46 32 L50 26 L66 26 L70 32 L78 32 L78 44 L86 44 L86 62 L78 62 L78 70 L36 70 L28 62 L18 62 Z" />;
	else if (tipo === 'oleo')
		corpo = (
			<g {...p}>
				<path d="M14 50 L30 44 L66 44 L88 34 L80 60 L30 60 Z" />
				<path d="M88 34 L92 48" />
				<path d="M48 44 L48 36 L58 36" />
			</g>
		);
	else if (tipo === 'bateria')
		corpo = (
			<g {...p}>
				<rect x={16} y={34} width={68} height={40} rx={4} />
				<path d="M28 34 L28 26 M72 34 L72 26 M28 54 L40 54 M66 48 L66 60 M60 54 L72 54" />
			</g>
		);
	else if (tipo === 'temp')
		corpo = (
			<g {...p}>
				<path d="M50 16 L50 58" />
				<circle cx={50} cy={68} r={10} />
				<path d="M50 26 L62 26 M50 38 L62 38 M20 84 Q35 76 50 84 Q65 92 80 84" />
			</g>
		);
	else
		corpo = (
			<g {...p}>
				<path d="M50 14 L88 82 L12 82 Z" />
				<path d="M50 40 L50 60 M50 70 L50 72" />
			</g>
		);
	return (
		<svg width={92} height={92} viewBox="0 0 100 100" style={{filter: brilho}}>
			{corpo}
		</svg>
	);
};

export const Painel: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoPainel(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 14, stiffness: 150, mass: 0.7});
	const ligada = (tipo: string, k: number) => {
		const l = fx.luzes.find((x) => x.tipo === tipo);
		const tl = Math.min(l ? l.t : Infinity, fx.todas + k * 0.07);
		if (t < tl) return 0;
		return 0.55 + 0.45 * Math.abs(Math.sin((t - tl) * 6));
	};
	const msgOn = fx.msg && t >= fx.msg.t;
	const pisca = msgOn ? (fx.msg!.ok ? 1 : 0.55 + 0.45 * Math.abs(Math.sin((t - fx.msg!.t) * 6))) : 0;
	const tr = msgOn && !fx.msg!.ok ? tremida(t, fx.msg!.t, 12) : {x: 0, y: 0};
	// ponteiros parados/caindo (carro desligando quando tem mensagem ruim)
	const cai = msgOn && !fx.msg!.ok ? suave(lin(t, fx.msg!.t, fx.msg!.t + 1.2)) : 0;
	const Mostrador: React.FC<{x: number; ang: number; rot: string}> = ({x, ang, rot}) => (
		<div style={{position: 'absolute', left: x, top: 40, width: 230, height: 230}}>
			<svg width={230} height={230} viewBox="-115 -115 230 230">
				<circle r={104} fill="#0d0a12" stroke="rgba(255,255,255,0.25)" strokeWidth={4} />
				{Array.from({length: 11}, (_, k) => {
					const a = (-225 + k * 27) * (Math.PI / 180);
					return <line key={k} x1={Math.cos(a) * 84} y1={Math.sin(a) * 84} x2={Math.cos(a) * 98} y2={Math.sin(a) * 98} stroke={k >= 8 ? VERMELHO : 'rgba(255,255,255,0.7)'} strokeWidth={4} />;
				})}
				<g transform={`rotate(${ang})`}>
					<line x1={0} y1={0} x2={0} y2={-86} stroke={LARANJA} strokeWidth={6} strokeLinecap="round" />
				</g>
				<circle r={10} fill={LARANJA} />
				<text y={58} textAnchor="middle" fontFamily={MONO} fontWeight={800} fontSize={18} fill="rgba(255,255,255,0.6)">
					{rot}
				</text>
			</svg>
		</div>
	);
	const ruido = Math.sin(t * 9) * 2;
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(), opacity: clamp01(sp * 2)}} />
			<div
				style={{
					position: 'absolute',
					left: 80,
					top: 215,
					width: 920,
					height: 470,
					borderRadius: '200px 200px 60px 60px',
					background: 'linear-gradient(180deg, #1d1824 0%, #0c0910 100%)',
					border: '3px solid rgba(255,255,255,0.18)',
					boxShadow: '0 40px 80px rgba(0,0,0,0.6), inset 0 0 60px rgba(0,0,0,0.8)',
					opacity: clamp01(sp * 3),
					transform: `translate(${tr.x}px, ${tr.y}px) perspective(1200px) translateY(${(1 - sp) * 100}px) rotateX(${(1 - sp) * -40}deg)`,
				}}
			>
				<Mostrador x={50} ang={-200 + 70 * (1 - cai) + ruido * (1 - cai)} rot="RPM x1000" />
				<Mostrador x={640} ang={-225 + 20 * (1 - cai)} rot="KM/H" />
				{/* tela do meio */}
				<div
					style={{
						position: 'absolute',
						left: 300,
						top: 60,
						width: 320,
						height: 200,
						borderRadius: 18,
						background: msgOn ? (fx.msg!.ok ? `rgba(255,138,61,${0.18 + 0.2 * pisca})` : `rgba(${VERM},${0.15 + 0.45 * pisca})`) : '#08070b',
						border: `3px solid ${msgOn ? (fx.msg!.ok ? CLARO : VERMELHO) : 'rgba(255,255,255,0.15)'}`,
						boxShadow: msgOn ? `0 0 ${30 * pisca}px ${fx.msg!.ok ? 'rgba(255,110,40,0.7)' : `rgba(${VERM},0.8)`}` : undefined,
						display: 'flex',
						alignItems: 'center',
						justifyContent: 'center',
						padding: 18,
						textAlign: 'center',
						fontFamily: ARCHIVO,
						fontSize: msgOn ? cabe(fx.msg!.texto.split(' ').reduce((a, b) => (a.length > b.length ? a : b), ''), 250, 46) : 30,
						lineHeight: 1.08,
						color: msgOn ? '#fff' : 'rgba(255,255,255,0.35)',
					}}
				>
					{msgOn ? fx.msg!.texto : (e.tela as string) ?? '--:--'}
				</div>
				{/* luzes de alerta */}
				<div style={{position: 'absolute', left: 120, right: 120, top: 330, display: 'flex', justifyContent: 'space-between'}}>
					{LUZES.map((tipo, k) => (
						<LuzIcone key={tipo} tipo={tipo} on={ligada(tipo, k)} />
					))}
				</div>
			</div>
			{msgOn && !fx.msg!.ok && <Clarao forca={0.35 * (1 - lin(t, fx.msg!.t, fx.msg!.t + 0.3))} cor="255,60,40" y={380} />}
		</Cena>
	);
};

// ================================================================ MOTOR (pistão / biela / válvula / corrente)
const tempoMotor = (e: Bruto) => ({ini: ta(e.idx) - 0.05, quebra: tOpc(e.quebra_idx), fim: fimDe(e)});

export const sonsMotor = (e: Bruto): Som[] => {
	const fx = tempoMotor(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.35}];
	if (fx.quebra < Infinity) {
		if (e.tipo_quebra === 'derrete') s.push({t: fx.quebra - 0.6, nome: 'riser', vol: 0.25}, {t: fx.quebra, nome: 'vapor', vol: 0.4});
		else s.push({t: fx.quebra - 0.03, nome: 'impacto', vol: 0.6}, {t: fx.quebra + 0.05, nome: 'baque', vol: 0.45}, {t: fx.quebra + 0.35, nome: 'risco', vol: 0.3});
	}
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.25});
	return s;
};

export const Motor: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoMotor(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 13, stiffness: 150, mass: 0.7});
	const tipo = (e.tipo_quebra ?? 'valvula') as 'valvula' | 'biela' | 'corrente' | 'derrete';
	const quebrou = t >= fx.quebra;
	const q = quebrou ? t - fx.quebra : 0;
	// ciclo do motor (para na quebra)
	const tCiclo = quebrou ? fx.quebra : t;
	const ang = (tCiclo - fx.ini) * 2 * Math.PI * 2.2;
	const CX = 400;
	const CRANK_Y = 600;
	const R = 50;
	const L = 170;
	const px = CX + R * Math.sin(ang);
	const py = CRANK_Y - R * Math.cos(ang);
	const pistY = py - Math.sqrt(L * L - (px - CX) * (px - CX));
	const tr = quebrou && tipo !== 'derrete' ? tremida(t, fx.quebra, 22, 0.5) : {x: 0, y: 0};
	const queda = (atraso: number) => (quebrou ? Math.max(0, q - atraso) * Math.max(0, q - atraso) * 900 : 0);
	const derrete = tipo === 'derrete' ? clamp01(q / 1.4) : 0;
	const corPistao = tipo === 'derrete' && quebrou ? `rgb(255,${Math.round(200 - 140 * derrete)},${Math.round(160 - 140 * derrete)})` : '#c9c3d1';
	// válvula: desce para dentro do cilindro na quebra
	const valvY = tipo === 'valvula' && quebrou ? Math.min(150, q * 600) : 0;
	const pistY2 = tipo === 'biela' ? pistY + queda(0) : pistY;
	const flash = quebrou ? 1 - lin(t, fx.quebra, fx.quebra + 0.35) : 0;
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(), opacity: clamp01(sp * 2)}} />
			{e.rotulo && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 190, display: 'flex', justifyContent: 'center'}}>
					<Pilula texto={e.rotulo} t0={fx.ini + 0.1} tam={30} />
				</div>
			)}
			<AbsoluteFill style={{opacity: clamp01(sp * 3), transform: `translate(${tr.x}px, ${tr.y + 46}px) scale(${0.62 + 0.2 * sp})`, transformOrigin: '400px 450px'}}>
				<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
					{/* cilindro (corte) */}
					<rect x={CX - 120} y={240} width={240} height={330} rx={14} fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.55)" strokeWidth={6} />
					{/* cabeçote + válvulas */}
					<rect x={CX - 140} y={196} width={280} height={52} rx={12} fill="#2a2333" stroke="rgba(255,255,255,0.55)" strokeWidth={5} />
					{[-55, 55].map((dx, k) => {
						const cai = k === 0 ? valvY : 0;
						const solta = k === 0 && tipo === 'valvula' && quebrou;
						return (
							<g key={k} transform={`translate(${CX + dx}, ${0}) rotate(${solta ? Math.min(35, q * 120) : 0}, 0, ${300 + cai})`}>
								<line x1={0} y1={150 + cai} x2={0} y2={250 + cai} stroke={solta ? VERMELHO : '#d8d2e0'} strokeWidth={10} strokeLinecap="round" />
								<path d={`M -30 ${262 + cai} L 30 ${262 + cai} L 10 ${246 + cai} L -10 ${246 + cai} Z`} fill={solta ? VERMELHO : '#d8d2e0'} />
							</g>
						);
					})}
					{/* faísca/explosão de combustão */}
					{!quebrou && Math.cos(ang) > 0.93 && <circle cx={CX} cy={265} r={60} fill="rgba(255,150,60,0.45)" />}
					{/* pistão */}
					<g transform={tipo === 'biela' && quebrou ? `rotate(${q * 140}, ${CX}, ${pistY2})` : undefined}>
						<rect x={CX - 108} y={pistY2 - 70} width={216} height={110} rx={12} fill={corPistao} stroke="#fff" strokeWidth={4} style={{filter: derrete > 0 ? `drop-shadow(0 0 ${30 * derrete}px rgba(255,80,30,0.9))` : undefined}} />
						{[0, 1, 2].map((k) => (
							<line key={k} x1={CX - 108} y1={pistY2 - 54 + k * 16} x2={CX + 108} y2={pistY2 - 54 + k * 16} stroke="rgba(0,0,0,0.35)" strokeWidth={4} />
						))}
						{/* pingos de metal derretido */}
						{derrete > 0.2 &&
							Array.from({length: 5}, (_, k) => {
								const f = ((q * 0.9 + random(`dp${k}`)) % 1);
								return <ellipse key={k} cx={CX - 80 + k * 40} cy={pistY2 + 45 + f * 120} rx={9} ry={14} fill="rgba(255,120,40,0.9)" opacity={1 - f} />;
							})}
					</g>
					{/* biela */}
					{(() => {
						if (tipo === 'biela' && quebrou) {
							const d = queda(0.05);
							return (
								<g>
									<line x1={CX} y1={pistY + 10 + d} x2={(CX + px) / 2 - 10} y2={(pistY + py) / 2 + d} stroke={VERMELHO} strokeWidth={22} strokeLinecap="round" />
									<line x1={(CX + px) / 2 + 12} y1={(pistY + py) / 2 + 20 + d * 0.8} x2={px} y2={py} stroke={VERMELHO} strokeWidth={22} strokeLinecap="round" />
								</g>
							);
						}
						return <line x1={CX} y1={pistY + 10} x2={px} y2={py} stroke="#bdb6c7" strokeWidth={22} strokeLinecap="round" />;
					})()}
					{/* virabrequim */}
					<circle cx={CX} cy={CRANK_Y} r={76} fill="#1d1824" stroke="rgba(255,255,255,0.5)" strokeWidth={6} />
					<line x1={CX} y1={CRANK_Y} x2={px} y2={py} stroke="#e3dde9" strokeWidth={18} strokeLinecap="round" />
					<circle cx={px} cy={py} r={14} fill={LARANJA} />
					{/* corrente de comando */}
					{tipo === 'corrente' && (
						<g>
							<circle cx={CX + 250} cy={250} r={40} fill="none" stroke="#e3dde9" strokeWidth={8} />
							<circle cx={CX + 250} cy={CRANK_Y} r={40} fill="none" stroke="#e3dde9" strokeWidth={8} />
							{quebrou ? (
								<>
									<path d={`M ${CX + 210} 250 L ${CX + 210} ${360 + queda(0) * 0.4}`} stroke={VERMELHO} strokeWidth={9} strokeDasharray="14 8" fill="none" />
									<path d={`M ${CX + 290} ${CRANK_Y} L ${CX + 290 + Math.min(80, q * 160)} ${CRANK_Y - 160 + queda(0.1) * 0.5}`} stroke={VERMELHO} strokeWidth={9} strokeDasharray="14 8" fill="none" />
								</>
							) : (
								<rect x={CX + 210} y={250} width={80} height={CRANK_Y - 250} rx={40} fill="none" stroke="#e3dde9" strokeWidth={9} strokeDasharray="14 8" strokeDashoffset={-(t - fx.ini) * 300} />
							)}
						</g>
					)}
					{/* pedaços voando na quebra */}
					{quebrou &&
						tipo !== 'derrete' &&
						Array.from({length: 9}, (_, k) => {
							const a = random(`ma${k}`) * Math.PI * 2;
							const v = 260 + 300 * random(`mv${k}`);
							return (
								<rect
									key={k}
									x={CX + Math.cos(a) * v * q - 8}
									y={330 + Math.sin(a) * v * q + 600 * q * q - 8}
									width={10 + 12 * random(`mw${k}`)}
									height={8 + 10 * random(`mh${k}`)}
									fill={k % 3 ? '#cfc8d8' : LARANJA}
									transform={`rotate(${q * 500 * (k % 2 ? 1 : -1)}, ${CX}, 330)`}
									opacity={1 - clamp01(q / 1.2)}
								/>
							);
						})}
				</svg>
			</AbsoluteFill>
			{/* texto ao lado */}
			{quebrou && e.texto && (
				<div style={{position: 'absolute', left: 620, width: 420, top: 360, display: 'flex', justifyContent: 'center'}}>
					<PalavraGigante texto={e.texto} tam={cabe(e.texto, 430, 100)} t0={fx.quebra + 0.05} cor="vermelho" inclina={false} />
				</div>
			)}
			{quebrou && e.sub && (
				<div style={{position: 'absolute', left: 620, width: 420, top: 490, textAlign: 'center', fontFamily: MONO, fontWeight: 800, fontSize: 30, color: '#ff9a8f', letterSpacing: '0.1em', opacity: clamp01((q - 0.3) / 0.3)}}>
					{e.sub}
				</div>
			)}
			<Clarao forca={0.55 * flash * (tipo === 'derrete' ? 0.5 : 1)} cor="255,60,40" y={330} />
		</Cena>
	);
};

// ================================================================ GUINCHO
const tempoGuincho = (e: Bruto) => ({
	ini: ta(e.idx) - 0.05,
	contas: ((e.contas ?? []) as number[]).map((i) => ta(i)),
	valor: e.valor ? {t: ta(e.valor.idx), texto: e.valor.texto as string} : null,
	fim: fimDe(e),
});

export const sonsGuincho = (e: Bruto): Som[] => {
	const fx = tempoGuincho(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh', vol: 0.35}, {t: fx.ini + 0.7, nome: 'baque', vol: 0.3}];
	fx.contas.forEach((c) => s.push({t: c, nome: 'impacto_leve', vol: 0.45}));
	if (fx.valor) s.push({t: fx.valor.t, nome: 'escrever', vol: 0.35}, {t: fx.valor.t + 0.3, nome: 'impacto_leve', vol: 0.45});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.25});
	return s;
};

const Caminhao: React.FC<{w: number}> = ({w}) => (
	<svg width={w} height={w * 0.5} viewBox="0 0 240 120" style={{overflow: 'visible'}}>
		<path d="M150 92 L150 36 Q150 28 158 28 L196 28 Q204 28 208 36 L228 64 L232 92 Z" fill="#ff8a3d" stroke="#fff" strokeWidth={4} strokeLinejoin="round" />
		<path d="M164 40 L196 40 L210 62 L164 62 Z" fill="rgba(140,200,255,0.35)" stroke="#fff" strokeWidth={3} />
		<rect x={8} y={74} width={146} height={18} rx={4} fill="#2a2333" stroke="#fff" strokeWidth={4} />
		<path d="M40 74 L84 20 L92 26" fill="none" stroke="#fff" strokeWidth={6} strokeLinecap="round" />
		<rect x={182} y={14} width={22} height={10} rx={3} fill="#ffb000" />
		{[50, 120, 200].map((x) => (
			<g key={x}>
				<circle cx={x} cy={98} r={16} fill="#120c18" stroke="#fff" strokeWidth={4} />
				<circle cx={x} cy={98} r={5} fill="#fff" />
			</g>
		))}
	</svg>
);

export const Guincho: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoGuincho(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const chega = saiRapido(lin(t, fx.ini, fx.ini + 0.9));
	const x = -700 + 720 * chega + (t - fx.ini - 0.9 > 0 ? Math.sin((t - fx.ini) * 2) * 6 : 0);
	const n = fx.contas.filter((c) => t >= c).length;
	const ultima = fx.contas.filter((c) => t >= c).pop() ?? -1;
	const pN = ultima >= 0 ? mola(t, ultima, {damping: 9, stiffness: 260, mass: 0.5}) : 0;
	const pista = (t - fx.ini) * 600;
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(470), opacity: clamp01((t - fx.ini) / 0.3)}} />
			{e.rotulo && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 190, display: 'flex', justifyContent: 'center'}}>
					<Pilula texto={e.rotulo} t0={fx.ini + 0.2} tam={34} cor={VERMELHO} />
				</div>
			)}
			{/* estrada */}
			<div style={{position: 'absolute', left: 60, right: 60, top: 600, height: 8, borderRadius: 4, background: 'rgba(255,255,255,0.4)'}} />
			<div style={{position: 'absolute', left: 60, right: 60, top: 625, height: 6, overflow: 'hidden'}}>
				<div style={{position: 'absolute', left: -(pista % 120), width: 1400, height: 6, backgroundImage: 'repeating-linear-gradient(90deg, rgba(255,255,255,0.5) 0 60px, rgba(255,255,255,0) 60px 120px)'}} />
			</div>
			<div style={{position: 'absolute', left: x + 120, top: 370}}>
				{/* carro rebocado, inclinado */}
				<div style={{position: 'absolute', left: 0, top: 70, transform: 'rotate(-9deg)', transformOrigin: '100% 100%'}}>
					<Silhueta w={330} cor="#fff" preenche="rgba(255,59,48,0.25)" longo={0.95} />
				</div>
				<div style={{position: 'absolute', left: 300, top: 0}}>
					<Caminhao w={460} />
				</div>
			</div>
			{n > 0 && (
				<div style={{position: 'absolute', left: 760, top: 250, transform: `scale(${0.4 + 0.6 * pN}) rotate(${-8 + 8 * pN}deg)`}}>
					<div style={{fontFamily: ARCHIVO, fontSize: 120, color: '#fff', textShadow: `0 0 30px rgba(${VERM},0.9), 0 8px 0 ${VERMELHO}`}}>×{n}</div>
				</div>
			)}
			{fx.valor && t >= fx.valor.t && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 215, display: 'flex', justifyContent: 'center'}}>
					<PalavraGigante texto={fx.valor.texto} tam={cabe(fx.valor.texto, 700, 100)} t0={fx.valor.t + 0.1} cor="vermelho" inclina={false} />
				</div>
			)}
		</Cena>
	);
};

// ================================================================ LARGADA (pinheirinho de arrancada)
const tempoLargada = (e: Bruto) => {
	const amarelo = ta(e.amarelo_idx ?? e.idx) + 0.1;
	const verde = e.verde_idx !== undefined ? ta(e.verde_idx) : amarelo + 0.6;
	return {ini: ta(e.idx) - 0.05, amarelo, verde, vence: tOpc(e.vence_idx), lado: (e.vence ?? 'esq') as 'esq' | 'dir', fim: fimDe(e)};
};

export const sonsLargada = (e: Bruto): Som[] => {
	const fx = tempoLargada(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.35}];
	for (let k = 0; k < 3; k++) s.push({t: fx.amarelo + k * 0.17, nome: 'tick_a', vol: 0.35});
	s.push({t: fx.verde, nome: 'impacto_leve', vol: 0.5}, {t: fx.verde + 0.05, nome: 'whoosh', vol: 0.4});
	if (fx.vence < Infinity) s.push({t: fx.vence, nome: 'ding', vol: 0.4}, {t: fx.vence + 0.04, nome: 'brilho', vol: 0.25});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.25});
	return s;
};

export const Largada: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoLargada(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 13, stiffness: 160, mass: 0.6});
	const corre = clamp01((t - fx.verde) / Math.max(0.8, (fx.vence < Infinity ? fx.vence : fx.verde + 2) - fx.verde));
	const decidiu = t >= fx.vence;
	// posição de cada carro (0 = largada, 1 = chegada): o vencedor chega na frente
	const pos = (lado: 'esq' | 'dir') => {
		const vence = fx.lado === lado;
		const p = Math.pow(corre, 1.6);
		return Math.min(1, p * (vence ? 1 : 0.86) + (decidiu && vence ? 0.02 : 0));
	};
	const pista = (y: number, lado: 'esq' | 'dir', rot: string) => {
		const p = pos(lado);
		const x = 130 + p * 560;
		const venceu = decidiu && fx.lado === lado;
		const perdeu = decidiu && fx.lado !== lado;
		return (
			<>
				<div style={{position: 'absolute', left: 120, right: 120, top: y + 98, height: 4, background: 'rgba(255,255,255,0.3)'}} />
				<div style={{position: 'absolute', left: x, top: y + (t >= fx.verde && p < 0.2 ? -4 * Math.sin(t * 60) : 0), opacity: perdeu ? 0.6 : 1}}>
					<Silhueta w={240} cor={venceu ? CLARO : '#fff'} preenche={venceu ? 'rgba(255,110,40,0.35)' : 'rgba(255,255,255,0.1)'} longo={0.9} />
					{t >= fx.verde && p < 0.98 && <div style={{position: 'absolute', left: -120, top: 30, width: 120, height: 36, background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.35))', filter: 'blur(6px)'}} />}
				</div>
				<div
					style={{
						position: 'absolute',
						left: 120,
						top: y - 46,
						fontFamily: ARCHIVO,
						fontSize: cabe(rot, 520, 54),
						color: venceu ? CLARO : perdeu ? 'rgba(255,255,255,0.5)' : '#fff',
						textShadow: venceu ? '0 0 24px rgba(255,110,40,0.8)' : '0 3px 10px rgba(0,0,0,0.8)',
						transform: `scale(${venceu ? 1.1 : 1})`,
						transformOrigin: '0% 50%',
					}}
				>
					{rot}
				</div>
			</>
		);
	};
	const luz = (k: number) => (t >= fx.amarelo + k * 0.17 && t < fx.verde ? 1 : 0);
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(450, 580, 340), opacity: clamp01(sp * 2)}} />
			<AbsoluteFill style={{opacity: clamp01(sp * 3), transform: `translateY(${(1 - sp) * 60}px)`}}>
				{/* linha de chegada quadriculada */}
				<div style={{position: 'absolute', left: 930, top: 230, width: 28, height: 440, backgroundImage: 'repeating-conic-gradient(#fff 0 25%, #111 0 50%)', backgroundSize: '28px 28px', opacity: 0.85}} />
				{pista(265, 'esq', (e.esq?.rotulo ?? '') as string)}
				{pista(495, 'dir', (e.dir?.rotulo ?? '') as string)}
				{/* pinheirinho */}
				<div style={{position: 'absolute', left: 40, top: 240, width: 74, height: 440, borderRadius: 20, background: '#141019', border: '3px solid rgba(255,255,255,0.3)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-evenly'}}>
					{[0, 1, 2].map((k) => (
						<div key={k} style={{width: 46, height: 46, borderRadius: 23, background: luz(k) ? '#ffb000' : 'rgba(255,176,0,0.15)', boxShadow: luz(k) ? '0 0 26px #ffb000' : undefined}} />
					))}
					<div style={{width: 46, height: 46, borderRadius: 23, background: t >= fx.verde ? '#2bff7a' : 'rgba(43,255,122,0.15)', boxShadow: t >= fx.verde ? '0 0 30px #2bff7a' : undefined}} />
				</div>
			</AbsoluteFill>
			{decidiu && <Estrelas t0={fx.vence} x={900} y={fx.lado === 'esq' ? 330 : 560} n={12} raio={260} />}
			<Clarao forca={0.3 * (1 - lin(t, fx.verde, fx.verde + 0.3)) * (t >= fx.verde ? 1 : 0)} cor="80,255,140" y={455} />
		</Cena>
	);
};

// ================================================================ VELOCÍMETRO
const tempoVelo = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	const chega = e.ate_idx !== undefined ? ta(e.ate_idx) : ini + Number(e.sobe_dur ?? 1.2);
	return {ini, chega: Math.max(chega, ini + 0.5), fim: fimDe(e)};
};

export const sonsVelocimetro = (e: Bruto): Som[] => {
	const fx = tempoVelo(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}, {t: Math.max(fx.ini, fx.chega - 1.1), nome: 'riser', vol: 0.25}];
	const passos = 6;
	for (let k = 0; k < passos; k++) s.push({t: fx.ini + 0.2 + (k * (fx.chega - fx.ini - 0.2)) / passos, nome: k % 2 ? 'tick_b' : 'tick_a', vol: 0.18});
	s.push({t: fx.chega, nome: e.vermelho ? 'impacto' : 'impacto_leve', vol: 0.5}, {t: fx.fim, nome: 'whoosh_curto', vol: 0.25});
	return s;
};

export const Velocimetro: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoVelo(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 13, stiffness: 160, mass: 0.6});
	const ate = Number(e.ate);
	const max = Number(e.max ?? Math.ceil((ate * 1.2) / 10) * 10);
	const p = suave(lin(t, fx.ini + 0.2, fx.chega));
	const chegou = t >= fx.chega;
	const v = ate * (1 - Math.pow(1 - p, 2)) + (chegou ? Math.sin((t - fx.chega) * 40) * max * 0.006 * (1 - lin(t, fx.chega, fx.chega + 0.6)) : 0);
	const ang0 = -225;
	const varre = 270;
	const ang = ang0 + varre * clamp01(v / max);
	const R = 220;
	const CX = 540;
	// 20/10/2026: o mostrador ficou menor (0,78) e mais
	// alto para a etiqueta de cima e a de baixo não encostarem nele
	const CY = 455;
	const TAM = 0.78;
	const vermelhoIni = Number(e.faixa_vermelha ?? 0.8);
	const tr = chegou ? tremida(t, fx.chega, e.vermelho ? 16 : 9) : {x: 0, y: 0};
	const rad = (a: number) => (a * Math.PI) / 180;
	const arco = (a0: number, a1: number, r: number) => {
		const x0 = Math.cos(rad(a0)) * r;
		const y0 = Math.sin(rad(a0)) * r;
		const x1 = Math.cos(rad(a1)) * r;
		const y1 = Math.sin(rad(a1)) * r;
		return `M ${x0} ${y0} A ${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
	};
	const marcas = 10;
	const texto = `${Math.round(Math.max(0, v)).toLocaleString('pt-BR')}`;
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(470, 520, 330), opacity: clamp01(sp * 2)}} />
			{e.rotulo && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 190, display: 'flex', justifyContent: 'center'}}>
					<Pilula texto={e.rotulo} t0={fx.ini + 0.1} tam={30} />
				</div>
			)}
			<div style={{position: 'absolute', left: CX - 260, top: CY - 260, width: 520, height: 520, opacity: clamp01(sp * 3), transform: `translate(${tr.x}px, ${tr.y}px) scale(${(0.6 + 0.4 * sp) * TAM})`}}>
				<svg width={520} height={520} viewBox="-260 -260 520 520">
					<circle r={250} fill="rgba(12,9,18,0.92)" stroke="rgba(255,255,255,0.2)" strokeWidth={4} />
					<path d={arco(ang0, ang0 + varre, R)} fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth={22} strokeLinecap="round" />
					<path d={arco(ang0 + varre * vermelhoIni, ang0 + varre, R)} fill="none" stroke={`rgba(${VERM},0.65)`} strokeWidth={22} />
					{p > 0.01 && <path d={arco(ang0, ang, R)} fill="none" stroke={LARANJA} strokeWidth={22} strokeLinecap="round" style={{filter: 'drop-shadow(0 0 12px rgba(255,110,40,0.9))'}} />}
					{Array.from({length: marcas + 1}, (_, k) => {
						const a = rad(ang0 + (varre * k) / marcas);
						const val = Math.round((max * k) / marcas);
						return (
							<g key={k}>
								<line x1={Math.cos(a) * 170} y1={Math.sin(a) * 170} x2={Math.cos(a) * 196} y2={Math.sin(a) * 196} stroke="#fff" strokeWidth={5} />
								{k % 2 === 0 && (
									<text x={Math.cos(a) * 138} y={Math.sin(a) * 138 + 10} textAnchor="middle" fontFamily={MONO} fontWeight={800} fontSize={26} fill="rgba(255,255,255,0.75)">
										{val}
									</text>
								)}
							</g>
						);
					})}
					<g transform={`rotate(${ang + 90})`}>
						<path d="M -9 20 L 0 -205 L 9 20 Z" fill={chegou && e.vermelho ? VERMELHO : '#fff'} style={{filter: 'drop-shadow(0 0 10px rgba(255,120,60,0.9))'}} />
					</g>
					<circle r={26} fill={LARANJA} stroke="#fff" strokeWidth={4} />
				</svg>
				<div style={{position: 'absolute', left: 0, right: 0, top: 330, textAlign: 'center', fontFamily: ARCHIVO, fontSize: cabe(texto, 330, 92), color: chegou && e.vermelho ? VERMELHO : '#fff', textShadow: '0 0 26px rgba(255,110,40,0.7)'}}>
					{texto}
				</div>
				<div style={{position: 'absolute', left: 0, right: 0, top: 430, textAlign: 'center', fontFamily: MONO, fontWeight: 800, fontSize: 30, letterSpacing: '0.14em', color: CLARO}}>
					{(e.unidade as string) ?? 'KM/H'}
				</div>
			</div>
			{chegou && e.sub && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 664, display: 'flex', justifyContent: 'center'}}>
					<Pilula texto={e.sub} t0={fx.chega + 0.1} tam={30} cor={e.vermelho ? VERMELHO : LARANJA} />
				</div>
			)}
			{chegou && <Estrelas t0={fx.chega} x={CX} y={CY} n={e.vermelho ? 0 : 12} raio={380} />}
			<Clarao forca={0.45 * (1 - lin(t, fx.chega, fx.chega + 0.3)) * (chegou ? 1 : 0)} cor={e.vermelho ? '255,60,40' : '255,150,70'} y={CY} />
		</Cena>
	);
};

// ================================================================ DISTÂNCIA ENTRE EIXOS
const tempoEixos = (e: Bruto) => ({ini: ta(e.idx) - 0.05, curto: tOpc(e.curto_idx ?? e.idx), longo: tOpc(e.longo_idx), fim: fimDe(e)});

export const sonsEixos = (e: Bruto): Som[] => {
	const fx = tempoEixos(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.35}, {t: fx.curto + 0.1, nome: 'estica', vol: 0.4}, {t: fx.curto + 0.6, nome: 'swish', vol: 0.3}];
	if (fx.longo < Infinity) s.push({t: fx.longo, nome: 'estica', vol: 0.4}, {t: fx.longo + 0.5, nome: 'ding', vol: 0.3});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.25});
	return s;
};

export const Eixos: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoEixos(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 13, stiffness: 160, mass: 0.6});
	const temLongo = fx.longo < Infinity;
	const mostraLongo = t >= fx.longo;
	// carro curto: rebola ("arisco") depois que a cota aparece
	const pC = saiRapido(lin(t, fx.curto + 0.1, fx.curto + 0.5));
	const rebola = t > fx.curto + 0.6 && !mostraLongo ? Math.sin((t - fx.curto - 0.6) * 9) * 9 * Math.min(1, (t - fx.curto - 0.6) * 2) : 0;
	const pL = saiRapido(lin(t, fx.longo + 0.1, fx.longo + 0.5));
	// sozinho: curto no meio; com o longo: curto à esquerda, longo à direita
	const W = temLongo ? 440 : 600;
	const cxC = temLongo ? 290 : 540;
	const cxL = 790;
	const Y = 300;
	const H = W * 0.4;
	const rot = (texto: string, cx: number, cor: string, p: number) => (
		<div style={{position: 'absolute', left: cx - 260, width: 520, top: Y + H + 40, textAlign: 'center', fontFamily: ARCHIVO, fontSize: cabe(texto, 480, 40), lineHeight: 1.1, color: cor, textShadow: '0 3px 12px rgba(0,0,0,0.85)', opacity: p}}>
			{texto}
		</div>
	);
	const seta = (cx: number, meia: number, cor: string, p: number) => {
		const a = cx - meia * p;
		const b = cx + meia * p;
		const y = Y + H + 14;
		return (
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				<line x1={a} y1={y} x2={b} y2={y} stroke={cor} strokeWidth={6} />
				<path d={`M ${a} ${y} l 18 -12 l 0 24 Z`} fill={cor} />
				<path d={`M ${b} ${y} l -18 -12 l 0 24 Z`} fill={cor} />
			</svg>
		);
	};
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(), opacity: clamp01(sp * 2)}} />
			<div style={{position: 'absolute', left: cxC - W / 2, top: Y, opacity: clamp01(sp * 3), transform: `rotate(${rebola}deg) scale(${0.7 + 0.3 * sp})`, transformOrigin: '50% 80%'}}>
				<Silhueta w={W} cor={pC > 0 ? '#ff7a6e' : '#fff'} preenche="rgba(255,59,48,0.18)" longo={0.62} />
			</div>
			{t >= fx.curto && seta(cxC, W * 0.161, '#ff7a6e', pC)}
			{t >= fx.curto && rot((e.curto_rotulo as string) ?? 'CURTA = ARISCA', cxC, '#ff7a6e', pC)}
			{temLongo && mostraLongo && (
				<>
					<div style={{position: 'absolute', left: cxL - W / 2, top: Y, transform: `translateX(${(1 - pL) * 200}px)`, opacity: clamp01((t - fx.longo) / 0.2)}}>
						<Silhueta w={W} cor={CLARO} preenche="rgba(255,110,40,0.2)" longo={1.15} />
					</div>
					{seta(cxL, W * 0.299, CLARO, pL)}
					{rot((e.longo_rotulo as string) ?? 'LONGA = ESTÁVEL', cxL, CLARO, pL)}
				</>
			)}
		</Cena>
	);
};

// ================================================================ ÁGUA (lava-rápido)
const tempoAgua = (e: Bruto) => ({ini: ta(e.idx) - 0.05, enche: tOpc(e.enche_idx ?? e.idx), fim: fimDe(e)});

export const sonsAgua = (e: Bruto): Som[] => {
	const fx = tempoAgua(e);
	return [
		{t: fx.ini, nome: 'whoosh_curto', vol: 0.35},
		{t: fx.ini + 0.2, nome: 'vapor', vol: 0.35},
		{t: fx.enche, nome: 'swish', vol: 0.4},
		{t: fx.enche + 1.0, nome: 'impacto_leve', vol: 0.4},
		{t: fx.fim, nome: 'whoosh_curto', vol: 0.25},
	];
};

export const Agua: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoAgua(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 13, stiffness: 150, mass: 0.7});
	const nivel = saiRapido(lin(t, fx.enche, fx.enche + 1.6));
	const W = 700;
	const X = 540 - W / 2;
	const Y = 250;
	const H = W * 0.4;
	const onda = (k: number) => Math.sin(t * 6 + k) * 6;
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(), opacity: clamp01(sp * 2)}} />
			{e.rotulo && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 190, display: 'flex', justifyContent: 'center'}}>
					<Pilula texto={e.rotulo} t0={fx.ini + 0.1} tam={30} />
				</div>
			)}
			{/* jatos d'água caindo */}
			{Array.from({length: 18}, (_, k) => {
				const f = ((t - fx.ini) * 1.8 + random(`ag${k}`)) % 1;
				const x = X + 40 + random(`ax${k}`) * (W - 80);
				return <div key={k} style={{position: 'absolute', left: x, top: 170 + f * 200, width: 6, height: 70, borderRadius: 3, background: 'linear-gradient(180deg, rgba(120,190,255,0), rgba(160,215,255,0.9))', opacity: (1 - f) * clamp01(sp * 2)}} />;
			})}
			<div style={{position: 'absolute', left: X, top: Y, opacity: clamp01(sp * 3), transform: `scale(${0.7 + 0.3 * sp})`, transformOrigin: '50% 100%'}}>
				<Silhueta w={W} cor="#fff" preenche="rgba(255,255,255,0.06)">
					<defs>
						<clipPath id="cabine">
							<path d="M 18 60 L 20 46 Q 24 40 34 39 L 52 37 L 72 20 Q 78 15 88 15 L 122 15 Q 132 15 140 22 L 154 36 L 174 40 Q 186 42 186 52 L 186 60 Z" />
						</clipPath>
					</defs>
					<g clipPath="url(#cabine)">
						<path
							d={`M 0 ${80 - 62 * nivel + onda(0) / 6} Q 50 ${80 - 62 * nivel + onda(1) / 4} 100 ${80 - 62 * nivel + onda(2) / 6} T 200 ${80 - 62 * nivel + onda(3) / 6} L 200 90 L 0 90 Z`}
							fill="rgba(70,150,255,0.65)"
						/>
					</g>
				</Silhueta>
			</div>
			{/* respingos entrando pela janela */}
			{t >= fx.enche &&
				Array.from({length: 10}, (_, k) => {
					const f = ((t - fx.enche) * 2.2 + random(`sp${k}`)) % 1;
					return <div key={k} style={{position: 'absolute', left: X + W * 0.42 + random(`sx${k}`) * W * 0.25, top: Y + H * 0.2 + f * H * 0.5, width: 12, height: 12, borderRadius: 6, background: 'rgba(170,220,255,0.9)', opacity: 1 - f}} />;
				})}
			{e.texto && t >= fx.enche + 0.8 && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: Y + H + 20, display: 'flex', justifyContent: 'center'}}>
					<PalavraGigante texto={e.texto} tam={cabe(e.texto, 900, 84)} t0={fx.enche + 0.8} inclina={false} />
				</div>
			)}
		</Cena>
	);
};

// ================================================================ PLACA MERCOSUL
const tempoPlaca = (e: Bruto) => ({ini: ta(e.idx) - 0.05, bate: ta(e.bate_idx ?? e.idx) + 0.15, fim: fimDe(e)});

export const sonsPlaca = (e: Bruto): Som[] => {
	const fx = tempoPlaca(e);
	return [
		{t: fx.ini, nome: 'whoosh', vol: 0.35},
		{t: fx.bate - 0.03, nome: 'impacto', vol: 0.55},
		{t: fx.bate + 0.05, nome: 'brilho', vol: 0.3},
		{t: fx.fim, nome: 'whoosh_curto', vol: 0.25},
	];
};

export const Placa: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoPlaca(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const pb = saiRapido(lin(t, fx.ini, fx.bate));
	const tr = tremida(t, fx.bate, 20);
	const texto = (e.texto as string) ?? '';
	const W = 820;
	const H = 270;
	const bateu = t >= fx.bate;
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(), opacity: clamp01(pb * 2)}} />
			<div
				style={{
					position: 'absolute',
					left: 540 - W / 2,
					top: 455 - H / 2,
					width: W,
					height: H,
					borderRadius: 22,
					background: 'linear-gradient(180deg, #ffffff, #e7e7ec)',
					border: '6px solid #1d1d24',
					boxShadow: '0 40px 80px rgba(0,0,0,0.6), 0 0 50px rgba(255,255,255,0.15)',
					overflow: 'hidden',
					transform: `translate(${tr.x}px, ${tr.y}px) perspective(1200px) rotateX(${(1 - pb) * 70}deg) scale(${2 - pb})`,
					opacity: clamp01(pb * 2),
				}}
			>
				<div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 62, background: 'linear-gradient(90deg, #0b3d91, #1d5fd1)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
					<span style={{fontFamily: ARCHIVO, fontSize: 36, color: '#fff', letterSpacing: '0.2em'}}>{(e.topo as string) ?? 'BRASIL'}</span>
					<div style={{position: 'absolute', right: 26, top: 14, width: 48, height: 34, background: '#1a9b45', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
						<div style={{width: 26, height: 26, background: '#ffd34d', transform: 'rotate(45deg) scale(0.75)'}} />
						<div style={{position: 'absolute', width: 14, height: 14, borderRadius: 7, background: '#1d3fae'}} />
					</div>
				</div>
				<div style={{position: 'absolute', left: 0, right: 0, top: 70, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontWeight: 800, fontSize: cabe(texto, W - 80, 160) * 1.15, color: '#16161c', letterSpacing: '0.04em'}}>
					{texto}
				</div>
			</div>
			{bateu && <Estrelas t0={fx.bate} x={540} y={455} n={14} raio={460} />}
			<Clarao forca={0.45 * (1 - lin(t, fx.bate, fx.bate + 0.3)) * (bateu ? 1 : 0)} y={455} />
		</Cena>
	);
};

// ================================================================ VS COM FOTOS
//   esq / dir: {idx, foto, prop, rotulo}; "vence" (esq|dir) e "vence_idx" opcionais; fim_idx
const tempoVsFotos = (e: Bruto) => ({
	esq: ta(e.esq.idx),
	dir: ta(e.dir.idx),
	vence: e.vence as 'esq' | 'dir' | undefined,
	tVence: tOpc(e.vence_idx),
	fim: fimDe(e),
});

export const sonsVsFotos = (e: Bruto): Som[] => {
	const fx = tempoVsFotos(e);
	const s: Som[] = [{t: fx.esq, nome: 'whoosh_curto', vol: 0.35}, {t: fx.dir, nome: 'whoosh_curto', vol: 0.35}, {t: Math.max(fx.esq, fx.dir) + 0.25, nome: 'impacto', vol: 0.5}];
	if (fx.tVence < Infinity) s.push({t: fx.tVence, nome: 'ding', vol: 0.4}, {t: fx.tVence + 0.04, nome: 'brilho', vol: 0.25});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.25});
	return s;
};

export const VsFotos: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoVsFotos(e);
	const ini = Math.min(fx.esq, fx.dir) - 0.05;
	if (t < ini || t > fx.fim + 0.35) return null;
	const decidiu = t >= fx.tVence && fx.vence;
	const tVs = Math.max(fx.esq, fx.dir) + 0.2;
	const pVs = mola(t, tVs, {damping: 9, stiffness: 260, mass: 0.5});
	const lado = (l: Bruto, t0: number, x: number, de: number, nome: 'esq' | 'dir') => {
		if (t < t0) return null;
		const sp = mola(t, t0, {damping: 12, stiffness: 170, mass: 0.7});
		const prop = Number(l.prop ?? 1.5);
		const W = 430;
		const H = Math.min(330, W / prop);
		const Wf = H * prop > W ? W : H * prop;
		const venceu = decidiu && fx.vence === nome;
		const perdeu = decidiu && fx.vence !== nome;
		const cor = venceu ? '255,180,90' : perdeu ? `${VERM}` : '255,255,255';
		return (
			<div style={{position: 'absolute', left: x, top: 215, width: W, opacity: clamp01(sp * 3) * (perdeu ? 0.85 : 1), transform: `perspective(1000px) translateX(${(1 - sp) * de}px) rotateY(${(1 - sp) * (de > 0 ? 35 : -35)}deg) scale(${venceu ? 1.05 : perdeu ? 0.94 : 1})`}}>
				<div style={{width: Wf, height: H, margin: '0 auto', borderRadius: 26, overflow: 'hidden', border: `3px solid rgba(${cor},0.9)`, boxShadow: `0 30px 60px rgba(0,0,0,0.5), 0 0 ${venceu ? 50 : 20}px rgba(${cor},0.5)`}}>
					<Img src={staticFile(`fotos/${l.foto}`)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
				</div>
				<div style={{marginTop: 18, textAlign: 'center', fontFamily: ARCHIVO, fontSize: cabe(l.rotulo ?? '', W, 46), color: venceu ? CLARO : '#fff', textShadow: '0 3px 12px rgba(0,0,0,0.85)', whiteSpace: 'nowrap'}}>{l.rotulo}</div>
			</div>
		);
	};
	return (
		<Cena ini={ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(), opacity: clamp01(mola(t, ini, {damping: 14, stiffness: 150, mass: 0.7}) * 2)}} />
			{lado(e.esq, fx.esq, 70, -220, 'esq')}
			{lado(e.dir, fx.dir, 580, 220, 'dir')}
			{t >= tVs && (
				<div style={{position: 'absolute', left: 540 - 56, top: 330 - 56, width: 112, height: 112, borderRadius: 56, background: 'rgba(12,8,22,0.92)', border: `3px solid ${CLARO}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: ARCHIVO, fontSize: 46, color: '#fff', transform: `scale(${pVs})`, boxShadow: '0 0 30px rgba(255,110,40,0.7)'}}>
					VS
				</div>
			)}
			{t >= tVs && <Estrelas t0={tVs} x={540} y={330} n={8} raio={260} />}
			<Clarao forca={0.3 * (1 - lin(t, tVs, tVs + 0.3)) * (t >= tVs ? 1 : 0)} y={330} />
		</Cena>
	);
};

// ================================================================ SETA (pisca) — 20/10/2026, pedido dele no corte 15 do
// ep. 1 ("ele está falando da seta que indica que vai virar para esquerda ou direita, crie um efeito dessa seta"):
// as duas setas do painel; a do "lado" pisca em VERDE em cada palavra de "piscas" (o "tec, tec" dito) ou sozinha no
// ritmo do pisca (0,5 s) se não tiver "piscas"; no "grita_idx" a seta cresce e solta ondas de som.
//   campos: idx, lado (esq|dir), piscas [idx], grita_idx, rotulo, fim_idx
const VERDE_PISCA = '#2bff7a';
const tempoSeta = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	const fim = fimDe(e);
	const auto = !e.piscas || !(e.piscas as number[]).length;
	const tecs: number[] = auto ? [] : (e.piscas as number[]).map((i) => ta(i));
	if (auto) for (let x = ini + 0.25; x < fim; x += 0.5) tecs.push(x);
	return {ini, fim, tecs, auto, grita: tOpc(e.grita_idx), lado: (e.lado ?? 'esq') as 'esq' | 'dir'};
};

export const sonsSeta = (e: Bruto): Som[] => {
	const fx = tempoSeta(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	fx.tecs.forEach((x) => s.push({t: x, nome: 'clique', vol: fx.auto ? 0.3 : 0.45}));
	if (fx.grita < Infinity) s.push({t: fx.grita, nome: 'impacto_leve', vol: 0.5}, {t: fx.grita + 0.05, nome: 'brilho', vol: 0.25});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.25});
	return s;
};

const SetaForma: React.FC<{dir: 1 | -1; on: number; w: number}> = ({dir, on, w}) => {
	const cor = on > 0 ? VERDE_PISCA : 'rgba(255,255,255,0.25)';
	return (
		<svg width={w} height={w * 0.8} viewBox="0 0 100 80" style={{transform: dir < 0 ? 'scaleX(-1)' : undefined, filter: on > 0 ? `drop-shadow(0 0 ${18 + 22 * on}px ${VERDE_PISCA})` : undefined}}>
			<path
				d="M6 28 L52 28 L52 8 L94 40 L52 72 L52 52 L6 52 Z"
				fill={on > 0 ? `rgba(43,255,122,${0.55 + 0.45 * on})` : 'rgba(43,255,122,0.06)'}
				stroke={cor}
				strokeWidth={4}
				strokeLinejoin="round"
			/>
		</svg>
	);
};

export const Seta: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoSeta(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 14, stiffness: 160, mass: 0.6});
	const ultimo = fx.tecs.filter((x) => x <= t).pop();
	const gritou = t >= fx.grita;
	const piscou = ultimo !== undefined && t - ultimo < 0.3 ? 1 - (t - ultimo) / 0.3 : 0;
	// no "grita" a seta fica acesa, pulsando forte
	const on = gritou ? Math.max(piscou, 0.75 + 0.25 * Math.abs(Math.sin((t - fx.grita) * 7))) : piscou;
	const cresce = gritou ? 1 + 0.3 * mola(t, fx.grita, {damping: 9, stiffness: 220, mass: 0.5}) : 1;
	const ladoX = fx.lado === 'esq' ? 300 : 780;
	const W = 300;
	const nTec = fx.tecs.filter((x) => x <= t).length;
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: fundoEscuro(), opacity: clamp01(sp * 2)}} />
			{e.rotulo && (
				<div style={{position: 'absolute', left: 0, right: 0, top: 205, display: 'flex', justifyContent: 'center'}}>
					<Pilula texto={e.rotulo} t0={fx.ini + 0.1} tam={30} />
				</div>
			)}
			{/* faixa do painel com as duas setas */}
			<div
				style={{
					position: 'absolute',
					left: 120,
					top: 290,
					width: 840,
					height: 330,
					borderRadius: 60,
					background: 'linear-gradient(180deg, #1d1824 0%, #0c0910 100%)',
					border: '3px solid rgba(255,255,255,0.16)',
					boxShadow: '0 40px 80px rgba(0,0,0,0.6), inset 0 0 60px rgba(0,0,0,0.8)',
					opacity: clamp01(sp * 3),
					transform: `perspective(1200px) translateY(${(1 - sp) * 90}px) rotateX(${(1 - sp) * -35}deg)`,
				}}
			/>
			{(['esq', 'dir'] as const).map((l) => {
				const ativa = l === fx.lado;
				const x = l === 'esq' ? 300 : 780;
				const esc = ativa ? cresce : 1;
				return (
					<div
						key={l}
						style={{
							position: 'absolute',
							left: x - W / 2,
							top: 455 - (W * 0.8) / 2,
							width: W,
							opacity: clamp01(sp * 3),
							transform: `scale(${esc})`,
						}}
					>
						<SetaForma dir={l === 'esq' ? -1 : 1} on={ativa ? on : 0} w={W} />
					</div>
				);
			})}
			{/* ondas de som saindo da seta no "grita" */}
			{gritou &&
				[0, 1, 2].map((k) => {
					const q = ((t - fx.grita) * 1.4 + k / 3) % 1;
					const r = 150 + 260 * q;
					return (
						<div
							key={k}
							style={{
								position: 'absolute',
								left: ladoX - r,
								top: 455 - r,
								width: 2 * r,
								height: 2 * r,
								borderRadius: '50%',
								border: `6px solid rgba(43,255,122,${0.75 * (1 - q)})`,
								clipPath: fx.lado === 'esq' ? 'inset(0 50% 0 0)' : 'inset(0 0 0 50%)',
							}}
						/>
					);
				})}
			{/* "TEC" a cada piscada */}
			{!fx.auto && on > 0 && (
				<div
					style={{
						position: 'absolute',
						left: 0,
						right: 0,
						top: 640,
						textAlign: 'center',
						fontFamily: ARCHIVO,
						fontSize: 64,
						color: VERDE_PISCA,
						textShadow: `0 0 24px ${VERDE_PISCA}`,
						opacity: on,
						transform: `scale(${1 + 0.15 * on})`,
					}}
				>
					{Array.from({length: nTec}, () => 'TEC').join(', ')}
				</div>
			)}
		</Cena>
	);
};
