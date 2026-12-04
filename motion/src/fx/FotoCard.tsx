import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {Bruto, clamp01, FPS, lin, mola, Som, ta, tremida} from '../tempo';
import {Cena, Clarao, Estrelas, PalavraGigante, Pilula} from './Comum';
import {Icone} from './Icones';

// FOTO + EFEITO. Estilos:
//  china   -> bandeira + "CHINA" gigante em 3D vermelho batendo + estrelinhas douradas (junta foto e efeito)
//  fabrica -> linha de montagem + esteira com carrinhos andando embaixo + etiqueta "MARCAS TRADICIONAIS"
const CX = 70;
const CY = 190;
const CW = 940;

export const tempoFoto = (e: Bruto) => ({ini: ta(e.idx), fim: ta(e.fim_idx) - 0.15});

export const sonsFoto = (e: Bruto): Som[] => {
	const {ini, fim} = tempoFoto(e);
	const s: Som[] = [
		{t: ini, nome: 'whoosh_curto', vol: 0.35},
		{t: fim, nome: 'whoosh_curto', vol: 0.25},
	];
	if (e.estilo === 'china') s.push({t: ini + 0.22, nome: 'impacto', vol: 0.5}, {t: ini + 0.24, nome: 'brilho', vol: 0.3}); // brilho: ele gosta (16/10)
	if (e.estilo === 'fabrica') s.push({t: ini + 0.3, nome: 'cartao2', vol: 0.35});
	return s;
};

// FOTO GENÉRICA (sem "estilo", 16/10/2026, cortes de finanças): o quadro segue o formato da própria foto ("prop" =
// largura/altura) para NUNCA cortar o objeto (regra da foto do BYD), zoom bem leve, etiqueta opcional ("rotulo") e
// palavra grande opcional embaixo ("palavra", na palavra "palavra_idx"; "cor": "vermelho" para golpe/perda).
const FotoGenerica: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const {ini, fim} = tempoFoto(e);
	const prop = Number(e.prop ?? 1.5);
	// 20/10/2026: foto SEM frase embaixo e sem etiqueta, só a foto, bem maior
	const temPalavra = false;
	// 20/10/2026: quadro um pouco maior (antes 900 x 450) e a foto SEMPRE inteira (contain, sem zoom)
	const maxW = 1020;
	const maxH = prop < 1 ? 560 : 680; // foto em pe: 560 (22/10/2026: a de 760 encostava na legenda e na faixa preta)
	let w = maxW;
	let h = w / prop;
	if (h > maxH) {
		h = maxH;
		w = h * prop;
	}
	const x = 540 - w / 2;
	const y = temPalavra ? 180 : 450 - h / 2;
	const sp = mola(t, ini, {damping: 13, stiffness: 150, mass: 0.8});
	const brilho = lin(t, ini + 0.12, ini + 0.75);
	const tPal = ta(e.palavra_idx ?? e.idx) + 0.22;
	const vermelho = e.cor === 'vermelho';
	const cor = vermelho ? '255,70,50' : '255,140,60';
	const treme = temPalavra ? tremida(t, tPal, 10) : {x: 0, y: 0};
	return (
		<Cena ini={ini} fim={fim}>
			<AbsoluteFill style={{transform: `translate(${treme.x}px, ${treme.y}px)`}}>
				<div
					style={{
						position: 'absolute',
						left: x,
						top: y,
						width: w,
						height: h,
						borderRadius: 34,
						overflow: 'hidden',
						border: `3px solid rgba(${cor},0.95)`,
						boxShadow: `0 40px 80px rgba(0,0,0,0.55), 0 0 60px rgba(${cor},0.45)`,
						opacity: clamp01(sp * 3),
						transform: `perspective(1400px) translateY(${(1 - sp) * 110}px) rotateX(${(1 - sp) * -55}deg) scale(${0.7 + 0.3 * sp})`,
						filter: sp < 0.6 ? `blur(${(0.6 - sp) * 18}px)` : undefined,
					}}
				>
					{/* contain + sem zoom: nenhum pedaço do carro/motor fica de fora (o quadro já tem o formato da foto) */}
					{/* 22/10/2026: "video" = vídeo baixado no mesmo quadro, sem som,
					    começando no segundo "inicio" do vídeo na hora em que o efeito entra */}
					{e.video ? (
						<Sequence from={Math.round(ini * FPS)} layout="none">
							<OffthreadVideo src={staticFile(`fotos/${e.video}`)} startFrom={Math.round(Number(e.inicio ?? 0) * FPS)} muted style={{width: '100%', height: '100%', objectFit: 'contain', background: '#0b0b0d'}} />
						</Sequence>
					) : (
						<Img src={staticFile(`fotos/${e.foto}`)} style={{width: '100%', height: '100%', objectFit: 'contain', background: '#0b0b0d'}} />
					)}
					<div
						style={{
							position: 'absolute',
							inset: 0,
							background: `linear-gradient(105deg, rgba(255,255,255,0) ${-30 + 160 * brilho}%, rgba(255,255,255,0.35) ${-22 + 160 * brilho}%, rgba(255,255,255,0) ${-14 + 160 * brilho}%)`,
							mixBlendMode: 'screen',
						}}
					/>
					{/* 20/10/2026: com palavra embaixo, o rótulo fica
					    SEMPRE dentro da foto (em cima), menor se a foto for estreita; embaixo da foto só cabe uma coisa */}
					{false && e.rotulo && (
						<div style={{position: 'absolute', left: 16, top: 16}}>
							<Pilula texto={e.rotulo} t0={ini + 0.3} tam={Math.min(30, (w - 90) / (e.rotulo.length * 0.72))} cor={vermelho ? '#ff3b30' : '#ff8a3d'} />
						</div>
					)}
				</div>
				{/* foto estreita (em pe): o rotulo nao cabe dentro e ficava cortado -> vai embaixo, fora da foto (19/10/2026) */}
				{false && e.rotulo && (
					<div style={{position: 'absolute', left: 0, width: 1080, top: y + h + 14, display: 'flex', justifyContent: 'center'}}>
						<Pilula texto={e.rotulo} t0={ini + 0.3} tam={30} cor={vermelho ? '#ff3b30' : '#ff8a3d'} />
					</div>
				)}
				{temPalavra && t >= tPal && (
					<>
						{/* 20/10/2026: folga de 30 px entre a foto e a palavra (antes encostava e as letras cobriam a foto) */}
						<div style={{position: 'absolute', left: 0, width: 1080, top: y + h + 30, display: 'flex', justifyContent: 'center'}}>
							<PalavraGigante texto={e.palavra} tam={Math.min(110, 1300 / Math.max(5, e.palavra.length))} t0={tPal} cor={vermelho ? 'vermelho' : 'laranja'} inclina={false} origem="50% 0%" />
						</div>
						{!vermelho && <Estrelas t0={tPal} x={540} y={y + h + 80} n={12} raio={380} />}
						<Clarao forca={0.45 * (1 - lin(t, tPal, tPal + 0.3))} cor={vermelho ? '255,60,40' : '255,150,70'} y={y + h + 80} />
					</>
				)}
			</AbsoluteFill>
		</Cena>
	);
};

export const FotoCard: React.FC<{e: Bruto}> = ({e}) => {
	if (!e.estilo) return <FotoGenerica e={e} />;
	return <FotoEstilo e={e} />;
};

const FotoEstilo: React.FC<{e: Bruto}> = ({e}) => {
	const t = useCurrentFrame() / FPS;
	const {ini, fim} = tempoFoto(e);
	const china = e.estilo === 'china';
	const CH = china ? 470 : 440;
	const sp = mola(t, ini, {damping: 13, stiffness: 150, mass: 0.8});
	const kb = lin(t, ini, fim + 0.3); // zoom lento dentro da foto (Ken Burns)
	const brilho = lin(t, ini + 0.12, ini + 0.75);
	const tPal = ini + 0.22;
	const treme = china ? tremida(t, tPal, 14) : {x: 0, y: 0};
	const cor = china ? '255,70,50' : '255,140,60';

	return (
		<Cena ini={ini} fim={fim}>
			<AbsoluteFill style={{transform: `translate(${treme.x}px, ${treme.y}px)`}}>
				<div
					style={{
						position: 'absolute',
						left: CX,
						top: CY,
						width: CW,
						height: CH,
						borderRadius: 38,
						overflow: 'hidden',
						border: `3px solid rgba(${cor},0.95)`,
						boxShadow: `0 40px 80px rgba(0,0,0,0.55), 0 0 70px rgba(${cor},0.5)`,
						opacity: clamp01(sp * 3),
						transform: `perspective(1400px) translateY(${(1 - sp) * 110}px) rotateX(${(1 - sp) * -55}deg) scale(${0.7 + 0.3 * sp})`,
						filter: sp < 0.6 ? `blur(${(0.6 - sp) * 18}px)` : undefined,
					}}
				>
					<Img
						src={staticFile(`fotos/${e.foto}`)}
						style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1.06 + 0.1 * kb}) translateX(${-24 * kb}px)`}}
					/>
					<div style={{position: 'absolute', inset: 0, background: 'linear-gradient(0deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0) 45%)'}} />
					<div
						style={{
							position: 'absolute',
							inset: 0,
							background: `linear-gradient(105deg, rgba(255,255,255,0) ${-30 + 160 * brilho}%, rgba(255,255,255,0.35) ${-22 + 160 * brilho}%, rgba(255,255,255,0) ${-14 + 160 * brilho}%)`,
							mixBlendMode: 'screen',
						}}
					/>
					{!china && (
						<div style={{position: 'absolute', left: 26, top: 26}}>
							<Pilula texto={e.rotulo} t0={ini + 0.3} tam={30} />
						</div>
					)}
				</div>

				{china && (
					<>
						<div style={{position: 'absolute', left: 0, width: 1080, top: CY + CH - 150, display: 'flex', justifyContent: 'center'}}>
							<PalavraGigante texto={e.palavra} tam={150} t0={tPal} cor="vermelho" />
						</div>
						<Estrelas t0={tPal} x={540} y={CY + CH - 70} n={16} raio={480} />
						<Clarao forca={0.55 * (1 - lin(t, tPal, tPal + 0.3)) * (t >= tPal ? 1 : 0)} cor="255,60,40" y={CY + CH - 70} />
					</>
				)}

				{!china && (
					// esteira da fabrica: carrinhos andando sem parar
					<div
						style={{
							position: 'absolute',
							left: CX,
							top: CY + CH + 12,
							width: CW,
							height: 70,
							borderRadius: 22,
							overflow: 'hidden',
							background: 'rgba(12,8,22,0.6)',
							border: '1.5px solid rgba(255,255,255,0.16)',
							transform: `scaleX(${lin(t, ini + 0.2, ini + 0.5)})`,
							transformOrigin: '0% 50%',
						}}
					>
						<div
							style={{
								position: 'absolute',
								inset: 0,
								backgroundImage: 'repeating-linear-gradient(120deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 14px, rgba(255,255,255,0) 14px, rgba(255,255,255,0) 28px)',
								backgroundPosition: `${(t * 180) % 56}px 0px`,
							}}
						/>
						{[0, 1, 2, 3, 4].map((k) => {
							const x = ((k * 230 + (t - ini) * 180) % 1150) - 120;
							return (
								<div key={k} style={{position: 'absolute', left: x, top: -4}}>
									<Icone nome="carro" tam={72} traco={6} />
								</div>
							);
						})}
					</div>
				)}
			</AbsoluteFill>
		</Cena>
	);
};
