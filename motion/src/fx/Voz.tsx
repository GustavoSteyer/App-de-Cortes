import React from 'react';
import {useCurrentFrame} from 'remotion';
import {ARCHIVO} from '../fontes';
import {Bruto, clamp01, FPS, lin, mola, Som, suave, ta, tfim} from '../tempo';
import {AMARELO, BRANCO, CINZA, LARANJA, Moeda, Moldura, num, sombra, str, Texto, tOpc, VERMELHO} from './Economia';

// EFEITOS NOVOS de 03/12/2026 (episódio 1 de finanças, podcast "A Voz" com a Raquel). Ele aprovou: "pode criar todos".
// Todos os textos vêm do efeitos.json (nunca escrever o que não foi dito). Campo opcional nunca é obrigatório.
//   fatura     -> fatura do cartão: linhas entrando, carimbo de JUROS e total em vermelho
//                 {"tipo":"fatura","idx","rotulo","linhas":[{"idx","texto","valor"}] (até 4),"juros":{"idx","texto"},"total":{"idx","texto"},"fim_idx"}
//   balde      -> balde do mês: o que ENTRA enche, o que SAI esvazia; se sai mais que entra, fica vermelho e treme
//                 {"tipo":"balde","idx","rotulo","entra":{"idx","texto"},"sai":{"idx","texto"},"falta":{"idx","texto"},"fim_idx"}
//   potes      -> potes enchendo, um por parte do dinheiro (pct = NÚMERO dito; sem pct o pote enche sem número)
//                 {"tipo":"potes","idx","rotulo","potes":[{"idx","rotulo","pct"}] (2 a 4),"fim_idx"}
//   dobra      -> pilha de moedas + contador de anos; no "dobrou" a pilha fica com o dobro
//                 {"tipo":"dobra","idx","rotulo","inicio":{"texto"},"taxa":{"idx","texto"},"anos":{"idx","ate","sufixo"},"dobrou":{"idx","texto"},"fim_idx"}
//   anuncio    -> celular com anúncio prometendo rendimento; no "racha_idx" a tela racha e aparece o aviso
//                 {"tipo":"anuncio","idx","rotulo","promessa","sub","racha_idx","racha_texto","fim_idx"}
//   carteiras  -> carteira dele + carteira dela entram; no "junta" viram uma só com o total
//                 {"tipo":"carteiras","idx","rotulo","esq":{"idx","rotulo","valor"},"dir":{"idx","rotulo","valor"},"junta":{"idx","valor","texto"},"fim_idx"}
//   juroszero  -> carro com etiqueta pendurada; no "vira_idx" a etiqueta gira e mostra o verso vermelho
//                 {"tipo":"juroszero","idx","rotulo","etiqueta","vira_idx","verso","fim_idx"}
//   galinha    -> galinha botando ovos de ouro; cada "ovos" sai para uma conta; no "para_idx" ela apaga e não bota mais
//                 {"tipo":"galinha","idx","rotulo","ovos":[{"idx","texto"}] (até 3),"para_idx","para_texto","fim_idx"}
//   lojas      -> lojinhas aparecendo até "ate" + barra do LUCRO; no "lucro.idx" a barra encolhe e fica vermelha
//                 {"tipo":"lojas","idx","rotulo","lojas":{"idx","ate"},"lucro":{"idx","texto"},"fim_idx"}
const lista = (v: unknown): Bruto[] => (Array.isArray(v) ? (v as Bruto[]) : []);
const fim = (e: Bruto) => tfim(e.fim_idx);
const ini = (e: Bruto) => ta(e.idx) - 0.05;
const fora = (t: number, e: Bruto) => t < ini(e) || t > fim(e) + 0.35;
const tam = (s: string, g: number, m: number, p: number) => (s.length > 16 ? p : s.length > 9 ? m : g);

// ================================================================ FATURA
const tempoFatura = (e: Bruto) => {
	const i0 = ini(e);
	return {
		ini: i0,
		linhas: lista(e.linhas)
			.slice(0, 4)
			.map((x, k) => ({t: x.idx !== undefined ? ta(x.idx) : i0 + 0.3 + 0.35 * k, texto: str(x.texto), valor: str(x.valor)})),
		juros: e.juros ? {t: tOpc(e.juros.idx), texto: str(e.juros.texto, 'JUROS')} : null,
		total: e.total ? {t: tOpc(e.total.idx), texto: str(e.total.texto)} : null,
		fim: fim(e),
	};
};
export const sonsFatura = (e: Bruto): Som[] => {
	const fx = tempoFatura(e);
	const s: Som[] = [{t: fx.ini, nome: 'pagina', vol: 0.3}];
	fx.linhas.forEach((l) => l.t < Infinity && s.push({t: l.t, nome: 'escrever', vol: 0.25}));
	if (fx.juros && fx.juros.t < Infinity) s.push({t: fx.juros.t, nome: 'baque', vol: 0.32});
	if (fx.total && fx.total.t < Infinity) s.push({t: fx.total.t, nome: 'ding', vol: 0.22});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};
export const Fatura: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tempoFatura(e);
	const X = 290;
	const W = 500;
	const p0 = mola(t, fx.ini, {damping: 14, stiffness: 150, mass: 0.7});
	const pj = fx.juros && fx.juros.t < Infinity ? mola(t, fx.juros.t, {damping: 9, stiffness: 260, mass: 0.5}) : 0;
	const pt = fx.total && fx.total.t < Infinity ? clamp01(mola(t, fx.total.t) * 2) : 0;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<div
				style={{
					position: 'absolute',
					left: X,
					top: 235,
					width: W,
					height: 460,
					background: '#f4f1ea',
					borderRadius: '14px 14px 0 0',
					boxShadow: '0 24px 50px rgba(0,0,0,0.6)',
					transform: `translateY(${60 * (1 - clamp01(p0))}px)`,
					opacity: clamp01(p0 * 2),
					clipPath: 'polygon(0 0,100% 0,100% 96%,95% 100%,90% 96%,85% 100%,80% 96%,75% 100%,70% 96%,65% 100%,60% 96%,55% 100%,50% 96%,45% 100%,40% 96%,35% 100%,30% 96%,25% 100%,20% 96%,15% 100%,10% 96%,5% 100%,0 96%)',
				}}
			>
				<div style={{display: 'flex', alignItems: 'center', gap: 16, padding: '24px 28px 14px 28px', borderBottom: '3px dashed #bbb'}}>
					<div style={{width: 74, height: 48, borderRadius: 8, background: `linear-gradient(135deg, ${LARANJA}, #b35400)`, position: 'relative'}}>
						<div style={{position: 'absolute', left: 10, top: 14, width: 16, height: 12, borderRadius: 3, background: AMARELO}} />
					</div>
					<div style={{fontFamily: ARCHIVO, fontSize: 36, color: '#222'}}>FATURA DO CARTÃO</div>
				</div>
				{fx.linhas.map((l, k) => {
					const p = mola(t, l.t, {damping: 14, stiffness: 200, mass: 0.6});
					if (p <= 0) return null;
					return (
						<div key={k} style={{display: 'flex', justifyContent: 'space-between', padding: '16px 28px', fontFamily: ARCHIVO, fontSize: 32, color: '#333', opacity: clamp01(p * 2), transform: `translateX(${-30 * (1 - clamp01(p))}px)`}}>
							<span>{l.texto}</span>
							<span>{l.valor}</span>
						</div>
					);
				})}
				{fx.total && pt > 0 && (
					<div style={{position: 'absolute', left: 0, right: 0, bottom: 40, display: 'flex', justifyContent: 'space-between', padding: '14px 28px', borderTop: '4px solid #222', fontFamily: ARCHIVO, fontSize: 40, color: VERMELHO, opacity: pt}}>
						<span>TOTAL</span>
						<span>{fx.total.texto}</span>
					</div>
				)}
			</div>
			{fx.juros && pj > 0 && (
				<div
					style={{
						position: 'absolute',
						left: 540 - 220,
						top: 445,
						width: 440,
						textAlign: 'center',
						fontFamily: ARCHIVO,
						fontSize: tam(fx.juros.texto, 76, 58, 44),
						color: VERMELHO,
						border: `8px solid ${VERMELHO}`,
						borderRadius: 18,
						padding: '6px 10px',
						background: 'rgba(255,255,255,0.15)',
						transform: `rotate(-12deg) scale(${2.2 - 1.2 * clamp01(pj)})`,
						opacity: clamp01(pj * 3),
					}}
				>
					{fx.juros.texto}
				</div>
			)}
		</Moldura>
	);
};

// ================================================================ BALDE
const tempoBalde = (e: Bruto) => {
	const i0 = ini(e);
	return {
		ini: i0,
		entra: {t: e.entra?.idx !== undefined ? ta(e.entra.idx) : i0 + 0.3, texto: str(e.entra?.texto)},
		sai: {t: tOpc(e.sai?.idx), texto: str(e.sai?.texto)},
		falta: e.falta ? {t: tOpc(e.falta.idx), texto: str(e.falta.texto)} : null,
		fim: fim(e),
	};
};
export const sonsBalde = (e: Bruto): Som[] => {
	const fx = tempoBalde(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}, {t: fx.entra.t, nome: 'carga', vol: 0.25}];
	if (fx.sai.t < Infinity) s.push({t: fx.sai.t, nome: 'zero', vol: 0.28});
	if (fx.falta && fx.falta.t < Infinity) s.push({t: fx.falta.t, nome: 'baque', vol: 0.3});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};
export const Balde: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tempoBalde(e);
	const enche = suave(lin(t, fx.entra.t, fx.entra.t + 1.0));
	const esvazia = fx.sai.t < Infinity ? suave(lin(t, fx.sai.t, fx.sai.t + 1.2)) : 0;
	const nivel = 0.78 * enche * (1 - esvazia);
	const vermelho = esvazia > 0.85 ? 1 : 0;
	const treme = vermelho ? Math.sin(t * 40) * 5 * (1 - lin(t, fx.sai.t + 1.2, fx.sai.t + 2.2)) : 0;
	// balde: topo y 270 (larg 360), fundo y 640 (larg 270), centro x 540
	const Y0 = 340;
	const Y1 = 650;
	const wTopo = 340;
	const wFundo = 270;
	const yAgua = Y1 - (Y1 - Y0) * nivel;
	const larg = (y: number) => wFundo + ((wTopo - wFundo) * (Y1 - y)) / (Y1 - Y0);
	const corBalde = vermelho ? VERMELHO : BRANCO;
	const jatoE = fx.entra.t <= t && enche < 1;
	const jatoS = fx.sai.t <= t && esvazia < 1;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0, transform: `translateX(${treme}px)`}}>
				{jatoE && <rect x={530} y={250} width={20} height={yAgua - 250} rx={10} fill="#4aa3ff" opacity={0.9} />}
				{nivel > 0.005 && (
					<path d={`M ${540 - larg(yAgua) / 2} ${yAgua} L ${540 + larg(yAgua) / 2} ${yAgua} L ${540 + wFundo / 2} ${Y1} L ${540 - wFundo / 2} ${Y1} Z`} fill="#4aa3ff" opacity={0.85} />
				)}
				<path d={`M ${540 - wTopo / 2} ${Y0} L ${540 + wTopo / 2} ${Y0} L ${540 + wFundo / 2} ${Y1} L ${540 - wFundo / 2} ${Y1} Z`} fill="none" stroke={corBalde} strokeWidth={12} strokeLinejoin="round" />
				<path d={`M ${540 - wTopo / 2 + 10} ${Y0} Q 540 ${Y0 - 80} ${540 + wTopo / 2 - 10} ${Y0}`} fill="none" stroke={corBalde} strokeWidth={7} />
				{jatoS && <path d={`M ${540 + wFundo / 2 - 30} ${Y1} Q ${700} ${Y1 + 20} ${740} ${Y1 + 90}`} stroke="#4aa3ff" strokeWidth={22} fill="none" strokeLinecap="round" opacity={0.9} />}
				{vermelho > 0 && <text x={540} y={(Y0 + Y1) / 2 + 30} textAnchor="middle" fontFamily={ARCHIVO} fontSize={110} fill={VERMELHO}>!</text>}
			</svg>
			<Texto t={t} t0={fx.entra.t} x={230} y={380} texto={fx.entra.texto} tam={tam(fx.entra.texto, 44, 36, 30)} caixa />
			{fx.sai.t < Infinity && <Texto t={t} t0={fx.sai.t} x={850} y={600} texto={fx.sai.texto} tam={tam(fx.sai.texto, 44, 36, 30)} caixa borda={VERMELHO} />}
			{fx.falta && fx.falta.t < Infinity && <Texto t={t} t0={fx.falta.t} x={540} y={540} texto={fx.falta.texto} tam={44} caixa borda={VERMELHO} cor={VERMELHO} />}
		</Moldura>
	);
};

// ================================================================ POTES
const tempoPotes = (e: Bruto) => {
	const i0 = ini(e);
	return {
		ini: i0,
		potes: lista(e.potes)
			.slice(0, 4)
			.map((x, k) => ({t: x.idx !== undefined ? ta(x.idx) : i0 + 0.3 + 0.4 * k, rotulo: str(x.rotulo), pct: typeof x.pct === 'number' ? x.pct : null})),
		fim: fim(e),
	};
};
export const sonsPotes = (e: Bruto): Som[] => {
	const fx = tempoPotes(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	fx.potes.forEach((p) => p.t < Infinity && s.push({t: p.t + 0.1, nome: 'tick_a', vol: 0.3}, {t: p.t + 0.7, nome: 'clique', vol: 0.22}));
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};
export const Potes: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tempoPotes(e);
	const n = fx.potes.length;
	if (!n) return null;
	const W = n === 4 ? 190 : 230;
	const gap = n === 4 ? 42 : 60;
	const total = n * W + (n - 1) * gap;
	const maxPct = Math.max(1, ...fx.potes.map((p) => p.pct ?? 0));
	const Y0 = 300;
	const Y1 = 610;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				{fx.potes.map((p, k) => {
					const x = 540 - total / 2 + k * (W + gap);
					const ap = mola(t, p.t - 0.25, {damping: 13, stiffness: 180, mass: 0.6});
					const enche = suave(lin(t, p.t, p.t + 0.8));
					const alvo = p.pct !== null ? 0.25 + (0.7 * p.pct) / maxPct : 0.55;
					const h = (Y1 - Y0 - 20) * alvo * enche;
					const aceso = p.t <= t;
					return (
						<g key={k} opacity={clamp01(ap * 2)} transform={`translate(0 ${30 * (1 - clamp01(ap))})`}>
							<rect x={x} y={Y1 - h} width={W} height={h} rx={10} fill={LARANJA} opacity={0.85} />
							{enche > 0 && enche < 1 && [0, 1, 2].map((m) => <Moeda key={m} x={x + W / 2 + (m - 1) * 40} y={Y0 - 40 + ((t * 600 + m * 90) % (Y1 - Y0))} r={16} />)}
							<rect x={x} y={Y0} width={W} height={Y1 - Y0} rx={22} fill="none" stroke={aceso ? '#fff' : CINZA} strokeWidth={7} />
							<rect x={x - 10} y={Y0 - 26} width={W + 20} height={30} rx={10} fill={aceso ? '#fff' : CINZA} />
							{p.pct !== null && enche > 0.2 && (
								<text x={x + W / 2} y={h > 90 ? Y1 - h + 56 : Y1 - h - 14} textAnchor="middle" fontFamily={ARCHIVO} fontSize={52} fill="#fff" style={{filter: 'drop-shadow(0 3px 6px #000)'}}>
									{Math.round(p.pct * enche)}%
								</text>
							)}
						</g>
					);
				})}
			</svg>
			{fx.potes.map((p, k) => {
				const x = 540 - total / 2 + k * (W + gap);
				const ap = mola(t, p.t - 0.25, {damping: 13, stiffness: 180, mass: 0.6});
				return (
					<div key={k} style={{position: 'absolute', left: x - 30, width: W + 60, top: Y1 + 18, textAlign: 'center', fontFamily: ARCHIVO, fontSize: tam(p.rotulo, 36, 30, 25), lineHeight: 1.05, color: '#fff', textShadow: sombra, opacity: clamp01(ap * 2)}}>
						{p.rotulo}
					</div>
				);
			})}
		</Moldura>
	);
};

// ================================================================ DOBRA (regra dos 72)
const tempoDobra = (e: Bruto) => {
	const i0 = ini(e);
	return {
		ini: i0,
		inicio: str(e.inicio?.texto),
		taxa: e.taxa ? {t: tOpc(e.taxa.idx), texto: str(e.taxa.texto)} : null,
		anos: {t: e.anos?.idx !== undefined ? ta(e.anos.idx) : Infinity, ate: num(e.anos?.ate, 0), sufixo: str(e.anos?.sufixo, 'ANOS')},
		dobrou: e.dobrou ? {t: tOpc(e.dobrou.idx), texto: str(e.dobrou.texto)} : null,
		fim: fim(e),
	};
};
export const sonsDobra = (e: Bruto): Som[] => {
	const fx = tempoDobra(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	if (fx.taxa && fx.taxa.t < Infinity) s.push({t: fx.taxa.t, nome: 'clique', vol: 0.25});
	if (fx.anos.t < Infinity) s.push({t: fx.anos.t, nome: 'tick_a', vol: 0.25}, {t: fx.anos.t + 0.6, nome: 'tick_b', vol: 0.25});
	if (fx.dobrou && fx.dobrou.t < Infinity) s.push({t: fx.dobrou.t, nome: 'sucesso', vol: 0.25});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};
export const Dobra: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tempoDobra(e);
	const conta = fx.anos.t < Infinity ? Math.round(fx.anos.ate * suave(lin(t, fx.anos.t, fx.anos.t + 1.4))) : 0;
	const dob = fx.dobrou && fx.dobrou.t < Infinity ? suave(lin(t, fx.dobrou.t, fx.dobrou.t + 0.8)) : 0;
	const base = 6;
	const nMoedas = base + Math.round(base * dob);
	const X = 330;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				{Array.from({length: nMoedas}).map((_, k) => {
					const nova = k >= base;
					const p = nova ? mola(t, (fx.dobrou?.t ?? 0) + (k - base) * 0.08, {damping: 12, stiffness: 220, mass: 0.5}) : mola(t, fx.ini + k * 0.05);
					const y = 580 - k * 26 - 80 * (1 - clamp01(p));
					return (
						<g key={k} opacity={clamp01(p * 2)}>
							<ellipse cx={X} cy={y + 8} rx={92} ry={24} fill="#b8860b" />
							<ellipse cx={X} cy={y} rx={92} ry={24} fill={nova ? LARANJA : AMARELO} stroke="#7a5a00" strokeWidth={3} />
						</g>
					);
				})}
			</svg>
			<Texto t={t} t0={fx.ini + 0.1} x={X} y={690} texto={dob > 0.5 && fx.dobrou ? fx.dobrou.texto : fx.inicio} tam={50} caixa borda={dob > 0.5 ? LARANJA : AMARELO} />
			{fx.taxa && fx.taxa.t < Infinity && <Texto t={t} t0={fx.taxa.t} x={740} y={330} texto={fx.taxa.texto} tam={tam(fx.taxa.texto, 50, 42, 34)} caixa />}
			{fx.anos.t < Infinity && t >= fx.anos.t && (
				<div style={{position: 'absolute', left: 590, width: 300, top: 410, textAlign: 'center', fontFamily: ARCHIVO, color: '#fff', textShadow: sombra}}>
					<div style={{fontSize: 140, lineHeight: 1, color: dob > 0.5 ? LARANJA : '#fff'}}>{conta}</div>
					<div style={{fontSize: 40}}>{fx.anos.sufixo}</div>
				</div>
			)}
			{dob > 0 && (
				<div style={{position: 'absolute', left: X + 110, top: 380, fontFamily: ARCHIVO, fontSize: 70, color: LARANJA, textShadow: sombra, opacity: dob, transform: `scale(${0.5 + 0.5 * dob})`}}>×2</div>
			)}
		</Moldura>
	);
};

// ================================================================ ANÚNCIO (promessa de rendimento que racha)
const tempoAnuncio = (e: Bruto) => {
	const i0 = ini(e);
	return {ini: i0, promessa: str(e.promessa), sub: str(e.sub), racha: tOpc(e.racha_idx), rachaTexto: str(e.racha_texto), fim: fim(e)};
};
export const sonsAnuncio = (e: Bruto): Som[] => {
	const fx = tempoAnuncio(e);
	const s: Som[] = [{t: fx.ini, nome: 'brilho', vol: 0.3}];
	if (fx.racha < Infinity) s.push({t: fx.racha, nome: 'risco', vol: 0.35}, {t: fx.racha + 0.25, nome: 'baque', vol: 0.3});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};
export const Anuncio: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tempoAnuncio(e);
	const r = fx.racha < Infinity ? clamp01((t - fx.racha) / 0.25) : 0;
	const pisca = r > 0 ? 0 : 0.5 + 0.5 * Math.sin(t * 9);
	const pr = r > 0 ? mola(t, fx.racha + 0.15, {damping: 9, stiffness: 260, mass: 0.5}) : 0;
	const treme = r > 0 && r < 1 ? Math.sin(t * 80) * 8 : 0;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<div style={{position: 'absolute', left: 540 - 170 + treme, top: 245, width: 340, height: 460, borderRadius: 46, background: '#15161d', border: `6px solid ${BRANCO}`, boxShadow: '0 25px 50px rgba(0,0,0,0.6)'}}>
				<div style={{position: 'absolute', left: 20, right: 20, top: 30, bottom: 30, borderRadius: 24, overflow: 'hidden', background: r > 0 ? '#2a0d0d' : 'linear-gradient(160deg,#1d3b2a,#0f1d16)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10}}>
					<svg width={150} height={120}>
						<path d="M 15 100 L 60 60 L 85 80 L 135 20" stroke={r > 0 ? '#777' : LARANJA} strokeWidth={12} fill="none" strokeLinecap="round" strokeLinejoin="round" />
						<path d="M 105 18 L 138 16 L 136 50" stroke={r > 0 ? '#777' : LARANJA} strokeWidth={12} fill="none" strokeLinecap="round" strokeLinejoin="round" />
					</svg>
					<div style={{fontFamily: ARCHIVO, fontSize: tam(fx.promessa, 62, 48, 38), color: r > 0 ? '#999' : '#fff', textAlign: 'center', lineHeight: 1, textShadow: r > 0 ? undefined : `0 0 ${20 * pisca}px ${LARANJA}`, textDecoration: r > 0 ? 'line-through' : undefined}}>
						{fx.promessa}
					</div>
					{fx.sub && <div style={{fontFamily: ARCHIVO, fontSize: 28, color: '#ccc', textAlign: 'center'}}>{fx.sub}</div>}
				</div>
				{r > 0 && (
					<svg width={340} height={460} style={{position: 'absolute', left: -6, top: -6}}>
						<path d={`M 170 210 L ${170 - 140 * r} ${160 - 40 * r} M 170 210 L ${170 + 150 * r} ${180 - 60 * r} M 170 210 L ${170 - 90 * r} ${210 + 200 * r} M 170 210 L ${170 + 110 * r} ${210 + 190 * r} M 170 210 L ${170 + 20 * r} ${210 - 180 * r}`} stroke="#fff" strokeWidth={4} fill="none" opacity={0.9} />
					</svg>
				)}
			</div>
			{pr > 0 && fx.rachaTexto && (
				<div style={{position: 'absolute', left: 540 - 300, width: 600, top: 420, textAlign: 'center', fontFamily: ARCHIVO, fontSize: tam(fx.rachaTexto, 80, 62, 46), color: '#fff', background: VERMELHO, borderRadius: 18, padding: '10px 0', boxShadow: `0 0 40px ${VERMELHO}`, transform: `rotate(-8deg) scale(${2 - clamp01(pr)})`, opacity: clamp01(pr * 3)}}>
					{fx.rachaTexto}
				</div>
			)}
		</Moldura>
	);
};

// ================================================================ CARTEIRAS (dinheiro do casal)
const tempoCart = (e: Bruto) => {
	const i0 = ini(e);
	return {
		ini: i0,
		esq: {t: e.esq?.idx !== undefined ? ta(e.esq.idx) : i0 + 0.2, rotulo: str(e.esq?.rotulo), valor: str(e.esq?.valor)},
		dir: {t: e.dir?.idx !== undefined ? ta(e.dir.idx) : i0 + 0.5, rotulo: str(e.dir?.rotulo), valor: str(e.dir?.valor)},
		junta: e.junta ? {t: tOpc(e.junta.idx), valor: str(e.junta.valor), texto: str(e.junta.texto)} : null,
		fim: fim(e),
	};
};
export const sonsCarteiras = (e: Bruto): Som[] => {
	const fx = tempoCart(e);
	const s: Som[] = [{t: fx.esq.t, nome: 'swish', vol: 0.28}, {t: fx.dir.t, nome: 'swish', vol: 0.28}];
	if (fx.junta && fx.junta.t < Infinity) s.push({t: fx.junta.t + 0.4, nome: 'junta', vol: 0.3}, {t: fx.junta.t + 0.6, nome: 'ding', vol: 0.22});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};
const Carteira: React.FC<{x: number; y: number; s: number; rotulo: string; valor: string; op: number; cor: string}> = ({x, y, s, rotulo, valor, op, cor}) => (
	<div style={{position: 'absolute', left: x - 150, top: y - 105, width: 300, height: 210, opacity: op, transform: `scale(${s})`}}>
		<div style={{position: 'absolute', inset: 0, borderRadius: 26, background: cor, boxShadow: '0 20px 40px rgba(0,0,0,0.55)', border: '4px solid rgba(255,255,255,0.4)'}} />
		<div style={{position: 'absolute', right: -6, top: 70, width: 90, height: 70, borderRadius: '18px 0 0 18px', background: 'rgba(0,0,0,0.35)', border: '3px solid rgba(255,255,255,0.4)'}} />
		<div style={{position: 'absolute', right: 20, top: 96, width: 18, height: 18, borderRadius: 9, background: AMARELO}} />
		<div style={{position: 'absolute', left: 0, right: 60, top: 30, textAlign: 'center', fontFamily: ARCHIVO, fontSize: tam(valor, 64, 50, 38), color: '#fff', textShadow: sombra}}>{valor}</div>
		<div style={{position: 'absolute', left: 0, right: 0, top: 222, textAlign: 'center', fontFamily: ARCHIVO, fontSize: 38, color: '#fff', textShadow: sombra}}>{rotulo}</div>
	</div>
);
export const Carteiras: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tempoCart(e);
	const pE = mola(t, fx.esq.t, {damping: 13, stiffness: 160, mass: 0.7});
	const pD = mola(t, fx.dir.t, {damping: 13, stiffness: 160, mass: 0.7});
	const j = fx.junta && fx.junta.t < Infinity ? suave(lin(t, fx.junta.t, fx.junta.t + 0.5)) : 0;
	const pj = fx.junta && fx.junta.t < Infinity ? mola(t, fx.junta.t + 0.45, {damping: 11, stiffness: 200, mass: 0.6}) : 0;
	const xE = 280 + 260 * j - 300 * (1 - clamp01(pE));
	const xD = 800 - 260 * j + 300 * (1 - clamp01(pD));
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			{j < 1 && <Carteira x={xE} y={400} s={1 - 0.4 * j} rotulo={j > 0 ? '' : fx.esq.rotulo} valor={fx.esq.valor} op={clamp01(pE * 2) * (1 - j)} cor="#5a3a8a" />}
			{j < 1 && <Carteira x={xD} y={400} s={1 - 0.4 * j} rotulo={j > 0 ? '' : fx.dir.rotulo} valor={fx.dir.valor} op={clamp01(pD * 2) * (1 - j)} cor="#8a3a5a" />}
			{j < 0.3 && pE > 0.5 && pD > 0.5 && <div style={{position: 'absolute', left: 515, top: 360, fontFamily: ARCHIVO, fontSize: 70, color: '#fff', textShadow: sombra}}>+</div>}
			{fx.junta && pj > 0 && <Carteira x={540} y={400} s={0.7 + 0.45 * clamp01(pj)} rotulo="" valor={fx.junta.valor} op={clamp01(pj * 2)} cor={LARANJA} />}
			{fx.junta && fx.junta.texto && pj > 0 && <Texto t={t} t0={fx.junta.t + 0.6} x={540} y={685} texto={fx.junta.texto} tam={44} caixa />}
		</Moldura>
	);
};

// ================================================================ JUROS ZERO (etiqueta que vira)
const tempoJZ = (e: Bruto) => {
	const i0 = ini(e);
	return {ini: i0, etiqueta: str(e.etiqueta, 'JUROS ZERO'), vira: tOpc(e.vira_idx), verso: str(e.verso), fim: fim(e)};
};
export const sonsJurosZero = (e: Bruto): Som[] => {
	const fx = tempoJZ(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}, {t: fx.ini + 0.4, nome: 'brilho', vol: 0.25}];
	if (fx.vira < Infinity) s.push({t: fx.vira, nome: 'virar', vol: 0.3}, {t: fx.vira + 0.35, nome: 'baque', vol: 0.28});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};
export const JurosZero: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tempoJZ(e);
	const giro = fx.vira < Infinity ? suave(lin(t, fx.vira, fx.vira + 0.45)) : 0;
	const verso = giro > 0.5;
	const balanca = Math.sin(t * 3) * 6 * (1 - giro) + (giro > 0 && giro < 1 ? Math.sin(t * 30) * 8 : 0);
	const sx = Math.abs(Math.cos(giro * Math.PI));
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				{/* carro de lado */}
				<g transform="translate(0 -40)">
				<path d="M 170 600 L 170 540 Q 175 505 230 495 L 330 470 Q 380 400 470 395 L 640 395 Q 720 400 780 470 L 870 490 Q 915 500 915 545 L 915 600 Z" fill="#2a2f3d" stroke={BRANCO} strokeWidth={6} strokeLinejoin="round" />
				<path d="M 365 470 Q 400 415 470 413 L 545 413 L 545 470 Z M 565 413 L 640 413 Q 700 418 745 470 L 565 470 Z" fill="#7fb3ff" opacity={0.55} />
				{[310, 770].map((x) => (
					<g key={x}>
						<circle cx={x} cy={600} r={58} fill="#111" stroke={BRANCO} strokeWidth={6} />
						<circle cx={x} cy={600} r={24} fill="#999" />
					</g>
				))}
				<line x1={760} y1={430} x2={760} y2={470} stroke={BRANCO} strokeWidth={4} />
				</g>
			</svg>
			<div style={{position: 'absolute', left: 760 - 150, top: 430, width: 300, transformOrigin: '150px 0px', transform: `rotate(${balanca}deg)`}}>
				<div
					style={{
						margin: '0 auto',
						width: 300,
						height: 150,
						borderRadius: 18,
						background: verso ? VERMELHO : AMARELO,
						border: '5px solid #fff',
						display: 'flex',
						alignItems: 'center',
						justifyContent: 'center',
						textAlign: 'center',
						fontFamily: ARCHIVO,
						fontSize: tam(verso ? fx.verso : fx.etiqueta, 50, 40, 30),
						lineHeight: 1.02,
						color: verso ? '#fff' : '#1a1410',
						transform: `scaleX(${Math.max(0.02, sx)})`,
						boxShadow: verso ? `0 0 34px ${VERMELHO}` : `0 0 26px ${AMARELO}`,
						padding: 10,
						boxSizing: 'border-box',
					}}
				>
					{verso ? fx.verso : fx.etiqueta}
				</div>
			</div>
		</Moldura>
	);
};

// ================================================================ GALINHA DOS OVOS DE OURO
const tempoGal = (e: Bruto) => {
	const i0 = ini(e);
	return {
		ini: i0,
		ovos: lista(e.ovos)
			.slice(0, 3)
			.map((o, k) => ({t: o.idx !== undefined ? ta(o.idx) : i0 + 0.5 + 0.6 * k, texto: str(o.texto)})),
		para: tOpc(e.para_idx),
		paraTexto: str(e.para_texto),
		fim: fim(e),
	};
};
export const sonsGalinha = (e: Bruto): Som[] => {
	const fx = tempoGal(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}, {t: fx.ini + 0.4, nome: 'brilho', vol: 0.25}];
	fx.ovos.forEach((o) => o.t < Infinity && s.push({t: o.t, nome: 'deslize', vol: 0.28}));
	if (fx.para < Infinity) s.push({t: fx.para, nome: 'zero', vol: 0.3});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};
const Ovo: React.FC<{x: number; y: number; s?: number; op?: number; cinza?: boolean}> = ({x, y, s = 1, op = 1, cinza = false}) => (
	<g transform={`translate(${x},${y}) scale(${s})`} opacity={op}>
		<ellipse cx={0} cy={0} rx={34} ry={44} fill={cinza ? '#666' : AMARELO} stroke={cinza ? '#444' : '#b8860b'} strokeWidth={4} />
		{!cinza && <ellipse cx={-10} cy={-14} rx={8} ry={14} fill="#fff6c0" opacity={0.8} />}
	</g>
);
export const Galinha: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tempoGal(e);
	const parou = fx.para < Infinity ? suave(lin(t, fx.para, fx.para + 0.6)) : 0;
	const corpo = parou > 0.5 ? '#777' : '#f2efe6';
	const GX = 330;
	const GY = 455;
	const cab = parou > 0 ? 20 * parou : Math.sin(t * 6) * 6;
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				{/* ninho */}
				<path d={`M ${GX - 170} ${GY + 110} Q ${GX} ${GY + 170} ${GX + 170} ${GY + 110} Z`} fill="#8a6234" stroke="#5c3f1c" strokeWidth={5} />
				{/* galinha */}
				<g transform={`translate(${GX},${GY})`}>
					<ellipse cx={0} cy={20} rx={150} ry={110} fill={corpo} stroke="#222" strokeWidth={5} />
					<path d="M -150 0 Q -210 -60 -175 -110 Q -150 -60 -120 -40 Z" fill={corpo} stroke="#222" strokeWidth={5} />
					<g transform={`translate(110 ${-90 + cab}) rotate(${parou * 25})`}>
						<circle cx={0} cy={0} r={58} fill={corpo} stroke="#222" strokeWidth={5} />
						<path d="M -20 -55 Q -10 -85 5 -58 Q 15 -88 28 -55 Z" fill={parou > 0.5 ? '#555' : VERMELHO} />
						<path d="M 52 -6 L 92 6 L 52 18 Z" fill={parou > 0.5 ? '#777' : AMARELO} stroke="#222" strokeWidth={3} />
						{parou > 0.5 ? <path d="M 10 -18 L 30 -2 M 30 -18 L 10 -2" stroke="#222" strokeWidth={5} /> : <circle cx={20} cy={-10} r={8} fill="#222" />}
					</g>
				</g>
				{/* ovos: no ninho até a palavra; depois voam para a direita, para a conta */}
				{fx.ovos.map((o, k) => {
					const nasce = mola(t, fx.ini + 0.2 + 0.25 * k, {damping: 12, stiffness: 200, mass: 0.6});
					const vai = o.t < Infinity ? suave(lin(t, o.t, o.t + 0.6)) : 0;
					const x0 = GX - 80 + k * 80;
					const y0 = GY + 120;
					const x1 = 760;
					const y1 = 300 + k * 140;
					const x = x0 + (x1 - x0) * vai;
					const y = y0 + (y1 - y0) * vai - Math.sin(Math.PI * vai) * 120;
					return <Ovo key={k} x={x} y={y} s={(0.4 + 0.6 * clamp01(nasce)) * (1 - 0.35 * vai)} op={clamp01(nasce * 2)} />;
				})}
				{parou > 0 && <Ovo x={GX} y={GY + 130} s={0.9} cinza op={parou} />}
			</svg>
			{fx.ovos.map((o, k) => (o.t < Infinity ? <Texto key={k} t={t} t0={o.t + 0.5} x={880} y={325 + k * 140} texto={o.texto} tam={tam(o.texto, 40, 34, 28)} caixa /> : null))}
			{fx.para < Infinity && <Texto t={t} t0={fx.para + 0.3} x={GX} y={295} texto={fx.paraTexto} tam={tam(fx.paraTexto, 48, 40, 32)} caixa borda={VERMELHO} cor={VERMELHO} />}
		</Moldura>
	);
};

// ================================================================ LOJAS (crescer x lucro)
const tempoLojas = (e: Bruto) => {
	const i0 = ini(e);
	return {
		ini: i0,
		lojas: {t: e.lojas?.idx !== undefined ? ta(e.lojas.idx) : i0 + 0.2, ate: Math.max(1, Math.min(30, num(e.lojas?.ate, 12)))},
		lucro: e.lucro ? {t: tOpc(e.lucro.idx), texto: str(e.lucro.texto)} : null,
		fim: fim(e),
	};
};
export const sonsLojas = (e: Bruto): Som[] => {
	const fx = tempoLojas(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.3}];
	for (let k = 0; k < 6; k++) s.push({t: fx.lojas.t + k * 0.22, nome: k % 2 ? 'tick_b' : 'tick_a', vol: 0.22});
	if (fx.lucro && fx.lucro.t < Infinity) s.push({t: fx.lucro.t, nome: 'zero', vol: 0.3});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.22});
	return s;
};
const Loja: React.FC<{x: number; y: number; s: number; op: number}> = ({x, y, s, op}) => (
	<g transform={`translate(${x},${y}) scale(${s})`} opacity={op}>
		<rect x={-34} y={-10} width={68} height={50} fill="#f2efe6" stroke="#222" strokeWidth={3} />
		<path d="M -40 -10 L -34 -34 L 34 -34 L 40 -10 Z" fill={LARANJA} stroke="#222" strokeWidth={3} />
		<rect x={-10} y={12} width={20} height={28} fill="#7a5a3a" />
	</g>
);
export const Lojas: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	if (fora(t, e)) return null;
	const fx = tempoLojas(e);
	const n = fx.lojas.ate;
	const quantas = Math.round(n * suave(lin(t, fx.lojas.t, fx.lojas.t + 1.6)));
	const cai = fx.lucro && fx.lucro.t < Infinity ? suave(lin(t, fx.lucro.t, fx.lucro.t + 1.0)) : 0;
	const cols = 6;
	const lucroH = 340 * (1 - 0.8 * cai);
	return (
		<Moldura e={e} ini={fx.ini} fim={fx.fim}>
			<svg width={1080} height={900} style={{position: 'absolute', left: 0, top: 0}}>
				<rect x={70} y={250} width={620} height={390} rx={26} fill="rgba(40,60,50,0.55)" stroke={CINZA} strokeWidth={3} />
				{Array.from({length: n}).map((_, k) => {
					const p = k < quantas ? mola(t, fx.lojas.t + (k / n) * 1.6, {damping: 12, stiffness: 220, mass: 0.5}) : 0;
					const x = 140 + (k % cols) * 96;
					const y = 320 + Math.floor(k / cols) * 100;
					return <Loja key={k} x={x} y={y} s={0.4 + 0.6 * clamp01(p)} op={clamp01(p * 2)} />;
				})}
				{/* barra do lucro */}
				<rect x={800} y={640 - 340} width={150} height={340} rx={16} fill="none" stroke={CINZA} strokeWidth={4} />
				<rect x={806} y={640 - lucroH + 6} width={138} height={lucroH - 12} rx={12} fill={cai > 0.3 ? VERMELHO : LARANJA} />
				{cai > 0 && <path d={`M 875 ${330} L 875 ${420} M 845 ${390} L 875 ${425} L 905 ${390}`} stroke={VERMELHO} strokeWidth={10} fill="none" strokeLinecap="round" opacity={cai} />}
			</svg>
			<div style={{position: 'absolute', left: 760, width: 230, top: 650, textAlign: 'center', fontFamily: ARCHIVO, fontSize: 38, color: '#fff', textShadow: sombra}}>LUCRO</div>
			<div style={{position: 'absolute', left: 70, width: 620, top: 650, textAlign: 'center', fontFamily: ARCHIVO, fontSize: 42, color: '#fff', textShadow: sombra}}>
				{quantas} {quantas === 1 ? 'LOJA' : 'LOJAS'}
			</div>
			{fx.lucro && fx.lucro.t < Infinity && fx.lucro.texto && <Texto t={t} t0={fx.lucro.t + 0.3} x={875} y={285} texto={fx.lucro.texto} tam={tam(fx.lucro.texto, 40, 34, 28)} caixa borda={VERMELHO} />}
		</Moldura>
	);
};
