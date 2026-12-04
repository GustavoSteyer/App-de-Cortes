import React from 'react';
import {AbsoluteFill, Img, random, staticFile, useCurrentFrame} from 'remotion';
import {Bruto, clamp01, FPS, lin, mola, saiRapido, Som, ta} from '../tempo';
import {Cena, Pilula} from './Comum';
import {Icone} from './Icones';

// "obrigo TODO MUNDO a CORRER atras de CARRO ELETRICO": carrinhos correndo pela estrada; no "carro" a foto de um
// BYD (regra: carro eletrico = BYD) vem de longe no meio de linhas de velocidade; no "eletrico" ganha o raio.
export const tempoCorrida = (e: Bruto) => ({ini: ta(e.idx), correr: ta(e.correr), carro: ta(e.carro), eletrico: ta(e.eletrico), fim: ta(e.fim_idx)});

export const sonsCorrida = (e: Bruto): Som[] => {
	const c = tempoCorrida(e);
	return [
		{t: c.ini, nome: 'carro_vento', vol: 0.3},
		{t: c.correr - 0.1, nome: 'carro_vento', vol: 0.3},
		{t: c.carro - 0.05, nome: 'whoosh', vol: 0.35},
		{t: c.carro + 0.05, nome: 'impacto_leve', vol: 0.35},
		{t: c.eletrico, nome: 'carga', vol: 0.35},
		{t: c.fim, nome: 'whoosh_curto', vol: 0.25},
	];
};

export const Corrida: React.FC<{e: Bruto}> = ({e}) => {
	const frame = useCurrentFrame();
	const t = frame / FPS;
	const c = tempoCorrida(e);
	const foto = mola(t, c.carro, {damping: 14, stiffness: 120, mass: 0.8});
	const raio = mola(t, c.eletrico, {damping: 10, stiffness: 240, mass: 0.5});
	const linhas = lin(t, c.correr - 0.2, c.correr + 0.1) * (1 - 0.5 * lin(t, c.carro + 0.3, c.carro + 0.8));
	return (
		<Cena ini={c.ini} fim={c.fim}>
			<AbsoluteFill>
				{/* linhas de velocidade saindo do meio */}
				{linhas > 0 &&
					Array.from({length: 26}, (_, k) => {
						const ang = (k / 26) * Math.PI * 2 + random(`la${k}`) * 0.2;
						const fase = (t * 2.6 + random(`lf${k}`)) % 1;
						const d0 = 120 + 520 * fase;
						const comp = 90 + 160 * fase;
						return (
							<div
								key={k}
								style={{
									position: 'absolute',
									left: 540 + Math.cos(ang) * d0,
									top: 455 + Math.sin(ang) * d0 * 0.62,
									width: comp,
									height: 4,
									borderRadius: 2,
									background: 'linear-gradient(90deg, rgba(255,210,170,0), rgba(255,230,210,0.9))',
									transform: `rotate(${(ang * 180) / Math.PI}deg)`,
									transformOrigin: '0% 50%',
									opacity: linhas * (1 - fase) * 0.8,
								}}
							/>
						);
					})}
				{/* estrada + carrinhos correndo ("todo mundo") */}
				<div style={{position: 'absolute', left: 40, width: 1000, top: 700, height: 4, background: 'linear-gradient(90deg, rgba(255,140,60,0), #ffb27a, rgba(255,140,60,0))', opacity: 1 - foto * 0.7}} />
				{[0, 1, 2, 3, 4].map((k) => {
					const parte = c.ini + k * 0.12;
					const andou = Math.pow(lin(t, parte, c.correr + 0.6 + k * 0.08), 1.6);
					const x = -180 + 1400 * saiRapido(andou) * 0.85 + 400 * Math.pow(lin(t, c.correr, c.correr + 0.8), 2);
					const tam = 200 - k * 12;
					return (
						<div key={k} style={{position: 'absolute', left: x - k * 90, top: 470 + (k % 2) * 110, opacity: (1 - foto) * clamp01(lin(t, parte, parte + 0.1))}}>
							{[0, 1, 2].map((r) => (
								<div
									key={r}
									style={{
										position: 'absolute',
										left: -120 - r * 30,
										top: tam * (0.42 + r * 0.08),
										width: 130,
										height: 4,
										borderRadius: 2,
										background: 'linear-gradient(90deg, rgba(255,178,122,0), rgba(255,220,190,0.85))',
									}}
								/>
							))}
							<Icone nome="carro" tam={tam} traco={5} />
						</div>
					);
				})}
				{/* foto do carro eletrico chegando de longe. 16/10/2026: ele achou a foto "um pouco cortada" -> o quadro tem o
				    formato da propria foto (3:2), zoom de no maximo 3%, etiqueta e raio fora do carro */}
				{t >= c.carro && (
					<div
						style={{
							position: 'absolute',
							left: 135,
							top: 178,
							width: 810,
							height: 540,
							borderRadius: 38,
							overflow: 'hidden',
							border: '3px solid rgba(255,150,80,0.95)',
							boxShadow: '0 40px 80px rgba(0,0,0,0.55), 0 0 70px rgba(255,120,40,0.5)',
							transform: `scale(${0.2 + 0.8 * foto})`,
							opacity: clamp01(foto * 3),
							filter: foto < 0.7 ? `blur(${(0.7 - foto) * 20}px)` : undefined,
						}}
					>
						<Img src={staticFile(`fotos/${e.foto}`)} style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1 + 0.03 * lin(t, c.carro, c.fim)})`}} />
						<div style={{position: 'absolute', left: 22, top: 22}}>
							<Pilula texto={e.rotulo} t0={c.eletrico + 0.05} tam={28} />
						</div>
					</div>
				)}
				{t >= c.eletrico && (
					<div
						style={{
							position: 'absolute',
							left: 885,
							// 16/10/2026: era 118; desceu para nao encostar na legenda (que fica logo acima dos efeitos no layout faixa)
							top: 168,
							width: 130,
							height: 130,
							borderRadius: 65,
							background: 'linear-gradient(160deg, #ffd25a, #ff6a1f)',
							boxShadow: '0 0 50px rgba(255,170,40,0.9)',
							display: 'flex',
							alignItems: 'center',
							justifyContent: 'center',
							transform: `scale(${0.2 + 0.8 * raio}) rotate(${(1 - raio) * -90}deg)`,
						}}
					>
						<Icone nome="raio" tam={80} cor="#1a1024" brilho="rgba(255,255,255,0.4)" />
					</div>
				)}
			</AbsoluteFill>
		</Cena>
	);
};
