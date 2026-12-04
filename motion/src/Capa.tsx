import React from 'react';
import {AbsoluteFill, getInputProps, OffthreadVideo, staticFile} from 'remotion';
import capaArquivo from './capa.json';
import {Podcast} from './camadas/Podcast';
import {ARCHIVO, MONO} from './fontes';
import {Fundo, Grao, PalavraGigante} from './fx/Comum';
import {CarroEletrico} from './fx/Icones';
import {Bruto, CAMERA, FPS, LAYOUT} from './tempo';

// CAPA do video. Mesmo estilo do corte: fundo
// colorido, palavra 3D e o convidado no quadro de cantos redondos, num quadro em que a expressao dele e forte.
// Tudo que importa fica entre y=240 e y=1680 (o perfil do TikTok mostra a capa cortada em 3:4).
// Gerar: npx remotion still Capa "<saida>.jpg" --frame=60 --image-format=jpeg --jpeg-quality=95
// "modelo": "blocos" no capa.json -> CapaBlocos (abaixo). Sem modelo -> a capa do teste 14 (CapaFaixa).
// o app passa a capa de cada corte por --props (sem props vale o capa.json daqui)
const capa = ((getInputProps() as Bruto).capa ?? capaArquivo) as Bruto;
export const Capa: React.FC = () => (capa.modelo === 'blocos' ? <CapaBlocos /> : <CapaFaixa />);

// CAPA EM BLOCOS (16/10/2026, primeiro corte de financas): carimbo em cima, o ROSTO no meio (nenhum texto em cima do
// rosto) e o numero/palavra GRANDE + etiqueta embaixo, em cima de fundo escuro (letra sempre legivel). Corrige o que
// deu errado na capa do teste 14 (texto sumindo na parede clara e cobrindo a testa).
// capa.json: rosto_s (segundo do corte), rosto_w / rosto_x / rosto_y (recorte no video original; sem eles usa o
// rastreio), carimbo, grande, tam_grande, etiqueta.
const QUADRO_DA_IMAGEM = 60; // a imagem e gerada no quadro 60 (--frame=60)
const CapaBlocos: React.FC = () => {
	const c = capa as Bruto;
	const quadro = Math.round(c.rosto_s * FPS);
	const cam = CAMERA[Math.min(CAMERA.length - 1, quadro)];
	const larg: number = c.rosto_w ?? cam[2];
	const x0: number = c.rosto_x ?? cam[0];
	const y0: number = c.rosto_y ?? cam[1];
	const s = 1080 / larg;
	const BANDA = {y: 360, h: 960};
	// 16/10/2026 (episodio 3): "cor": "positivo" = carimbo e etiqueta na cor do tema (verde nas financas) em vez de
	// vermelho (vermelho fica para golpe, divida, perda). Carimbo comprido diminui a letra para caber.
	const pos = c.cor === 'positivo';
	const corC = pos ? '#ff8a3d' : '#ff3b30';
	const corCRgb = pos ? '255,110,40' : '255,59,48';
	const tamCarimbo = c.tam_carimbo ?? Math.min(112, 820 / (Math.max(1, String(c.carimbo ?? '').length) * 0.8));
	const fade = 'linear-gradient(180deg, rgba(0,0,0,0) 0%, #000 14%, #000 74%, rgba(0,0,0,0) 100%)';
	return (
		<AbsoluteFill style={{backgroundColor: '#050807'}}>
			<AbsoluteFill
				style={{
					background:
						'radial-gradient(ellipse 820px 520px at 50% 18%, rgba(255,110,40,0.32), rgba(255,110,40,0) 70%), radial-gradient(ellipse 900px 600px at 50% 88%, rgba(255,110,40,0.3), rgba(255,110,40,0) 70%)',
				}}
			/>
			<Grao forca={0.08} />
			{/* o rosto (quadro do video escolhido em rosto_s) */}
			<div style={{position: 'absolute', left: 0, top: BANDA.y, width: 1080, height: BANDA.h, overflow: 'hidden', WebkitMaskImage: fade, maskImage: fade}}>
				<OffthreadVideo
					src={staticFile('base.mp4')}
					muted
					trimBefore={Math.max(0, quadro - QUADRO_DA_IMAGEM)}
					style={{position: 'absolute', left: -x0 * s, top: -y0 * s, width: 1920 * s, height: 1080 * s, maxWidth: 'none'}}
				/>
			</div>
			{/* carimbo em cima (em cima do fundo escuro, acima da cabeca) */}
			{c.carimbo && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 250, display: 'flex', justifyContent: 'center'}}>
					<div
						style={{
							padding: '10px 40px',
							border: `10px solid ${corC}`,
							borderRadius: 22,
							background: pos ? 'rgba(4,20,10,0.85)' : 'rgba(30,4,4,0.85)',
							fontFamily: ARCHIVO,
							fontSize: tamCarimbo,
							lineHeight: 1.05,
							letterSpacing: '0.04em',
							color: corC,
							textShadow: `0 0 30px rgba(${corCRgb},0.7)`,
							boxShadow: `0 0 70px rgba(${corCRgb},0.55), 0 30px 60px rgba(0,0,0,0.6)`,
							transform: 'rotate(-5deg)',
						}}
					>
						{c.carimbo}
					</div>
				</div>
			)}
			{/* escuro embaixo, para o numero grande ficar legivel */}
			<div style={{position: 'absolute', left: 0, right: 0, top: 1150, height: 770, background: 'linear-gradient(180deg, rgba(5,8,7,0) 0%, rgba(5,8,7,0.85) 30%, #050807 60%)'}} />
			<div style={{position: 'absolute', left: 0, width: 1080, top: c.grande_y ?? 1290, display: 'flex', justifyContent: 'center'}}>
				<PalavraGigante texto={c.grande} tam={c.tam_grande ?? 190} t0={0} />
			</div>
			{c.etiqueta && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: c.etiqueta_y ?? 1535, display: 'flex', justifyContent: 'center'}}>
					<div
						style={{
							padding: '14px 34px',
							borderRadius: 24,
							background: pos ? 'linear-gradient(180deg, #ff9a52, #e2601c)' : 'linear-gradient(180deg, #ff4a3d, #d8261c)',
							boxShadow: `0 20px 40px rgba(0,0,0,0.55), 0 0 40px rgba(${corCRgb},0.6)`,
							fontFamily: ARCHIVO,
							fontSize: Math.min(58, 900 / (Math.max(1, String(c.etiqueta).length) * 0.8)),
							color: '#fff',
							letterSpacing: '0.02em',
						}}
					>
						{c.etiqueta}
					</div>
				</div>
			)}
			{c.rodape && (
				<div style={{position: 'absolute', left: 0, width: 1080, top: 1640, textAlign: 'center', fontFamily: MONO, fontWeight: 800, fontSize: 28, letterSpacing: '0.2em', color: '#ffb27a'}}>
					{c.rodape}
				</div>
			)}
		</AbsoluteFill>
	);
};

const CapaFaixa: React.FC = () => {
	const cf = capa as Bruto;
	return (
	<AbsoluteFill style={{backgroundColor: '#000'}}>
		<Fundo />
		{/* o convidado (quadro escolhido em capa.json; a imagem e gerada no quadro 60) */}
		<Podcast zoom={cf.zoom_rosto} pose={{zoom: 1, giro: 0, dx: 0}} tonto={0} vhs={0} fixo={{quadro: Math.round(cf.rosto_s * FPS), render: 60}} />
		{/* tela cheia: escurece o alto (onde fica o texto) e some antes dos olhos */}
		{LAYOUT === 'tela_cheia' && (
			<AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(5,3,10,0.85) 0%, rgba(5,3,10,0.75) 27%, rgba(5,3,10,0.4) 36%, rgba(5,3,10,0) 42%)'}} />
		)}
		{/* assunto: icone + etiqueta */}
		<div style={{position: 'absolute', left: 0, width: 1080, top: 262, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 22}}>
			{cf.icone === 'carro_eletrico' && <CarroEletrico larg={190} carga={1} />}
			<div
				style={{
					padding: '14px 30px',
					borderRadius: 999,
					background: 'rgba(12,8,22,0.75)',
					border: '2px solid rgba(255,178,122,0.8)',
					boxShadow: '0 0 30px rgba(255,110,40,0.45)',
					fontFamily: ARCHIVO,
					fontSize: 44,
					letterSpacing: '0.03em',
					color: '#fff',
				}}
			>
				{cf.assunto}
			</div>
		</div>
		{/* o que NAO e (riscado) */}
		{cf.riscado && (
			<div style={{position: 'absolute', left: 0, width: 1080, top: 384, display: 'flex', justifyContent: 'center'}}>
				<div style={{position: 'relative', fontFamily: ARCHIVO, fontSize: 96, color: 'rgba(255,255,255,0.8)', letterSpacing: '0.02em', textShadow: '0 6px 20px rgba(0,0,0,0.5)'}}>
					{cf.riscado}
					<svg width="110%" height={60} viewBox="0 0 100 20" preserveAspectRatio="none" style={{position: 'absolute', left: '-5%', top: 38, overflow: 'visible'}}>
						<path d="M0 12 C 30 6, 65 15, 100 8" stroke="#e8262b" strokeWidth={4.5} strokeLinecap="round" fill="none" style={{filter: 'drop-shadow(0 0 8px rgba(232,38,43,0.8))'}} />
					</svg>
				</div>
			</div>
		)}
		{/* a palavra GIGANTE (o que e) */}
		<div style={{position: 'absolute', left: 0, width: 1080, top: cf.riscado ? 506 : 440, display: 'flex', justifyContent: 'center'}}>
			<PalavraGigante texto={cf.grande} tam={cf.tam_grande} t0={0} />
		</div>
	</AbsoluteFill>
);
};
