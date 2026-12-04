import React from 'react';
import {AbsoluteFill, spring, useCurrentFrame} from 'remotion';
import {ARCHIVO, MONO} from '../fontes';
import {Bruto, clamp01, FPS, Som, suave, ta, tb, tremida, W} from '../tempo';
import {Clarao} from './Comum';

// EFEITO 3 — relogio contador (o "72h -> 4 min" da referencia) na fala "data e hora pra acabar".
// Conta de 10 ate 0 e zera no fim da frase ("razao"), o anel fica vermelho e pulsa na pausa;
// no "o mundo vai VIRAR" o relogio vira (3D) e mostra um globo girando. Desde o teste 2 fica em cima do podcast.
export const SAIDA_RELOGIO = 0.32;
const CX = W / 2;
const CY = 455;
const ESCALA = 0.78;
const R = 290;
const N = 10;

type TRelogio = {ini: number; zero: number; virar: number; fim: number; titulo: string; sub: string};
export const tempoRelogio = (e: Bruto): TRelogio => ({
	ini: ta(e.idx),
	zero: tb(e.zero_idx),
	// sem virar_idx o relógio NÃO vira globo
	virar: e.virar_idx === undefined ? 1e6 : ta(e.virar_idx),
	fim: ta(e.fim_idx),
	titulo: e.titulo,
	sub: e.sub,
});

export const sonsRelogio = (e: Bruto): Som[] => {
	const fx = tempoRelogio(e);
	const c0 = fx.ini + 0.28;
	return [
		{t: fx.ini, nome: 'whoosh_curto', vol: 0.3},
		...Array.from({length: N}, (_, j) => ({t: c0 + (j * (fx.zero - c0)) / N, nome: j % 2 ? 'tick_b' : 'tick_a', vol: 0.25})),
		{t: fx.zero, nome: 'zero', vol: 0.55},
		...(fx.virar < 1e5 ? [{t: fx.virar - 0.1, nome: 'virar', vol: 0.45}] : []),
		{t: fx.fim, nome: 'whoosh_curto', vol: 0.3},
	];
};

const Globo: React.FC<{t: number}> = ({t}) => {
	const r = 270;
	const fase = t * 2.4;
	const meridianos = [0, 1, 2, 3, 4, 5].map((k) => Math.abs(Math.cos(fase + (k * Math.PI) / 6)) * r);
	const paralelos = [-190, -100, 0, 100, 190];
	// anel em volta (como uma orbita) com um ponto de luz andando
	const orb = t * 2.2;
	const px = Math.cos(orb) * 360;
	const py = Math.sin(orb) * 70;
	return (
		<svg width={760} height={760} viewBox="-380 -380 760 760" style={{overflow: 'visible', filter: 'drop-shadow(0 0 18px rgba(255,120,40,0.8))'}}>
			<g transform="rotate(-18)">
				<ellipse rx={360} ry={70} fill="none" stroke="rgba(255,178,122,0.55)" strokeWidth={3} strokeDasharray="10 14" />
				{py < 0 && <circle cx={px} cy={py} r={9} fill="#fff" style={{filter: 'drop-shadow(0 0 10px #ffb27a)'}} />}
			</g>
			<defs>
				<linearGradient id="gGlobo" x1="0" y1="0" x2="1" y2="1">
					<stop offset="0%" stopColor="#ffb27a" />
					<stop offset="100%" stopColor="#6d7cff" />
				</linearGradient>
				<radialGradient id="gEsfera" cx="0.38" cy="0.32" r="0.8">
					<stop offset="0%" stopColor="rgba(255,150,80,0.35)" />
					<stop offset="100%" stopColor="rgba(40,30,90,0.15)" />
				</radialGradient>
			</defs>
			<g transform="rotate(-18)">
				<circle r={r} fill="url(#gEsfera)" stroke="url(#gGlobo)" strokeWidth={6} />
				{meridianos.map((rx, k) => (
					<ellipse key={k} rx={rx} ry={r} fill="none" stroke="url(#gGlobo)" strokeWidth={3} opacity={0.75} />
				))}
				{paralelos.map((y) => {
					const meia = Math.sqrt(r * r - y * y);
					return <ellipse key={y} cx={0} cy={y} rx={meia} ry={meia * 0.16} fill="none" stroke="url(#gGlobo)" strokeWidth={3} opacity={0.7} />;
				})}
			</g>
			<g transform="rotate(-18)">
				{py >= 0 && <circle cx={px} cy={py} r={9} fill="#fff" style={{filter: 'drop-shadow(0 0 10px #ffb27a)'}} />}
			</g>
		</svg>
	);
};

export const Relogio: React.FC<{e: Bruto}> = ({e}) => {
	const fx = tempoRelogio(e);
	const frame = useCurrentFrame();
	const t = frame / FPS;
	if (t < fx.ini || t > fx.fim + SAIDA_RELOGIO) return null;
	const loc = t - fx.ini;
	const f0 = frame - Math.round(fx.ini * FPS);
	const entra = spring({frame: f0, fps: FPS, config: {damping: 14, stiffness: 150, mass: 0.7}});
	const sai = clamp01((t - fx.fim) / SAIDA_RELOGIO);

	// contagem: 10 -> 0, terminando no fim da palavra "razao"
	const c0 = fx.ini + 0.28;
	const p = clamp01((t - c0) / (fx.zero - c0));
	const digito = t >= fx.zero ? 0 : Math.ceil(N * (1 - p) - 1e-6);
	const zerou = t >= fx.zero;
	const desenha = suave(loc / 0.28);
	const resto = zerou ? 1 : Math.min(desenha, 1 - p);
	const pz = (t - fx.zero) / 0.3;
	const batida = zerou ? 0.55 + 0.45 * Math.abs(Math.sin((t - fx.zero) * Math.PI * 1.6)) : 1;
	const glitch = zerou && pz < 1 ? 12 * (1 - pz) : 0;
	const treme = tremida(t, fx.zero, 18);

	// virar: o relogio gira e mostra o globo
	const giro = 180 * suave((t - fx.virar + 0.05) / 0.55);
	const verde = Boolean(e.zero_verde); // 19/10/2026: "quando termina o tempo, em vez de vermelho podia ficar verde"
	const corZ = verde ? '#2bff7a' : '#ff2d2d';
	const cor = zerou ? corZ : 'url(#gArco)';
	const circ = 2 * Math.PI * R;
	const ang = -Math.PI / 2 + 2 * Math.PI * resto;
	const ticks = Array.from({length: 72}, (_, k) => k);

	const relogioTxt = `00:00:${String(digito).padStart(2, '0')}`;
	const dig: React.CSSProperties = {position: 'absolute', left: 0, right: 0, top: 326, textAlign: 'center', fontFamily: MONO, fontWeight: 800, fontSize: 96, letterSpacing: '0.02em'};

	return (
		<AbsoluteFill
			style={{
				opacity: 1 - Math.pow(sai, 1.3),
				filter: `blur(${16 * sai}px)`,
				transform: `scale(${1 + 1.6 * sai * sai}) translate(${treme.x}px, ${treme.y}px)`,
				transformOrigin: `50% ${CY}px`,
			}}
		>
			<div
				style={{
					position: 'absolute',
					left: CX - 380,
					top: CY - 380,
					width: 760,
					height: 760,
					perspective: 1400,
					opacity: clamp01(f0 / 4),
					transform: `scale(${ESCALA * (0.55 + 0.45 * entra)})`,
				}}
			>
				<div style={{position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `rotateY(${giro}deg)`}}>
					{/* frente: o relogio */}
					<div style={{position: 'absolute', inset: 0, backfaceVisibility: 'hidden'}}>
						<svg width={760} height={760} viewBox="-380 -380 760 760" style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
							<defs>
								<linearGradient id="gArco" x1="0" y1="0" x2="1" y2="1">
									<stop offset="0%" stopColor="#ffd25a" />
									<stop offset="100%" stopColor="#ff5a1f" />
								</linearGradient>
							</defs>
							<g transform={`rotate(${loc * 10})`}>
								{ticks.map((k) => {
									const a = (k / 72) * 2 * Math.PI;
									const longo = k % 6 === 0;
									const r1 = longo ? 322 : 334;
									return (
										<line
											key={k}
											x1={Math.cos(a) * r1}
											y1={Math.sin(a) * r1}
											x2={Math.cos(a) * 350}
											y2={Math.sin(a) * 350}
											stroke={`rgba(255,255,255,${longo ? 0.55 : 0.28})`}
											strokeWidth={longo ? 4 : 2.5}
										/>
									);
								})}
							</g>
							<circle r={R} fill="rgba(10,8,20,0.55)" stroke="rgba(255,255,255,0.12)" strokeWidth={14} />
							<circle
								r={R}
								fill="none"
								stroke={cor}
								strokeWidth={14}
								strokeLinecap="round"
								strokeDasharray={circ}
								strokeDashoffset={circ * (1 - resto)}
								transform="rotate(-90)"
								opacity={batida}
								style={{filter: `drop-shadow(0 0 14px ${zerou ? (verde ? 'rgba(43,255,122,0.95)' : 'rgba(255,40,40,0.95)') : 'rgba(255,140,40,0.9)'})`}}
							/>
							{!zerou && resto > 0.01 && <circle cx={Math.cos(ang) * R} cy={Math.sin(ang) * R} r={13} fill="#fff" style={{filter: 'drop-shadow(0 0 10px #ffb27a)'}} />}
						</svg>
						<div style={{position: 'absolute', left: 0, right: 0, top: 232, textAlign: 'center', fontFamily: ARCHIVO, fontSize: 46, letterSpacing: '0.06em', color: '#fff'}}>
							{fx.titulo}
						</div>
						{glitch > 0 && (
							<>
								<div style={{...dig, color: 'rgba(255,40,90,0.9)', transform: `translateX(${-glitch}px)`, mixBlendMode: 'screen'}}>{relogioTxt}</div>
								<div style={{...dig, color: 'rgba(40,200,255,0.9)', transform: `translateX(${glitch}px)`, mixBlendMode: 'screen'}}>{relogioTxt}</div>
							</>
						)}
						<div style={{...dig, color: zerou ? (verde ? '#2bff7a' : '#ff3b30') : '#ffffff', textShadow: zerou ? (verde ? '0 0 30px rgba(43,255,122,0.9)' : '0 0 30px rgba(255,40,40,0.9)') : '0 0 24px rgba(255,140,60,0.6)'}}>
							{relogioTxt}
						</div>
						<div style={{position: 'absolute', left: 0, right: 0, top: 476, textAlign: 'center', fontFamily: MONO, fontWeight: 500, fontSize: 26, letterSpacing: '0.3em', color: zerou ? (verde ? '#9dffc0' : '#ff8a80') : '#ffb27a'}}>
							{fx.sub}
						</div>
					</div>
					{/* verso: o globo */}
					<div style={{position: 'absolute', inset: 0, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
						<Globo t={t} />
					</div>
				</div>
			</div>
			{zerou && pz < 1 && <Clarao forca={0.45 * (1 - pz)} cor={verde ? "43,255,122" : "255,60,50"} y={CY} />}
		</AbsoluteFill>
	);
};
