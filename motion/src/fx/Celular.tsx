import React from 'react';
import {AbsoluteFill, random, useCurrentFrame} from 'remotion';
import {ARCHIVO, MONO} from '../fontes';
import {Bruto, clamp01, FPS, lin, mola, Som, ta, tb, tremida} from '../tempo';
import {Cena, Clarao, PalavraGigante} from './Comum';
import {Icone} from './Icones';

// CELULAR (cortes de financas, 16/10/2026): um celular desenhado em codigo (sem marca de banco nenhum) que mostra o
// que o convidado esta contando. Tres efeitos:
//  pix     -> "fez 65 Pix pra contas de estelionatario e zerou minha conta": notificacoes de Pix descendo sem parar,
//             contador ate 65, etiqueta vermelha "ESTELIONATARIO" e, no "zerou", saldo R$ 0,00 + "ZEROU." em 3D
//  senha   -> "sua senha ta incorreta": tela de bloqueio, a senha sendo digitada; no "incorreta" treme e fica vermelha
//  ligacao -> "qual que e o seu e-mail? nao e esse... celular? nao e esse... invadiram": ligacao com o banco e a
//             VERIFICACAO com X vermelho em cada resposta; carimbo "INVADIRAM"
// Dinheiro: o convidado nao disse quanto era, entao nenhum valor aparece (o saldo fica escondido ate zerar).
// Cores: o destaque e laranja no codigo (vira verde no tema "financas", ver tema-loader.cjs); erro/golpe e vermelho.

const VERMELHO = '#ff3b30';
const VERM = '255,59,48';

// o aparelho (tela escura, bordas arredondadas); os filhos ficam dentro da tela (coordenadas da tela)
export const Telefone: React.FC<{w: number; h: number; brilho?: number; erro?: number; children?: React.ReactNode}> = ({w, h, brilho = 0.6, erro = 0, children}) => (
	<div
		style={{
			position: 'relative',
			width: w,
			height: h,
			borderRadius: w * 0.16,
			background: 'linear-gradient(160deg, #2c3330 0%, #0d100f 55%, #1d2320 100%)',
			boxShadow: `0 40px 80px rgba(0,0,0,0.6), 0 0 ${50 * brilho}px rgba(255,110,40,${0.45 * brilho * (1 - erro)}), 0 0 ${60 * erro}px rgba(${VERM},${0.7 * erro}), inset 0 0 0 2px rgba(255,255,255,0.14)`,
		}}
	>
		<div style={{position: 'absolute', inset: 10, borderRadius: w * 0.13, overflow: 'hidden', background: 'linear-gradient(180deg, #131a17 0%, #090c0b 100%)'}}>
			{children}
			<div style={{position: 'absolute', left: '50%', top: 10, width: w * 0.3, height: 20, marginLeft: -w * 0.15, borderRadius: 10, background: '#000'}} />
		</div>
	</div>
);

// ------------------------------------------------------------------------------------------------ PIX (gancho)
const tempoPix = (e: Bruto) => ({
	ini: e.desde_inicio ? 0 : ta(e.idx) - 0.12,
	conta0: ta(e.idx),
	conta1: tb(e.conta_fim),
	golpe: ta(e.golpe),
	zera: ta(e.zera),
	fim: ta(e.fim_idx),
	total: (e.total as number) ?? 65,
	dir: e.lado === 'dir',
});

// quantos Pix ja sairam (com fracao, para a lista andar suave): rapido no comeco e assentando no total
const contagem = (t: number, fx: ReturnType<typeof tempoPix>) => {
	if (t < fx.conta0) return 0;
	const p = lin(t, fx.conta0, fx.conta1);
	return 1 + (fx.total - 1) * (1 - Math.pow(1 - p, 2.2));
};

export const sonsPix = (e: Bruto): Som[] => {
	const fx = tempoPix(e);
	const s: Som[] = [{t: fx.ini, nome: 'whoosh_curto', vol: 0.4}];
	// "tique" a cada notificacao, mais juntos no comeco
	for (let k = 0; k < 11; k++) {
		const p = k / 10;
		const tt = fx.conta0 + (fx.conta1 - fx.conta0) * (1 - Math.pow(1 - p, 1 / 2.2));
		s.push({t: tt, nome: k % 2 ? 'tick_b' : 'tick_a', vol: 0.3});
	}
	s.push({t: fx.conta1, nome: 'impacto_leve', vol: 0.45});
	s.push({t: fx.golpe, nome: 'baque', vol: 0.45});
	s.push({t: fx.zera - 0.5, nome: 'riser', vol: 0.3});
	s.push({t: fx.zera, nome: 'impacto', vol: 0.65});
	s.push({t: fx.fim, nome: 'whoosh_curto', vol: 0.25});
	return s;
};

const TEL = {w: 290, h: 536};
const LINHA = 64;

const TelaPix: React.FC<{t: number; n: number; fx: ReturnType<typeof tempoPix>}> = ({t, n, fx}) => {
	const sw = TEL.w - 20;
	const zerou = t >= fx.zera;
	const pz = mola(t, fx.zera, {damping: 10, stiffness: 240, mass: 0.5});
	const resto = 1 - clamp01((n - 1) / (fx.total - 1)); // a barra do saldo vai esvaziando
	const topo = 168; // onde comeca a lista
	const inteiro = Math.floor(n);
	const frac = n - inteiro;
	const linhas = [];
	for (let m = inteiro; m > Math.max(0, inteiro - 7); m--) {
		const y = topo + (n - m) * LINHA;
		if (y > TEL.h) continue;
		linhas.push(
			<div
				key={m}
				style={{
					position: 'absolute',
					left: 12,
					width: sw - 24,
					top: y - LINHA + 8 + (m === inteiro ? (1 - clamp01(frac * 4)) * -20 : 0),
					height: LINHA - 10,
					borderRadius: 14,
					background: 'rgba(255,255,255,0.06)',
					border: '1px solid rgba(255,255,255,0.09)',
					opacity: m === inteiro ? clamp01(frac * 4 + 0.2) : 1,
					display: 'flex',
					alignItems: 'center',
					gap: 10,
					paddingLeft: 10,
				}}
			>
				<div style={{width: 36, height: 36, borderRadius: 18, background: `rgba(${VERM},0.18)`, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
					<Icone nome="seta" tam={26} cor={VERMELHO} traco={9} brilho={`rgba(${VERM},0.4)`} />
				</div>
				<div style={{flex: 1}}>
					<div style={{fontFamily: MONO, fontWeight: 800, fontSize: 16, color: '#fff', letterSpacing: '0.04em'}}>PIX ENVIADO</div>
					<div style={{fontFamily: MONO, fontWeight: 500, fontSize: 13, color: 'rgba(255,255,255,0.5)'}}>agora</div>
				</div>
				<div style={{fontFamily: MONO, fontWeight: 800, fontSize: 16, color: VERMELHO, paddingRight: 12}}>-R$ ••••</div>
			</div>,
		);
	}
	return (
		<>
			{/* saldo */}
			<div style={{position: 'absolute', left: 18, top: 46, fontFamily: MONO, fontWeight: 500, fontSize: 15, color: 'rgba(255,255,255,0.55)', letterSpacing: '0.06em'}}>SALDO</div>
			<div
				style={{
					position: 'absolute',
					left: 18,
					top: 68,
					fontFamily: ARCHIVO,
					fontSize: zerou ? 40 * (1 + 0.25 * (1 - pz)) : 34,
					color: zerou ? VERMELHO : '#fff',
					textShadow: zerou ? `0 0 24px rgba(${VERM},0.8)` : 'none',
					transformOrigin: '0% 50%',
				}}
			>
				{zerou ? 'R$ 0,00' : 'R$ ••••••'}
			</div>
			<div style={{position: 'absolute', left: 18, right: 18, top: 128, height: 8, borderRadius: 4, background: 'rgba(255,255,255,0.1)'}}>
				<div
					style={{
						width: `${100 * (zerou ? 0 : Math.max(0.04, resto))}%`,
						height: '100%',
						borderRadius: 4,
						background: resto > 0.35 ? 'linear-gradient(90deg, #ff6a1f, #ffb27a)' : `linear-gradient(90deg, ${VERMELHO}, #ff7a6e)`,
						boxShadow: resto > 0.35 ? '0 0 10px rgba(255,110,40,0.7)' : `0 0 10px rgba(${VERM},0.7)`,
					}}
				/>
			</div>
			{linhas}
			{/* a lista some por baixo (sem borda reta) */}
			<div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 90, background: 'linear-gradient(180deg, rgba(9,12,11,0), #090c0b)'}} />
		</>
	);
};

export const Pix: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoPix(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const n = contagem(t, fx);
	const sp = mola(t, fx.ini, {damping: 14, stiffness: 170, mass: 0.7});
	const zerou = t >= fx.zera;
	const treme = tremida(t, fx.zera, 22);
	const tg = tremida(t, fx.golpe, 8);
	// lado do celular e da coluna de informacoes
	const telX = fx.dir ? 660 : 130;
	const colX = fx.dir ? 70 : 470;
	const colW = 540;
	const somePainel = lin(t, fx.zera - 0.05, fx.zera + 0.12);
	const golpe = mola(t, fx.golpe, {damping: 11, stiffness: 240, mass: 0.6});
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{transform: `translate(${treme.x + tg.x}px, ${treme.y + tg.y}px)`}}>
				{/* escuro atras de tudo (legivel por cima do podcast) */}
				<AbsoluteFill style={{background: 'radial-gradient(ellipse 560px 330px at 50% 440px, rgba(5,8,7,0.62) 0%, rgba(5,8,7,0.35) 60%, rgba(5,8,7,0) 100%)', opacity: clamp01(sp * 2)}} />
				<div
					style={{
						position: 'absolute',
						left: telX,
						top: 172,
						opacity: clamp01(sp * 3),
						transform: `perspective(1200px) translateY(${(1 - sp) * 120}px) rotateY(${(1 - sp) * (fx.dir ? 35 : -35)}deg) rotate(${fx.dir ? 3 : -3}deg)`,
					}}
				>
					<Telefone w={TEL.w} h={TEL.h} erro={zerou ? 1 : 0}>
						<TelaPix t={t} n={n} fx={fx} />
					</Telefone>
				</div>

				{/* coluna: contador de Pix + etiqueta do golpe */}
				<div style={{position: 'absolute', left: colX, width: colW, top: 0, height: 760, opacity: 1 - somePainel, filter: somePainel > 0 ? `blur(${10 * somePainel}px)` : undefined}}>
					{n > 0 && (
						<div style={{position: 'absolute', left: 0, width: colW, top: 200, textAlign: 'center'}}>
							<div
								style={{
									fontFamily: ARCHIVO,
									fontSize: 200,
									lineHeight: 1,
									color: '#fff',
									textShadow: '0 10px 30px rgba(0,0,0,0.6), 0 0 40px rgba(255,110,40,0.75), 0 0 110px rgba(255,90,20,0.45)',
									transform: `scale(${1 + 0.06 * (1 - lin(t, fx.conta1, fx.conta1 + 0.25)) * (t >= fx.conta1 ? 1 : 0)})`,
								}}
							>
								{Math.round(n)}
							</div>
							<div style={{marginTop: 8, fontFamily: MONO, fontWeight: 800, fontSize: 34, letterSpacing: '0.2em', color: '#ffb27a'}}>PIX ENVIADOS</div>
						</div>
					)}
					{t >= fx.golpe && (
						<div style={{position: 'absolute', left: 0, width: colW, top: 520, display: 'flex', justifyContent: 'center'}}>
							<div
								style={{
									display: 'flex',
									alignItems: 'center',
									gap: 16,
									padding: '14px 26px',
									borderRadius: 22,
									background: 'rgba(40,6,6,0.85)',
									border: `3px solid ${VERMELHO}`,
									boxShadow: `0 20px 40px rgba(0,0,0,0.5), 0 0 40px rgba(${VERM},0.55)`,
									transform: `scale(${1.5 - 0.5 * golpe}) rotate(${-2 * golpe}deg)`,
									opacity: clamp01(golpe * 3),
								}}
							>
								<Icone nome="alerta" tam={58} cor={VERMELHO} traco={7} brilho={`rgba(${VERM},0.6)`} />
								<div>
									<div style={{fontFamily: MONO, fontWeight: 800, fontSize: 22, letterSpacing: '0.12em', color: '#ffb3ad'}}>PRA CONTAS DE</div>
									<div style={{fontFamily: ARCHIVO, fontSize: 40, color: '#fff', lineHeight: 1.1}}>ESTELIONATÁRIO</div>
								</div>
							</div>
						</div>
					)}
				</div>

				{/* "ZEROU." no lugar do contador */}
				{zerou && (
					<div style={{position: 'absolute', left: colX, width: colW, top: 330, display: 'flex', justifyContent: 'center'}}>
						<PalavraGigante texto="ZEROU." tam={112} t0={fx.zera} cor="vermelho" />
					</div>
				)}
				<Clarao forca={0.6 * (1 - lin(t, fx.zera, fx.zera + 0.35)) * (zerou ? 1 : 0)} cor={VERM} y={420} />
			</AbsoluteFill>
		</Cena>
	);
};

// ------------------------------------------------------------------------------------------------ SENHA
const tempoSenha = (e: Bruto) => ({ini: ta(e.idx) - 0.1, digita: ta(e.digita), erro: ta(e.erro), fim: ta(e.fim_idx)});

export const sonsSenha = (e: Bruto): Som[] => {
	const fx = tempoSenha(e);
	return [
		{t: fx.ini, nome: 'swish', vol: 0.4},
		{t: fx.digita + 0.05, nome: 'clique', vol: 0.3},
		{t: fx.digita + 0.35, nome: 'clique', vol: 0.3},
		{t: fx.digita + 0.65, nome: 'clique', vol: 0.3},
		{t: fx.erro, nome: 'baque', vol: 0.5},
		{t: fx.fim, nome: 'whoosh_curto', vol: 0.25},
	];
};

const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];

export const Senha: React.FC<{e: Bruto}> = ({e}) => {
	const frame = useCurrentFrame();
	const t = frame / FPS;
	const fx = tempoSenha(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 14, stiffness: 170, mass: 0.7});
	const sw = TEL.w - 20;
	// as 6 bolinhas enchem uma a uma ate um pouco antes do "incorreta"
	const fimDigita = Math.max(fx.digita + 0.3, fx.erro - 0.12);
	const cheias = Math.floor(6 * lin(t, fx.digita, fimDigita) + 0.001);
	const erro = t >= fx.erro;
	const pe = t - fx.erro;
	const balanco = erro && pe < 0.55 ? 30 * Math.sin(pe * 40) * Math.pow(1 - pe / 0.55, 2) : 0; // "nao" de senha errada
	const faixa = mola(t, fx.erro, {damping: 11, stiffness: 230, mass: 0.6});
	const teclaAcesa = !erro && cheias > 0 && t < fimDigita + 0.1 ? Math.floor(random(`tecla${cheias}`) * 9) : -1;
	return (
		<Cena ini={fx.ini} fim={fx.fim} saida={0.25}>
			<AbsoluteFill style={{background: 'radial-gradient(ellipse 420px 330px at 50% 440px, rgba(5,8,7,0.6) 0%, rgba(5,8,7,0) 100%)', opacity: clamp01(sp * 2)}} />
			<div
				style={{
					position: 'absolute',
					left: 540 - TEL.w / 2,
					top: 172,
					opacity: clamp01(sp * 3),
					transform: `translateX(${balanco}px) perspective(1200px) translateY(${(1 - sp) * 120}px) rotateX(${(1 - sp) * 30}deg)`,
				}}
			>
				<Telefone w={TEL.w} h={TEL.h} erro={erro ? 1 : 0}>
					<div style={{position: 'absolute', left: 0, width: sw, top: 50, display: 'flex', justifyContent: 'center'}}>
						<Icone nome="cadeado" tam={64} cor={erro ? VERMELHO : '#ffffff'} traco={6} brilho={erro ? `rgba(${VERM},0.8)` : 'rgba(255,120,40,0.7)'} />
					</div>
					<div style={{position: 'absolute', left: 0, width: sw, top: 128, textAlign: 'center', fontFamily: MONO, fontWeight: 500, fontSize: 17, color: 'rgba(255,255,255,0.6)'}}>
						Digite sua senha
					</div>
					<div style={{position: 'absolute', left: 0, width: sw, top: 168, display: 'flex', justifyContent: 'center', gap: 16}}>
						{Array.from({length: 6}, (_, k) => (
							<div
								key={k}
								style={{
									width: 20,
									height: 20,
									borderRadius: 10,
									border: `2px solid ${erro ? VERMELHO : 'rgba(255,255,255,0.75)'}`,
									background: erro ? VERMELHO : k < cheias ? '#ffffff' : 'transparent',
									boxShadow: erro ? `0 0 12px rgba(${VERM},0.9)` : 'none',
								}}
							/>
						))}
					</div>
					{TECLAS.map((tecla, k) => {
						if (!tecla) return null;
						const col = k % 3;
						const lin_ = Math.floor(k / 3);
						const acesa = k === teclaAcesa;
						return (
							<div
								key={k}
								style={{
									position: 'absolute',
									left: sw / 2 + (col - 1) * 76 - 29,
									top: 232 + lin_ * 64,
									width: 58,
									height: 58,
									borderRadius: 29,
									background: acesa ? 'rgba(255,140,60,0.55)' : 'rgba(255,255,255,0.08)',
									display: 'flex',
									alignItems: 'center',
									justifyContent: 'center',
									fontFamily: MONO,
									fontWeight: 500,
									fontSize: 24,
									color: '#fff',
								}}
							>
								{tecla}
							</div>
						);
					})}
				</Telefone>
			</div>
			{/* faixa vermelha por cima do celular */}
			{erro && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 400, display: 'flex', justifyContent: 'center'}}>
					<div
						style={{
							display: 'flex',
							alignItems: 'center',
							gap: 14,
							padding: '14px 30px',
							borderRadius: 22,
							background: 'linear-gradient(180deg, #ff4a3d, #d8261c)',
							boxShadow: `0 20px 40px rgba(0,0,0,0.55), 0 0 50px rgba(${VERM},0.7)`,
							transform: `translateX(${balanco * 0.6}px) scale(${1.45 - 0.45 * faixa})`,
							opacity: clamp01(faixa * 3),
						}}
					>
						<Icone nome="xis" tam={42} cor="#ffffff" traco={11} brilho="rgba(255,255,255,0.4)" />
						<div style={{fontFamily: ARCHIVO, fontSize: 42, color: '#fff', letterSpacing: '0.02em'}}>SENHA INCORRETA</div>
					</div>
				</div>
			)}
			<Clarao forca={0.45 * (1 - lin(t, fx.erro, fx.erro + 0.3)) * (erro ? 1 : 0)} cor={VERM} y={440} />
		</Cena>
	);
};

// ------------------------------------------------------------------------------------------------ LIGACAO
const tempoLigacao = (e: Bruto) => ({
	ini: ta(e.idx) - 0.08,
	email: ta(e.email),
	emailNao: ta(e.email_nao),
	cel: ta(e.cel),
	celNao: ta(e.cel_nao),
	invadiram: ta(e.invadiram),
	fim: ta(e.fim_idx),
});

export const sonsLigacao = (e: Bruto): Som[] => {
	const fx = tempoLigacao(e);
	return [
		{t: fx.ini, nome: 'swish', vol: 0.4},
		{t: fx.email, nome: 'cartao1', vol: 0.35},
		{t: fx.emailNao, nome: 'impacto_leve', vol: 0.4},
		{t: fx.cel, nome: 'cartao2', vol: 0.35},
		{t: fx.celNao, nome: 'impacto_leve', vol: 0.4},
		{t: fx.invadiram - 0.45, nome: 'riser', vol: 0.25},
		{t: fx.invadiram, nome: 'impacto', vol: 0.6},
		{t: fx.invadiram + 0.04, nome: 'baque', vol: 0.55},
		{t: fx.fim, nome: 'whoosh_curto', vol: 0.25},
	];
};

const Linha: React.FC<{t: number; y: number; icone: string; rotulo: string; t0: number; tNao: number}> = ({t, y, icone, rotulo, t0, tNao}) => {
	if (t < t0) return null;
	const sp = mola(t, t0, {damping: 13, stiffness: 190, mass: 0.6});
	const nao = t >= tNao;
	const px = mola(t, tNao, {damping: 9, stiffness: 260, mass: 0.5});
	return (
		<div style={{position: 'absolute', left: 26, right: 26, top: y, height: 150, opacity: clamp01(sp * 3), transform: `translateX(${(1 - sp) * 80}px)`}}>
			<div
				style={{
					position: 'absolute',
					left: 0,
					top: 16,
					width: 92,
					height: 92,
					borderRadius: 24,
					background: nao ? `rgba(${VERM},0.16)` : 'rgba(255,255,255,0.07)',
					border: `2px solid ${nao ? `rgba(${VERM},0.7)` : 'rgba(255,255,255,0.18)'}`,
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
				}}
			>
				<Icone nome={icone} tam={60} traco={6} cor="#ffffff" />
			</div>
			<div style={{position: 'absolute', left: 120, top: 14, fontFamily: ARCHIVO, fontSize: 50, color: '#fff', letterSpacing: '0.02em'}}>{rotulo}</div>
			<div style={{position: 'absolute', left: 122, top: 84, fontFamily: MONO, fontWeight: 800, fontSize: 26, letterSpacing: '0.1em', color: nao ? VERMELHO : 'rgba(255,255,255,0.45)'}}>
				{nao ? 'NÃO É ESSE' : 'conferindo...'}
			</div>
			{/* bolinha: girando (conferindo) e depois X vermelho */}
			<div style={{position: 'absolute', right: 0, top: 22, width: 80, height: 80}}>
				{!nao ? (
					<div
						style={{
							width: 80,
							height: 80,
							borderRadius: 40,
							border: '6px solid rgba(255,255,255,0.12)',
							borderTopColor: '#ff8a3d',
							transform: `rotate(${(t - t0) * 540}deg)`,
						}}
					/>
				) : (
					<div
						style={{
							width: 80,
							height: 80,
							borderRadius: 40,
							background: VERMELHO,
							boxShadow: `0 0 30px rgba(${VERM},0.8)`,
							display: 'flex',
							alignItems: 'center',
							justifyContent: 'center',
							transform: `scale(${1.5 - 0.5 * px})`,
						}}
					>
						<Icone nome="xis" tam={54} cor="#ffffff" traco={12} brilho="rgba(255,255,255,0.3)" />
					</div>
				)}
			</div>
		</div>
	);
};

export const Ligacao: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const fx = tempoLigacao(e);
	if (t < fx.ini || t > fx.fim + 0.35) return null;
	const sp = mola(t, fx.ini, {damping: 14, stiffness: 170, mass: 0.7});
	const carimbo = mola(t, fx.invadiram, {damping: 10, stiffness: 260, mass: 0.7});
	const inv = t >= fx.invadiram;
	const treme = tremida(t, fx.invadiram, 22);
	const sw = 280 - 20;
	const seg = Math.max(0, Math.floor(t - fx.ini) + 12); // tempo da ligacao (ja comecou um pouco antes)
	const ondas = [0, 1].map((k) => ((t - fx.ini) * 0.9 + k * 0.5) % 1);
	return (
		<Cena ini={fx.ini} fim={fx.fim}>
			<AbsoluteFill style={{transform: `translate(${treme.x}px, ${treme.y}px)`}}>
				<AbsoluteFill style={{background: 'radial-gradient(ellipse 600px 340px at 50% 440px, rgba(5,8,7,0.6) 0%, rgba(5,8,7,0.3) 65%, rgba(5,8,7,0) 100%)', opacity: clamp01(sp * 2)}} />
				{/* celular em ligacao com o banco */}
				<div style={{position: 'absolute', left: 100, top: 172, opacity: clamp01(sp * 3), transform: `perspective(1200px) translateX(${(1 - sp) * -120}px) rotateY(${(1 - sp) * -35}deg) rotate(-3deg)`}}>
					<Telefone w={280} h={536}>
						{ondas.map((o, k) => (
							<div
								key={k}
								style={{
									position: 'absolute',
									left: sw / 2 - 60 - 50 * o,
									top: 110 - 60 - 50 * o,
									width: 120 + 100 * o,
									height: 120 + 100 * o,
									borderRadius: '50%',
									border: '3px solid rgba(255,140,60,0.8)',
									opacity: 0.7 * (1 - o),
								}}
							/>
						))}
						<div style={{position: 'absolute', left: sw / 2 - 60, top: 50, width: 120, height: 120, borderRadius: 60, background: 'linear-gradient(160deg, rgba(255,140,60,0.35), rgba(255,255,255,0.06))', border: '2px solid rgba(255,178,122,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
							<Icone nome="banco" tam={74} traco={6} />
						</div>
						<div style={{position: 'absolute', left: 0, width: sw, top: 196, textAlign: 'center', fontFamily: ARCHIVO, fontSize: 36, color: '#fff'}}>BANCO</div>
						<div style={{position: 'absolute', left: 0, width: sw, top: 246, textAlign: 'center', fontFamily: MONO, fontWeight: 800, fontSize: 17, letterSpacing: '0.12em', color: '#ffb27a'}}>EM LIGAÇÃO</div>
						<div style={{position: 'absolute', left: 0, width: sw, top: 272, textAlign: 'center', fontFamily: MONO, fontWeight: 500, fontSize: 26, color: '#fff'}}>
							{`00:${String(seg).padStart(2, '0')}`}
						</div>
						<div style={{position: 'absolute', left: sw / 2 - 38, top: 400, width: 76, height: 76, borderRadius: 38, background: VERMELHO, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 0 24px rgba(${VERM},0.6)`}}>
							<div style={{transform: 'rotate(135deg)'}}>
								<Icone nome="telefone" tam={44} cor="#ffffff" traco={7} brilho="rgba(255,255,255,0.2)" />
							</div>
						</div>
					</Telefone>
				</div>
				{/* VERIFICACAO */}
				<div
					style={{
						position: 'absolute',
						left: 418,
						top: 182,
						width: 590,
						height: 518,
						borderRadius: 34,
						background: 'rgba(255,255,255,0.07)',
						border: '2px solid rgba(255,255,255,0.18)',
						boxShadow: '0 30px 60px rgba(0,0,0,0.45)',
						backdropFilter: 'blur(16px)',
						opacity: clamp01(sp * 3),
						transform: `translateX(${(1 - sp) * 140}px)`,
					}}
				>
					<div style={{position: 'absolute', left: 30, top: 26, fontFamily: MONO, fontWeight: 800, fontSize: 32, letterSpacing: '0.18em', color: '#ffb27a'}}>VERIFICAÇÃO</div>
					<div style={{position: 'absolute', left: 30, right: 30, top: 80, height: 2, background: 'rgba(255,255,255,0.14)'}} />
					<Linha t={t} y={110} icone="email" rotulo="E-MAIL" t0={fx.email} tNao={fx.emailNao} />
					<Linha t={t} y={290} icone="telefone" rotulo="CELULAR" t0={fx.cel} tNao={fx.celNao} />
				</div>
				{/* carimbo INVADIRAM */}
				{inv && (
					<>
						<AbsoluteFill style={{background: 'radial-gradient(ellipse 520px 260px at 50% 440px, rgba(20,3,3,0.75) 0%, rgba(20,3,3,0) 100%)', opacity: clamp01(carimbo * 2)}} />
						<div style={{position: 'absolute', left: 0, width: 1080, top: 370, display: 'flex', justifyContent: 'center'}}>
							<div
								style={{
									padding: '12px 40px',
									border: `10px solid ${VERMELHO}`,
									borderRadius: 20,
									background: 'rgba(30,4,4,0.82)',
									fontFamily: ARCHIVO,
									fontSize: 100,
									lineHeight: 1.05,
									letterSpacing: '0.04em',
									color: VERMELHO,
									textShadow: `0 0 30px rgba(${VERM},0.7)`,
									boxShadow: `0 0 60px rgba(${VERM},0.6), 0 30px 60px rgba(0,0,0,0.6)`,
									transform: `rotate(-9deg) scale(${2.3 - 1.3 * carimbo})`,
									opacity: clamp01(carimbo * 3),
								}}
							>
								INVADIRAM
							</div>
						</div>
					</>
				)}
				<Clarao forca={0.55 * (1 - lin(t, fx.invadiram, fx.invadiram + 0.35)) * (inv ? 1 : 0)} cor={VERM} y={450} />
			</AbsoluteFill>
		</Cena>
	);
};
