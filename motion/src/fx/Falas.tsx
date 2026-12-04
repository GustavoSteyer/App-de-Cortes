import React from 'react';
import {useCurrentFrame} from 'remotion';
import {ARCHIVO} from '../fontes';
import {cabe, Bruto, clamp01, FPS, lin, mola, Som, suave, ta, tfim} from '../tempo';
import {LARANJA, Moldura, str, VERMELHO} from './Economia';

// EFEITOS NOVOS de 02/12/2026: entram no lugar do "mandato" (blocos ANO 1 … ANO 4), que ele achou horrível e "nada a ver".
// Usam os MESMOS campos do mandato (trocar só o "tipo"); o texto de cada item é exatamente o que a pessoa fala.
//   conversa -> tela de conversa de celular: cada frase entra como mensagem (com os "três pontinhos" antes), alternando
//               os lados; "lado": esq | dir força o lado; "cor": bom (destaque) | ruim (vermelho) | neutro.
//               {"tipo":"conversa","idx","rotulo","anos":[{"idx","rotulo","cor","lado"}] (2 a 4),"fim_idx"}
//   mapa     -> mapa de ideias: o "rotulo" fica no círculo do meio e cada item sai dele por uma linha, na palavra dele.
//               {"tipo":"mapa","idx","rotulo","anos":[{"idx","rotulo","cor"}] (2 a 4),"fim_idx"}
const lista = (v: unknown): Bruto[] => (Array.isArray(v) ? (v as Bruto[]) : []);

const itens = (e: Bruto, ini: number) =>
	lista(e.anos ?? e.itens)
		.slice(0, 4)
		.map((a, k) => ({
			t: Math.max(a.idx !== undefined ? ta(a.idx) : ini + 0.3 + 0.5 * k, ini + 0.25 + 0.2 * k),
			texto: str(a.rotulo ?? a.texto),
			cor: str(a.cor, 'neutro'),
			lado: str(a.lado, ''),
		}));

// ================================================================ CONVERSA (mensagens de celular)
const tempoConv = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	return {ini, msgs: itens(e, ini), fim: tfim(e.fim_idx)};
};

export const sonsConversa = (e: Bruto): Som[] => {
	const fx = tempoConv(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.28}];
	fx.msgs.forEach((m) => s.push({t: m.t, nome: 'clique', vol: 0.3}));
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

const Pontinhos: React.FC<{t: number}> = ({t}) => (
	<div style={{display: 'flex', gap: 10, padding: '22px 28px', borderRadius: 30, background: '#262b36'}}>
		{[0, 1, 2].map((k) => (
			<div key={k} style={{width: 16, height: 16, borderRadius: 8, background: '#fff', opacity: 0.35 + 0.65 * Math.max(0, Math.sin(t * 9 - k * 0.9)), transform: `translateY(${-6 * Math.max(0, Math.sin(t * 9 - k * 0.9))}px)`}} />
		))}
	</div>
);

export const Conversa: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoConv(e);
	if (t < fx.ini || t > fx.fim + 0.35 || !fx.msgs.length) return null;
	const n = fx.msgs.length;
	const lado = (k: number) => (fx.msgs[k].lado === 'esq' || fx.msgs[k].lado === 'dir' ? fx.msgs[k].lado : k % 2 === 0 ? 'esq' : 'dir');
	const prox = fx.msgs.find((m) => t < m.t && m.t - t < 0.55);
	const proxK = prox ? fx.msgs.indexOf(prox) : -1;
	const tam = n === 4 ? 38 : 44;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			{/* tela do celular: já nasce do tamanho final (as mensagens que ainda não entraram guardam o lugar) */}
			<div style={{position: 'absolute', left: 120, top: 250, width: 840, display: 'flex', flexDirection: 'column', gap: n === 4 ? 14 : 20, padding: '26px 30px', boxSizing: 'border-box', borderRadius: 40, background: 'rgba(14,16,22,0.88)', border: '3px solid rgba(255,255,255,0.16)', boxShadow: '0 20px 40px rgba(0,0,0,0.55)'}}>
				{fx.msgs.map((m, k) => {
					const vis = t >= m.t;
					const p = vis ? mola(t, m.t, {damping: 13, stiffness: 220, mass: 0.55}) : 0;
					const dir = lado(k) === 'dir';
					const borda = m.cor === 'ruim' ? VERMELHO : m.cor === 'bom' ? LARANJA : 'transparent';
					const fundo = dir ? (m.cor === 'ruim' ? '#5a1d1a' : '#1f5c45') : m.cor === 'ruim' ? '#4a1c1a' : '#2b303c';
					return (
						<div key={k} style={{position: 'relative', display: 'flex', justifyContent: dir ? 'flex-end' : 'flex-start'}}>
							<div
								style={{
									maxWidth: 600,
									padding: '18px 30px',
									borderRadius: 30,
									borderBottomLeftRadius: dir ? 30 : 6,
									borderBottomRightRadius: dir ? 6 : 30,
									background: fundo,
									border: `3px solid ${borda}`,
									boxShadow: m.cor === 'bom' ? `0 0 22px ${LARANJA}` : '0 8px 18px rgba(0,0,0,0.45)',
									fontFamily: ARCHIVO,
									fontSize: m.texto.length > 22 ? tam - 6 : tam,
									lineHeight: 1.1,
									color: '#fff',
									opacity: clamp01(p * 3),
									transform: `translateY(${26 * (1 - clamp01(p))}px) scale(${0.7 + 0.3 * p})`,
									transformOrigin: dir ? 'right bottom' : 'left bottom',
								}}
							>
								{m.texto}
								{dir && <span style={{fontSize: 22, marginLeft: 14, color: '#7fd4ff', opacity: 0.9}}>✓✓</span>}
							</div>
							{!vis && k === proxK && (
								<div style={{position: 'absolute', top: 0, left: dir ? undefined : 0, right: dir ? 0 : undefined, opacity: clamp01((t - (m.t - 0.55)) * 6)}}>
									<Pontinhos t={t} />
								</div>
							)}
						</div>
					);
				})}
			</div>
		</Moldura>
	);
};

// ================================================================ MAPA (mapa de ideias)
const tempoMapa = (e: Bruto) => {
	const ini = ta(e.idx) - 0.05;
	return {ini, nos: itens(e, ini), centro: str(e.rotulo ?? e.centro), fim: tfim(e.fim_idx)};
};

export const sonsMapa = (e: Bruto): Som[] => {
	const fx = tempoMapa(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.28}];
	fx.nos.forEach((x, k) => s.push({t: x.t, nome: 'deslize', vol: 0.22}, {t: x.t + 0.25, nome: k === fx.nos.length - 1 ? 'ding' : 'clique', vol: 0.26}));
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};

const CX = 540;
const CY = 470;
const POS: Record<number, {x: number; y: number}[]> = {
	1: [{x: 540, y: 670}],
	2: [{x: 215, y: 470}, {x: 865, y: 470}],
	3: [{x: 215, y: 330}, {x: 865, y: 330}, {x: 540, y: 670}],
	4: [{x: 225, y: 310}, {x: 855, y: 310}, {x: 225, y: 640}, {x: 855, y: 640}],
};

export const Mapa: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoMapa(e);
	if (t < fx.ini || t > fx.fim + 0.35 || !fx.nos.length) return null;
	const pos = POS[fx.nos.length] ?? POS[4];
	const pC = mola(t, fx.ini + 0.05, {damping: 12, stiffness: 170, mass: 0.6});
	const pulso = 1 + 0.03 * Math.sin(t * 4);
	return (
		// o rótulo vai no círculo do meio (sem a pílula de cima, para não repetir)
		<Moldura e={{...e, rotulo: undefined}} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				{fx.nos.map((x, k) => {
					const c = pos[k];
					const pL = suave(lin(t, x.t - 0.05, x.t + 0.25));
					if (pL <= 0) return null;
					const cor = x.cor === 'ruim' ? VERMELHO : LARANJA;
					return (
						<g key={k}>
							<line x1={CX} y1={CY} x2={CX + (c.x - CX) * pL} y2={CY + (c.y - CY) * pL} stroke={cor} strokeWidth={5} strokeLinecap="round" opacity={0.85} />
							{pL < 1 && <circle cx={CX + (c.x - CX) * pL} cy={CY + (c.y - CY) * pL} r={10} fill="#fff" />}
						</g>
					);
				})}
				<g transform={`translate(${CX},${CY}) scale(${pC * pulso})`}>
					<circle r={118} fill="rgba(12,8,22,0.92)" stroke={LARANJA} strokeWidth={6} style={{filter: `drop-shadow(0 0 18px ${LARANJA})`}} />
				</g>
			</svg>
			{/* texto do meio */}
			<div style={{position: 'absolute', left: CX - 105, top: CY - 105, width: 210, height: 210, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontFamily: ARCHIVO, fontSize: fx.centro.length > 16 ? 28 : 34, lineHeight: 1.08, color: '#fff', opacity: clamp01(pC * 2), transform: `scale(${pC})`}}>
				{fx.centro}
			</div>
			{/* cada ideia */}
			{fx.nos.map((x, k) => {
				const c = pos[k];
				const p = mola(t, x.t + 0.2, {damping: 11, stiffness: 210, mass: 0.55});
				if (p <= 0) return null;
				const bom = x.cor === 'bom';
				const ruim = x.cor === 'ruim';
				return (
					<div
						key={k}
						style={{
							position: 'absolute',
							left: c.x - 165,
							top: c.y - 60,
							width: 330,
							minHeight: 120,
							boxSizing: 'border-box',
							padding: '14px 18px',
							display: 'flex',
							alignItems: 'center',
							justifyContent: 'center',
							textAlign: 'center',
							borderRadius: 24,
							background: bom ? 'rgba(255,138,61,0.30)' : ruim ? 'rgba(255,59,48,0.22)' : 'rgba(12,8,22,0.9)',
							border: `4px solid ${ruim ? VERMELHO : LARANJA}`,
							boxShadow: bom ? `0 0 22px ${LARANJA}` : '0 10px 22px rgba(0,0,0,0.5)',
							fontFamily: ARCHIVO,
							fontSize: cabe(x.texto, 282, x.texto.length > 18 ? 30 : 36),
							lineHeight: 1.08,
							color: '#fff',
							opacity: clamp01(p * 3),
							transform: `scale(${0.5 + 0.5 * p})`,
						}}
					>
						{x.texto}
					</div>
				);
			})}
		</Moldura>
	);
};
