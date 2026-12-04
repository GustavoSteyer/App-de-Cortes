import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {ARCHIVO, MONO} from '../fontes';
import {Bruto, clamp01, FPS, lin, mola, saiRapido, Som, suave, ta, tfim, tremida} from '../tempo';
import {Cena, Clarao, Estrelas, PalavraGigante, Pilula} from './Comum';
import {Icone} from './Icones';

// EFEITOS GENÉRICOS DE FINANÇAS (16/10/2026, episódio 3 do app: Primo Pobre no canal do Bruno Perini).
// Servem para qualquer corte (dos dois perfis): o destaque é escrito em LARANJA e vira verde sozinho nos cortes de
// finanças (tema-loader.cjs). Vermelho = ruim/golpe/dívida. Todo número que aparece é o que a pessoa DISSE.
//   lista   -> título + uma linha por item, cada uma entra na palavra com ✓, ✗ ou número
//   conta   -> "a conta do mês": linhas (rótulo + valor) e o total no fim (vermelho se não sobra nada)
//   barras  -> gráfico de barras crescendo (comparação de valores ditos)
//   numero  -> número GIGANTE contando de "de" até "ate" (R$, mil, %, anos...)
//   versus  -> dois cartões lado a lado; no "vence" um acende (✓) e o outro apaga (✗)
//   carimbo -> documento/papel com um carimbo vermelho batendo (GOLPE, PIRÂMIDE...)
const VERM = '255,59,48';
const VERMELHO = '#ff3b30';
const LARANJA = '#ff8a3d';
const CLARO = '#ffb27a';

const fimDe = (e: Bruto) => tfim(e.fim_idx);
// tamanho de letra que cabe na largura (Archivo Black: ~0,78 da altura por letra)
const cabe = (texto: string, largura: number, max: number) => Math.min(max, largura / (Math.max(1, texto.length) * 0.78));

// ---------------------------------------------------------------- marca (círculo com ✓, ✗ ou número)
const Marca: React.FC<{marca: string; n: number; tam: number; ativo: number}> = ({marca, n, tam, ativo}) => {
	const ruim = marca === 'xis';
	const cor = ruim ? `rgba(${VERM},${0.25 + 0.6 * ativo})` : `rgba(255,110,40,${0.2 + 0.6 * ativo})`;
	return (
		<div
			style={{
				width: tam,
				height: tam,
				borderRadius: tam / 2,
				background: cor,
				border: `3px solid ${ruim ? VERMELHO : CLARO}`,
				boxShadow: `0 0 ${24 * ativo}px ${ruim ? `rgba(${VERM},0.8)` : 'rgba(255,110,40,0.8)'}`,
				display: 'flex',
				alignItems: 'center',
				justifyContent: 'center',
				flexShrink: 0,
			}}
		>
			{marca === 'num' ? (
				<span style={{fontFamily: ARCHIVO, fontSize: tam * 0.52, color: '#fff'}}>{n}</span>
			) : marca.startsWith('icone:') ? (
				<Icone nome={marca.slice(6)} tam={tam * 0.66} traco={7} />
			) : (
				<Icone nome={ruim ? 'xis' : 'check'} tam={tam * 0.7} traco={12} brilho="rgba(255,255,255,0.5)" />
			)}
		</div>
	);
};

// ---------------------------------------------------------------- LISTA
const tempoLista = (e: Bruto) => ({
	ini: ta(e.idx) - 0.05,
	itens: (e.itens as Bruto[]).map((x) => ({t: ta(x.idx), rotulo: x.rotulo as string, marca: (x.marca ?? 'check') as string, valor: x.valor as string | undefined})),
	fim: fimDe(e),
});

export const sonsLista = (e: Bruto): Som[] => {
	const fx = tempoLista(e);
	return [
		{t: fx.ini, nome: 'whoosh_curto', vol: 0.3},
		...fx.itens.map((it) => ({t: it.t, nome: it.marca === 'xis' ? 'impacto_leve' : 'clique', vol: it.marca === 'xis' ? 0.4 : 0.55})),
		...(e.ding ? [{t: fx.itens[fx.itens.length - 1].t + 0.12, nome: 'ding', vol: 0.4}] : []),
		{t: fx.fim, nome: 'whoosh_curto', vol: 0.25},
	];
};

export const Lista: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoLista(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const n = fx.itens.length;
	const ALT = n >= 4 ? 96 : 110;
	const GAP = n >= 4 ? 16 : 22;
	const temTitulo = Boolean(e.titulo);
	const total = n * ALT + (n - 1) * GAP + (temTitulo ? 90 : 0);
	const y0 = 455 - total / 2;
	const atual = fx.itens.reduce((acc, it, k) => (t >= it.t ? k : acc), -1);
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: 'radial-gradient(ellipse 560px 330px at 50% 455px, rgba(6,6,10,0.6) 0%, rgba(6,6,10,0.3) 65%, rgba(6,6,10,0) 100%)'}} />
			{temTitulo && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: y0, display: 'flex', justifyContent: 'center'}}>
					<Pilula texto={e.titulo} t0={fx.ini} tam={36} />
				</div>
			)}
			{fx.itens.map((it, k) => {
				if (t < it.t) return null;
				const sp = mola(t, it.t, {damping: 13, stiffness: 210, mass: 0.55});
				const ruim = it.marca === 'xis';
				const ativo = k === atual ? 1 : 0.45;
				const tr = ruim ? tremida(t, it.t + 0.05, 10) : {x: 0, y: 0};
				const y = y0 + (temTitulo ? 90 : 0) + k * (ALT + GAP);
				return (
					<div
						key={k}
						style={{
							position: 'absolute',
							left: 130,
							width: 820,
							top: y,
							height: ALT,
							borderRadius: ALT / 2,
							background: ruim ? `rgba(${VERM},${0.1 + 0.08 * ativo})` : `rgba(255,${ativo > 0.5 ? '110,40' : '255,255'},${0.08 + 0.06 * ativo})`,
							border: `2px solid ${ruim ? `rgba(${VERM},${0.4 + 0.5 * ativo})` : `rgba(255,${ativo > 0.5 ? '160,90' : '255,255'},${0.25 + 0.6 * ativo})`}`,
							boxShadow: `0 18px 40px rgba(0,0,0,0.45), 0 0 ${36 * ativo}px ${ruim ? `rgba(${VERM},0.45)` : 'rgba(255,100,30,0.45)'}`,
							backdropFilter: 'blur(14px)',
							display: 'flex',
							alignItems: 'center',
							gap: 24,
							padding: '0 34px 0 14px',
							opacity: clamp01(sp * 3),
							transform: `translate(${(1 - sp) * 160 + tr.x}px, ${tr.y}px) scale(${0.85 + 0.15 * sp})`,
							filter: sp < 0.5 ? `blur(${(0.5 - sp) * 16}px)` : undefined,
						}}
					>
						<Marca marca={it.marca} n={k + 1} tam={ALT - 22} ativo={ativo} />
						<div style={{fontFamily: ARCHIVO, fontSize: cabe(it.rotulo, it.valor ? 400 : 640, ALT * 0.44), color: '#fff', whiteSpace: 'nowrap', flex: 1}}>{it.rotulo}</div>
						{it.valor && (
							<div style={{fontFamily: MONO, fontWeight: 800, fontSize: ALT * 0.38, color: ruim ? '#ff7a6e' : CLARO, whiteSpace: 'nowrap'}}>{it.valor}</div>
						)}
					</div>
				);
			})}
		</Cena>
	);
};

// ---------------------------------------------------------------- CONTA (a conta do mês)
const tempoConta = (e: Bruto) => ({
	ini: ta(e.idx) - 0.05,
	itens: (e.itens as Bruto[]).map((x) => ({t: ta(x.idx), rotulo: x.rotulo as string, valor: x.valor as string})),
	total: e.total ? {t: ta(e.total.idx), rotulo: e.total.rotulo as string, valor: e.total.valor as string, ruim: Boolean(e.total.ruim)} : null,
	fim: fimDe(e),
});

export const sonsConta = (e: Bruto): Som[] => {
	const fx = tempoConta(e);
	const s: Som[] = [{t: fx.ini, nome: 'pagina', vol: 0.4}, ...fx.itens.map((it) => ({t: it.t, nome: 'escrever', vol: 0.3}))];
	if (fx.total) s.push(fx.total.ruim ? {t: fx.total.t, nome: 'impacto', vol: 0.55} : {t: fx.total.t, nome: 'ding', vol: 0.45});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.25});
	return s;
};

export const Conta: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoConta(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 14, stiffness: 160, mass: 0.7});
	const n = fx.itens.length;
	const LINHA = n >= 5 ? 62 : 72;
	const H = 110 + n * LINHA + (fx.total ? 130 : 20);
	const y0 = 455 - H / 2;
	const tTot = fx.total?.t ?? Infinity;
	const tr = fx.total?.ruim ? tremida(t, tTot, 18) : {x: 0, y: 0};
	const pTot = mola(t, tTot, {damping: 10, stiffness: 220, mass: 0.6});
	const corTot = fx.total?.ruim ? VERMELHO : LARANJA;
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<div
				style={{
					position: 'absolute',
					left: 200,
					width: 680,
					top: y0,
					height: H,
					borderRadius: 30,
					background: 'rgba(10,10,16,0.84)',
					border: '2px solid rgba(255,255,255,0.18)',
					boxShadow: '0 40px 80px rgba(0,0,0,0.55)',
					backdropFilter: 'blur(16px)',
					opacity: clamp01(sp * 3),
					transform: `translate(${tr.x}px, ${tr.y}px) perspective(1200px) translateY(${(1 - sp) * 100}px) rotateX(${(1 - sp) * -50}deg)`,
					overflow: 'hidden',
				}}
			>
				<div style={{position: 'absolute', left: 40, top: 30, fontFamily: MONO, fontWeight: 800, fontSize: 30, letterSpacing: '0.16em', color: CLARO}}>
					{e.titulo ?? 'A CONTA DO MÊS'}
				</div>
				<div style={{position: 'absolute', left: 40, right: 40, top: 84, borderTop: '3px dashed rgba(255,255,255,0.22)'}} />
				{fx.itens.map((it, k) => {
					if (t < it.t) return null;
					const p = saiRapido(lin(t, it.t, it.t + 0.25));
					const neg = it.valor.trim().startsWith('-');
					return (
						<div
							key={k}
							style={{
								position: 'absolute',
								left: 40,
								right: 40,
								top: 104 + k * LINHA,
								height: LINHA,
								display: 'flex',
								alignItems: 'center',
								justifyContent: 'space-between',
								opacity: p,
								transform: `translateX(${(1 - p) * 40}px)`,
							}}
						>
							<span style={{fontFamily: ARCHIVO, fontSize: cabe(it.rotulo, 330, LINHA * 0.55), color: '#fff'}}>{it.rotulo}</span>
							{it.valor && <span style={{fontFamily: MONO, fontWeight: 800, fontSize: Math.min(LINHA * 0.55, 270 / (it.valor.length * 0.6)), color: neg ? '#ff7a6e' : CLARO}}>{it.valor}</span>}
						</div>
					);
				})}
				{fx.total && t >= tTot && (
					<>
						<div style={{position: 'absolute', left: 40, right: 40, top: 104 + n * LINHA + 10, borderTop: `4px solid ${corTot}`, boxShadow: `0 0 16px ${corTot}`}} />
						<div
							style={{
								position: 'absolute',
								left: 40,
								right: 40,
								top: 104 + n * LINHA + 28,
								display: 'flex',
								alignItems: 'center',
								justifyContent: 'space-between',
								transform: `scale(${0.7 + 0.3 * pTot})`,
								transformOrigin: '100% 50%',
							}}
						>
							<span style={{fontFamily: ARCHIVO, fontSize: cabe(fx.total.rotulo, 230, 44), color: '#fff'}}>{fx.total.rotulo}</span>
							<span style={{fontFamily: ARCHIVO, fontSize: cabe(fx.total.valor, 360, 68), color: corTot, textShadow: `0 0 26px ${corTot}`}}>{fx.total.valor}</span>
						</div>
					</>
				)}
			</div>
			{fx.total && <Clarao forca={0.35 * (1 - lin(t, tTot, tTot + 0.3)) * (t >= tTot ? 1 : 0)} cor={fx.total.ruim ? '255,60,40' : '255,150,70'} y={y0 + H - 70} />}
		</Cena>
	);
};

// ---------------------------------------------------------------- BARRAS
// 01/12/2026: com "valor" em NÚMERO a barra
// fica do tamanho certo (proporcional ao maior) e o número sai grande, com o prefixo/sufixo ("15%"). Texto continua valendo.
const tempoBarras = (e: Bruto) => {
	const brutos = e.itens as Bruto[];
	const maior = Math.max(0, ...brutos.map((x) => (typeof x.valor === 'number' ? Math.abs(x.valor) : 0)));
	return {
		ini: ta(e.idx) - 0.05,
		itens: brutos.map((x) => {
			const num = typeof x.valor === 'number' ? (x.valor as number) : null;
			return {
				t: ta(x.idx),
				rotulo: x.rotulo as string,
				valor: num === null ? ((x.valor ?? '') as string) : `${e.prefixo ?? ''}${String(num).replace('.', ',')}${e.sufixo ?? ''}`,
				altura: Number(x.altura ?? (num !== null && maior > 0 ? Math.max(0.07, Math.abs(num) / maior) : 1)),
				cor: (x.cor ?? 'neutro') as 'neutro' | 'destaque' | 'ruim',
			};
		}),
		fim: fimDe(e),
	};
};

export const sonsBarras = (e: Bruto): Som[] => {
	const fx = tempoBarras(e);
	return [
		{t: fx.ini, nome: 'whoosh_curto', vol: 0.3},
		...fx.itens.flatMap((it) => [
			{t: it.t, nome: 'estica', vol: 0.4},
			...(it.cor === 'destaque' ? [{t: it.t + 0.62, nome: 'brilho', vol: 0.3}] : it.cor === 'ruim' ? [{t: it.t + 0.62, nome: 'impacto_leve', vol: 0.4}] : []),
		]),
		{t: fx.fim, nome: 'whoosh_curto', vol: 0.25},
	];
};

const BASE_Y = 640;
const ALT_MAX = 300;
export const Barras: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoBarras(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 14, stiffness: 170, mass: 0.6});
	const n = fx.itens.length;
	const LARG = n >= 3 ? 190 : 230;
	const GAP = n >= 3 ? 70 : 140;
	const total = n * LARG + (n - 1) * GAP;
	const x0 = 540 - total / 2;
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: 'radial-gradient(ellipse 560px 330px at 50% 455px, rgba(6,6,10,0.62) 0%, rgba(6,6,10,0.3) 65%, rgba(6,6,10,0) 100%)', opacity: clamp01(sp * 2)}} />
			{e.titulo && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 190, display: 'flex', justifyContent: 'center'}}>
					<Pilula texto={e.titulo} t0={fx.ini} tam={34} />
				</div>
			)}
			{/* linha do chão do gráfico */}
			<div style={{position: 'absolute', left: x0 - 40, width: (total + 80) * clamp01(sp * 1.4), top: BASE_Y, height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.55)'}} />
			{fx.itens.map((it, k) => {
				if (t < it.t) return null;
				const cresce = saiRapido(lin(t, it.t, it.t + 0.6));
				const h = ALT_MAX * it.altura * cresce;
				const x = x0 + k * (LARG + GAP);
				const destaque = it.cor === 'destaque';
				const ruim = it.cor === 'ruim';
				const fundo = destaque
					? 'linear-gradient(0deg, #ff6a1f, #ffb27a)'
					: ruim
						? `linear-gradient(0deg, ${VERMELHO}, #ff7a6e)`
						: 'linear-gradient(0deg, rgba(255,255,255,0.35), rgba(255,255,255,0.7))';
				const pVal = mola(t, it.t + 0.5, {damping: 11, stiffness: 220, mass: 0.5});
				return (
					<React.Fragment key={k}>
						<div
							style={{
								position: 'absolute',
								left: x,
								width: LARG,
								top: BASE_Y - h,
								height: h,
								borderRadius: '22px 22px 6px 6px',
								background: fundo,
								boxShadow: destaque ? '0 0 50px rgba(255,110,40,0.7)' : ruim ? `0 0 40px rgba(${VERM},0.6)` : '0 0 20px rgba(255,255,255,0.15)',
							}}
						/>
						{t >= it.t + 0.5 && (
							<div
								style={{
									position: 'absolute',
									left: x - 60,
									width: LARG + 120,
									top: BASE_Y - h - 82,
									textAlign: 'center',
									fontFamily: ARCHIVO,
									fontSize: cabe(it.valor, LARG + 150, 54),
									color: destaque ? CLARO : ruim ? '#ff7a6e' : '#fff',
									textShadow: '0 4px 14px rgba(0,0,0,0.8)',
									transform: `scale(${0.5 + 0.5 * pVal})`,
									whiteSpace: 'nowrap',
								}}
							>
								{it.valor}
							</div>
						)}
						<div
							style={{
								position: 'absolute',
								left: x - 70,
								width: LARG + 140,
								top: BASE_Y + 16,
								textAlign: 'center',
								fontFamily: ARCHIVO,
								fontSize: cabe(it.rotulo, LARG + 130, 36),
								color: '#fff',
								textShadow: '0 3px 10px rgba(0,0,0,0.85)',
								opacity: clamp01((t - it.t) / 0.2),
								whiteSpace: 'nowrap',
							}}
						>
							{it.rotulo}
						</div>
						{destaque && <Estrelas t0={it.t + 0.6} x={x + LARG / 2} y={BASE_Y - h} n={10} raio={240} />}
					</React.Fragment>
				);
			})}
		</Cena>
	);
};

// ---------------------------------------------------------------- NÚMERO contando
// 30/11/2026: ano sai sem ponto (2026).
const ehAno = (e: Bruto) =>
	Number.isInteger(Number(e.ate)) && Number(e.ate) >= 1900 && Number(e.ate) <= 2100 && !e.prefixo && !e.sufixo && !e.casas;

const formatar = (v: number, casas: number, ano = false) => {
	const [int, dec] = Math.abs(v).toFixed(casas).split('.');
	const comPontos = ano ? int : int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
	return (v < 0 ? '-' : '') + comPontos + (dec ? ',' + dec : '');
};

const tempoNumero = (e: Bruto) => {
	const ini = ta(e.idx);
	const dur = Number(e.conta_dur ?? 0.9);
	return {ini, fimConta: ini + dur, fim: fimDe(e)};
};

export const sonsNumero = (e: Bruto): Som[] => {
	const fx = tempoNumero(e);
	const passos = 6;
	return [
		{t: fx.ini - 0.4, nome: 'riser', vol: 0.22},
		...Array.from({length: passos}, (_, j) => ({t: fx.ini + (j * (fx.fimConta - fx.ini)) / passos, nome: j % 2 ? 'tick_b' : 'tick_a', vol: 0.22})),
		{t: fx.fimConta, nome: e.cor === 'vermelho' ? 'impacto' : 'impacto_leve', vol: 0.5},
		{t: fx.fim, nome: 'whoosh_curto', vol: 0.25},
	];
};

export const Numero: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoNumero(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const de = Number(e.de ?? 0);
	const ate = Number(e.ate);
	const casas = Number(e.casas ?? 0);
	const p = suave(lin(t, fx.ini, fx.fimConta));
	const v = de + (ate - de) * (1 - Math.pow(1 - p, 2));
	const texto = `${e.prefixo ?? ''}${formatar(v, casas, ehAno(e))}${e.sufixo ?? ''}`;
	const final = `${e.prefixo ?? ''}${formatar(ate, casas, ehAno(e))}${e.sufixo ?? ''}`;
	const tam = Math.min(150, 1450 / Math.max(4, final.length));
	const vermelho = e.cor === 'vermelho';
	const bate = t >= fx.fimConta;
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{background: 'radial-gradient(ellipse 540px 300px at 50% 470px, rgba(6,6,10,0.66) 0%, rgba(6,6,10,0.35) 60%, rgba(6,6,10,0) 100%)'}} />
			{e.rotulo && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 250, display: 'flex', justifyContent: 'center'}}>
					<Pilula texto={e.rotulo} t0={fx.ini} tam={36} cor={vermelho ? VERMELHO : LARANJA} />
				</div>
			)}
			<div style={{position: 'absolute', left: 0, width: 1080, top: 520 - tam, display: 'flex', justifyContent: 'center'}}>
				<PalavraGigante texto={texto} tam={tam} t0={fx.ini} batidas={[fx.fimConta]} cor={vermelho ? 'vermelho' : 'laranja'} />
			</div>
			{e.sub && (
				<div
					style={{
						position: 'absolute',
						left: 0,
						width: 1080,
						top: 560,
						textAlign: 'center',
						fontFamily: MONO,
						fontWeight: 800,
						fontSize: 38,
						letterSpacing: '0.14em',
						color: vermelho ? '#ff9a8f' : CLARO,
						textShadow: '0 3px 12px rgba(0,0,0,0.85)',
						opacity: clamp01((t - fx.fimConta) / 0.25),
					}}
				>
					{e.sub}
				</div>
			)}
			{bate && <Estrelas t0={fx.fimConta} x={540} y={470} n={vermelho ? 0 : 12} raio={420} />}
			<Clarao forca={0.45 * (1 - lin(t, fx.fimConta, fx.fimConta + 0.3)) * (bate ? 1 : 0)} cor={vermelho ? '255,60,40' : '255,150,70'} y={470} />
		</Cena>
	);
};

// ---------------------------------------------------------------- VERSUS
// 20/10/2026:
// cada lado tem UMA ideia em letra grande (`valor`, ou o `rotulo` se não tiver valor) e o `rotulo` pequeno em cima.
// No "vence" o lado certo fica VERDE com ✓ grande e cresce; o outro apaga (cinza) com ✗ vermelho.
// O verde é o mesmo nos dois perfis (não é laranja, o tema-loader não mexe).
type Lado = {t: number; rotulo: string; valor?: string; icone?: string; ruim?: boolean};
const VERDE = '#34d36b';
const VERDE_RGB = '52,211,107';
const tempoVersus = (e: Bruto) => {
	const lado = (x: Bruto): Lado => ({t: ta(x.idx), rotulo: x.rotulo, valor: x.valor, icone: x.icone, ruim: Boolean(x.ruim)});
	let esq = lado(e.esq);
	let dir = lado(e.dir);
	// 20/10/2026: o lado aprovado (verde) é SEMPRE o da DIREITA ("nunca mais deixe verde no lado
	// esquerdo"). Se o efeitos.json diz "vence": "esq", os lados trocam de lugar. Sem "vence" ninguém fica verde: só
	// mostra as duas opções (antes o lado sem "ruim" ganhava sozinho, e no corte 18 ficou verde onde não tinha escolha).
	let vence = e.vence as 'esq' | 'dir' | undefined;
	if (vence === 'esq') {
		[esq, dir] = [dir, esq];
		vence = 'dir';
	}
	const tVence = vence && e.vence_idx !== undefined ? ta(e.vence_idx) : vence ? Math.max(esq.t, dir.t) + 0.6 : Infinity;
	return {esq, dir, vence, tVence, fim: fimDe(e), titulo: e.titulo as string | undefined};
};

export const sonsVersus = (e: Bruto): Som[] => {
	const fx = tempoVersus(e);
	const s: Som[] = [
		{t: fx.esq.t, nome: 'whoosh_curto', vol: 0.35},
		{t: fx.dir.t, nome: 'whoosh_curto', vol: 0.35},
	];
	if (fx.tVence < Infinity) s.push({t: fx.tVence, nome: 'ding', vol: 0.4}, {t: fx.tVence + 0.04, nome: 'brilho', vol: 0.25});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.25});
	return s;
};

const SinalLado: React.FC<{ok: boolean; tam: number}> = ({ok, tam}) => (
	<div
		style={{
			width: tam,
			height: tam,
			borderRadius: tam / 2,
			background: ok ? VERDE : VERMELHO,
			boxShadow: `0 0 30px ${ok ? `rgba(${VERDE_RGB},0.9)` : `rgba(${VERM},0.8)`}`,
			display: 'flex',
			alignItems: 'center',
			justifyContent: 'center',
		}}
	>
		<Icone nome={ok ? 'check' : 'xis'} tam={tam * 0.62} traco={13} />
	</div>
);

const CartaoLado: React.FC<{t: number; l: Lado; x: number; de: number; estado: number; tDecide: number}> = ({t, l, x, de, estado, tDecide}) => {
	// estado: 0 = ainda não decidiu, 1 = venceu (verde), -1 = perdeu (apagado)
	if (t < l.t) return null;
	const sp = mola(t, l.t, {damping: 12, stiffness: 190, mass: 0.6});
	const pd = estado !== 0 ? mola(t, tDecide, {damping: 11, stiffness: 200, mass: 0.6}) : 0;
	const venceu = estado > 0;
	const perdeu = estado < 0;
	const grande = l.valor || l.rotulo;
	const pequeno = l.valor ? l.rotulo : '';
	return (
		<>
		<div
			style={{
				position: 'absolute',
				left: x,
				top: 235,
				width: 400,
				height: 400,
				borderRadius: 34,
				background: venceu ? `rgba(${VERDE_RGB},${0.08 + 0.14 * pd})` : 'rgba(18,16,24,0.78)',
				border: `4px solid ${venceu ? VERDE : perdeu ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.3)'}`,
				boxShadow: `0 30px 60px rgba(0,0,0,0.5)${venceu ? `, 0 0 ${70 * pd}px rgba(${VERDE_RGB},0.65)` : ''}`,
				backdropFilter: 'blur(16px)',
				opacity: clamp01(sp * 3) * (perdeu ? 1 - 0.5 * pd : 1),
				filter: perdeu ? `grayscale(${pd})` : undefined,
				transform: `perspective(1000px) translateX(${(1 - sp) * de}px) rotateY(${(1 - sp) * (de > 0 ? 40 : -40)}deg) scale(${venceu ? 1 + 0.07 * pd : perdeu ? 1 - 0.08 * pd : 1})`,
			}}
		>
			{l.icone && (
				<div style={{position: 'absolute', left: 0, right: 0, top: 36, display: 'flex', justifyContent: 'center'}}>
					<Icone nome={l.icone} tam={120} traco={5.5} />
				</div>
			)}
			{pequeno && (
				<div style={{position: 'absolute', left: 20, right: 20, top: l.icone ? 170 : 92, textAlign: 'center', fontFamily: ARCHIVO, fontSize: cabe(pequeno, 340, 30), lineHeight: 1.15, color: 'rgba(255,255,255,0.75)', letterSpacing: '0.03em'}}>
					{pequeno}
				</div>
			)}
			<div
				style={{
					position: 'absolute',
					left: 14,
					right: 14,
					top: l.icone ? 220 : pequeno ? 150 : 140,
					textAlign: 'center',
					fontFamily: ARCHIVO,
					fontSize: cabe(grande, 372, 74),
					lineHeight: 1.05,
					color: venceu && pd > 0.3 ? '#ffffff' : perdeu ? 'rgba(255,255,255,0.7)' : '#fff',
					textShadow: venceu ? `0 0 ${26 * pd}px rgba(${VERDE_RGB},0.9)` : '0 0 20px rgba(0,0,0,0.6)',
				}}
			>
				{grande}
			</div>
		</div>
		{/* fora do cartão: o cartão que perde fica cinza, mas o ✗ continua vermelho */}
		{estado !== 0 && (
			<div style={{position: 'absolute', left: x + 200 - 55, top: 235 + 400 - 55, transform: `scale(${pd})`}}>
				<SinalLado ok={venceu} tam={110} />
			</div>
		)}
		</>
	);
};

export const Versus: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoVersus(e);
	const ini = Math.min(fx.esq.t, fx.dir.t) - 0.05;
	if (t < ini || t > fx.fim + 0.35) return null;
	const decidiu = t >= fx.tVence && fx.vence;
	const est = (lado: 'esq' | 'dir') => (decidiu ? (fx.vence === lado ? 1 : -1) : 0);
	const pVs = mola(t, Math.max(fx.esq.t, fx.dir.t), {damping: 10, stiffness: 240, mass: 0.5});
	const xv = 785; // o escolhido fica sempre à direita
	return (
		<Cena ini={ini} fim={fx.fim}>
			{/* título longe da legenda (y < ~170 aqui encosta nela, 20/10/2026) */}
			{fx.titulo && (
				<div style={{position: 'absolute', left: 0, right: 0, top: 178, display: 'flex', justifyContent: 'center'}}>
					<Pilula texto={fx.titulo} t0={ini} tam={30} />
				</div>
			)}
			<CartaoLado t={t} l={fx.esq} x={95} de={-220} estado={est('esq')} tDecide={fx.tVence} />
			<CartaoLado t={t} l={fx.dir} x={585} de={220} estado={est('dir')} tDecide={fx.tVence} />
			{t >= Math.max(fx.esq.t, fx.dir.t) && !decidiu && (
				<div
					style={{
						position: 'absolute',
						left: 540 - 50,
						top: 435 - 50,
						width: 100,
						height: 100,
						borderRadius: 50,
						background: 'rgba(12,8,22,0.92)',
						border: '3px solid rgba(255,255,255,0.5)',
						display: 'flex',
						alignItems: 'center',
						justifyContent: 'center',
						fontFamily: ARCHIVO,
						fontSize: 40,
						color: '#fff',
						transform: `scale(${pVs})`,
					}}
				>
					VS
				</div>
			)}
			{decidiu && <Estrelas t0={fx.tVence} x={xv} y={435} n={12} raio={320} />}
			<Clarao forca={0.3 * (1 - lin(t, fx.tVence, fx.tVence + 0.3)) * (decidiu ? 1 : 0)} cor={VERDE_RGB} y={435} />
		</Cena>
	);
};

// ---------------------------------------------------------------- CARIMBO
const tempoCarimbo = (e: Bruto) => ({
	ini: ta(e.idx) - 0.05,
	linhas: ((e.linhas ?? []) as Bruto[]).map((x) => ({t: ta(x.idx), texto: x.texto as string})),
	bate: ta(e.carimbo_idx),
	fim: fimDe(e),
});

export const sonsCarimbo = (e: Bruto): Som[] => {
	const fx = tempoCarimbo(e);
	return [
		{t: fx.ini, nome: 'pagina', vol: 0.45},
		...fx.linhas.map((l) => ({t: l.t, nome: 'escrever', vol: 0.3})),
		{t: fx.bate - 0.05, nome: 'impacto', vol: 0.6},
		{t: fx.bate, nome: 'baque', vol: 0.4},
		{t: fx.fim, nome: 'whoosh_curto', vol: 0.25},
	];
};

export const Carimbo: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoCarimbo(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 14, stiffness: 150, mass: 0.7});
	const tr = tremida(t, fx.bate, 22);
	const pb = clamp01((t - fx.bate) / 0.14);
	const bateu = t >= fx.bate;
	const cor = e.cor === 'verde' ? LARANJA : VERMELHO;
	const corRgb = e.cor === 'verde' ? '255,110,40' : VERM;
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<div
				style={{
					position: 'absolute',
					left: 230,
					top: 200,
					width: 620,
					height: 500,
					borderRadius: 22,
					background: 'linear-gradient(180deg, #fbf8f1, #ece6d8)',
					boxShadow: '0 40px 80px rgba(0,0,0,0.55)',
					opacity: clamp01(sp * 3),
					transform: `translate(${tr.x}px, ${tr.y}px) perspective(1200px) translateY(${(1 - sp) * 120}px) rotateX(${(1 - sp) * -55}deg) rotate(-3deg)`,
					overflow: 'hidden',
				}}
			>
				<div style={{position: 'absolute', left: 44, right: 44, top: 38, display: 'flex', alignItems: 'center', gap: 18}}>
					{e.icone && <Icone nome={e.icone} tam={70} cor="#2a2333" traco={7} brilho="rgba(0,0,0,0)" />}
					<div style={{fontFamily: ARCHIVO, fontSize: cabe(e.titulo ?? '', e.icone ? 440 : 530, 46), color: '#2a2333', lineHeight: 1.05}}>{e.titulo}</div>
				</div>
				<div style={{position: 'absolute', left: 44, right: 44, top: 130, borderTop: '3px solid rgba(42,35,51,0.25)'}} />
				{fx.linhas.length > 0
					? fx.linhas.map((l, k) => {
							if (t < l.t) return null;
							const letras = Math.ceil(lin(t, l.t, l.t + 0.03 * l.texto.length + 0.05) * l.texto.length);
							return (
								<div key={k} style={{position: 'absolute', left: 44, right: 44, top: 158 + k * 70, fontFamily: MONO, fontWeight: 800, fontSize: 36, color: '#3b3346'}}>
									{l.texto.slice(0, letras)}
								</div>
							);
						})
					: [0, 1, 2, 3, 4].map((k) => (
							<div key={k} style={{position: 'absolute', left: 44, width: [480, 420, 500, 360, 440][k] * lin(t, fx.ini + 0.1 + k * 0.08, fx.ini + 0.4 + k * 0.08), top: 170 + k * 56, height: 18, borderRadius: 9, background: 'rgba(42,35,51,0.16)'}} />
						))}
			</div>
			{bateu && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 400, display: 'flex', justifyContent: 'center', transform: `translate(${tr.x}px, ${tr.y}px)`}}>
					<div
						style={{
							padding: '10px 34px',
							border: `9px solid ${cor}`,
							borderRadius: 18,
							fontFamily: ARCHIVO,
							fontSize: cabe(e.carimbo, 700, 104),
							color: cor,
							letterSpacing: '0.04em',
							transform: `rotate(-12deg) scale(${2.2 - 1.2 * pb})`,
							opacity: 0.25 + 0.7 * pb,
							background: `rgba(${corRgb},0.08)`,
							textShadow: `0 0 18px rgba(${corRgb},0.55)`,
							boxShadow: `0 0 30px rgba(${corRgb},0.35)`,
							whiteSpace: 'nowrap',
						}}
					>
						{e.carimbo}
					</div>
				</div>
			)}
			<Clarao forca={0.45 * (1 - lin(t, fx.bate, fx.bate + 0.3)) * (bateu ? 1 : 0)} cor={e.cor === 'verde' ? '255,150,70' : '255,60,40'} y={450} />
		</Cena>
	);
};
