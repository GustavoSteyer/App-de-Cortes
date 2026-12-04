import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Legenda} from './camadas/Legenda';
import {Podcast, Pose} from './camadas/Podcast';
import {Agua, Bomba, Eixos, Guincho, Largada, Motor, Painel, Placa, Seta, Turbo, Velocimetro, VsFotos} from './fx/Carros';
import {Baliza, Etiqueta, Faixas, Pneu, Suspensao, Ultrapassagem, Volta} from './fx/CarrosNovos';
import {Cartoes} from './fx/Cartoes';
import {Ligacao, Pix, Senha} from './fx/Celular';
import {Chave} from './fx/Chave';
import {Fundo} from './fx/Comum';
import {Corrida} from './fx/Corrida';
import {Distancia} from './fx/Distancia';
import {Dreno} from './fx/Dreno';
import {Barras, Carimbo, Conta, Lista, Numero, Versus} from './fx/Financas';
import {FotoCard} from './fx/FotoCard';
import {MidiaCapcut} from './fx/MidiaCapcut';
import {Gancho} from './fx/Gancho';
import {Impacto, SAIDA_ANTES, SAIDA_DUR} from './fx/Impacto';
import {MudaTudo} from './fx/MudaTudo';
import {Multidao} from './fx/Multidao';
import {Olho} from './fx/Olho';
import {Rotativo, Scanner} from './fx/Oficina';
import {Bateria, Dupla, Micrometro} from './fx/Garagem';
import {Datacenter, Rendimento} from './fx/Dinheiro';
import {Blusinha, Entregador, Heranca, Mandato, Parcelas, Piramide, Reduflacao, Trem, Vaga, Fluxo, Balanca, Termo} from './fx/Economia';
import {Duelo, Postit, Trilha} from './fx/Socios2';
import {Conversa, Mapa} from './fx/Falas';
import {Anuncio, Balde, Carteiras, Dobra, Fatura, Galinha, JurosZero, Lojas, Potes} from './fx/Voz';
import {Montanha, Cafe, Lobos, Urgencia, Reserva, Uber, Escolas, Appbanco} from './fx/Assunto1';
import {Duascontas, Predio, Preco, Cadeado, Gps, Busca, Talentos, Casa, Entrega} from './fx/Assunto2';
import {Prazo, Boladeneve, Combustivel, Inflacao, Quebracabeca, Sufoco, Coracao, Calculadora} from './fx/Assunto3';
import {Cacaniquel, Estrada, Zigzag, Escudo, Caraoucoroa, RoboIA} from './fx/Market1';
import {Aviao, Jornal, Cesta, Pizza, Contracheque, Processo} from './fx/Market2';
import {Cascata, Degrauabaixo, Tubarao, Ancora, Matamata, Turnos, Certificado, Tresaneis, Celebracao} from './fx/Cerbasi';
import {Agenda, Bolo, Broto, Carrinho, Corrente, Degraus, Labirinto, Sorteio} from './fx/Socios';
import {Premium} from './fx/Premium';
import {Pressao} from './fx/Pressao';
import {Rebobinar} from './fx/Rebobinar';
import {Relogio} from './fx/Relogio';
import {Terreno} from './fx/Terreno';
import {Sons} from './Sons';
import {Bruto, DUR, EFEITOS, EFEITOS_DESCE, EFEITOS_ESCALA, FPS, LAYOUT, lin, PULOS, suave, ta, tb, tfim, ZOOM_CORTES} from './tempo';

// quando cada efeito de cima esta na tela (para a sombra do alto no modo tela cheia)
const janela = (e: Bruto): [number, number] | null => {
	switch (e.tipo) {
		case 'gancho':
			return [0, ta(e.fim_idx)];
		case 'foto':
			return [ta(e.idx), ta(e.fim_idx) + 0.15];
		case 'cartoes':
			return [ta(e.itens[0].idx) - 0.4, ta(e.fim_idx) + 0.45];
		case 'mudatudo':
			return [ta(e.muda), ta(e.fim_idx) + 0.3];
		case 'distancia':
			return [ta(e.idx), DUR + 1];
		case 'versus':
			return [Math.min(ta(e.esq.idx), ta(e.dir.idx)), tfim(e.fim_idx) + 0.35];
		case 'impacto':
			return [ta(e.idx), ta(e.fim_idx) - SAIDA_ANTES + SAIDA_DUR];
		default:
			return [ta(e.idx), tfim(e.fim_idx) + 0.35];
	}
};

// sombra escura enquanto tem efeito (tela cheia e faixa): o efeito fica legivel por cima do video
const SOMBRA = {
	// escurece so a area dos efeitos (cabelo/testa); some antes dos olhos (y~790)
	tela_cheia: 'linear-gradient(180deg, rgba(5,3,10,0.82) 0%, rgba(5,3,10,0.72) 25%, rgba(5,3,10,0.4) 34%, rgba(5,3,10,0) 41%)',
	// faixa: os efeitos ficam embaixo (peito/microfone, embaixo da legenda): escurece o fim da faixa do podcast e
	// nao chega no queixo (y~1060-1093)
	faixa: 'linear-gradient(180deg, rgba(0,0,0,0) 1100px, rgba(0,0,0,0.42) 1230px, rgba(0,0,0,0.6) 1600px)',
};
const Sombra: React.FC<{t: number}> = ({t}) => {
	let forca = 0;
	for (const e of EFEITOS) {
		const j = janela(e);
		if (j) forca = Math.max(forca, suave(lin(t, j[0] - 0.15, j[0] + 0.15)) * (1 - suave(lin(t, j[1] - 0.1, j[1] + 0.25))));
	}
	if (forca <= 0.01) return null;
	return (
		<AbsoluteFill
			style={{
				opacity: forca,
				background: LAYOUT === 'faixa' ? SOMBRA.faixa : SOMBRA.tela_cheia,
			}}
		/>
	);
};

// (coordenadas da area dos efeitos, antes de diminuir) no layout faixa: em cima some entre 85 e 160 = y~1166-1216 na
// tela (o brilho nao passa por cima da legenda, y~1148-1203) e embaixo entre 724 e 739 = y~1588-1598: NADA dos
// efeitos (foto, brilho, chao, estrelas) passa do fim da faixa do podcast (FAIXA_FIM = 1600) para o preto
const MASCARA_EFEITOS =
	'linear-gradient(to right, rgba(0,0,0,0) 0px, #000 40px, #000 1040px, rgba(0,0,0,0) 1080px), ' +
	'linear-gradient(to bottom, rgba(0,0,0,0) 85px, #000 160px, #000 724px, rgba(0,0,0,0) 739px)';

// efeitos que ficam em cima do podcast. 16/10/2026: o "impacto" (GOVERNO. em 3D) NUNCA mais em tela
// cheia: fica no mesmo lugar dos outros.
const EM_CIMA: Record<string, React.FC<{e: Bruto}>> = {
	gancho: Gancho,
	impacto: Impacto,
	foto: FotoCard,
	cartoes: Cartoes,
	mudatudo: MudaTudo,
	chave: Chave,
	rebobinar: Rebobinar,
	pressao: Pressao,
	corrida: Corrida,
	relogio: Relogio,
	multidao: Multidao,
	olho: Olho,
	distancia: Distancia,
	// cortes de financas (16/10/2026)
	pix: Pix,
	senha: Senha,
	ligacao: Ligacao,
	premium: Premium,
	dreno: Dreno,
	terreno: Terreno,
	// genericos de financas (16/10/2026, episodio 3: fx/Financas.tsx)
	lista: Lista,
	conta: Conta,
	barras: Barras,
	numero: Numero,
	versus: Versus,
	carimbo: Carimbo,
	// carros (19/10/2026, episodio 3 de carros: fx/Carros.tsx)
	bomba: Bomba,
	turbo: Turbo,
	painel: Painel,
	motor: Motor,
	guincho: Guincho,
	largada: Largada,
	velocimetro: Velocimetro,
	eixos: Eixos,
	agua: Agua,
	placa: Placa,
	vsfotos: VsFotos,
	seta: Seta, // 20/10/2026: pisca do carro (corte 15 do ep. 1)
	// 22/10/2026: efeitos novos de carro aprovados por ele (Flow com Rubens Barrichello), fx/CarrosNovos.tsx
	pneu: Pneu,
	etiqueta: Etiqueta,
	ultrapassagem: Ultrapassagem,
	faixas: Faixas,
	suspensao: Suspensao,
	volta: Volta,
	baliza: Baliza,
	// 26/11/2026: pedidos dele nos ajustes do ep. 1 (fx/Oficina.tsx)
	scanner: Scanner,
	rotativo: Rotativo,
	// 26/11/2026: efeitos novos aprovados por ele (fx/Garagem.tsx)
	micrometro: Micrometro,
	dupla: Dupla,
	bateria: Bateria,
	// 01/12/2026: efeitos novos do episódio de finanças (fx/Dinheiro.tsx)
	rendimento: Rendimento,
	datacenter: Datacenter,
	// 01/12/2026: 9 efeitos novos do episódio 2 de finanças (fx/Economia.tsx)
	reduflacao: Reduflacao,
	parcelas: Parcelas,
	entregador: Entregador,
	vaga: Vaga,
	piramide: Piramide,
	mandato: Mandato,
	heranca: Heranca,
	trem: Trem,
	blusinha: Blusinha,
	fluxo: Fluxo,
	balanca: Balanca,
	termo: Termo,
	// 02/12/2026: efeitos novos do episódio 2 de finanças (Os Sócios), fx/Socios.tsx
	degraus: Degraus,
	bolo: Bolo,
	carrinho: Carrinho,
	agenda: Agenda,
	labirinto: Labirinto,
	sorteio: Sorteio,
	broto: Broto,
	corrente: Corrente,
	trilha: Trilha,
	duelo: Duelo,
	postit: Postit,
	conversa: Conversa,
	mapa: Mapa,
	// 03/12/2026: efeitos novos do episódio 1 de finanças (A Voz), fx/Voz.tsx
	fatura: Fatura,
	balde: Balde,
	potes: Potes,
	dobra: Dobra,
	anuncio: Anuncio,
	carteiras: Carteiras,
	juroszero: JurosZero,
	galinha: Galinha,
	lojas: Lojas,
	montanha: Montanha,
	cafe: Cafe,
	lobos: Lobos,
	urgencia: Urgencia,
	reserva: Reserva,
	uber: Uber,
	escolas: Escolas,
	appbanco: Appbanco,
	duascontas: Duascontas,
	predio: Predio,
	preco: Preco,
	cadeado: Cadeado,
	gps: Gps,
	busca: Busca,
	talentos: Talentos,
	casa: Casa,
	entrega: Entrega,
	prazo: Prazo,
	boladeneve: Boladeneve,
	combustivel: Combustivel,
	inflacao: Inflacao,
	quebracabeca: Quebracabeca,
	sufoco: Sufoco,
	coracao: Coracao,
	calculadora: Calculadora,
	cacaniquel: Cacaniquel,
	estrada: Estrada,
	zigzag: Zigzag,
	escudo: Escudo,
	caraoucoroa: Caraoucoroa,
	robo: RoboIA,
	aviao: Aviao,
	jornal: Jornal,
	cesta: Cesta,
	pizza: Pizza,
	contracheque: Contracheque,
	cascata: Cascata,
	degrauabaixo: Degrauabaixo,
	tubarao: Tubarao,
	ancora: Ancora,
	matamata: Matamata,
	turnos: Turnos,
	certificado: Certificado,
	tresaneis: Tresaneis,
	celebracao: Celebracao,
	processo: Processo,
};

// camera "pulando" (a mesma do editar.py, 15/10/2026): zoom, giro em graus, deslocamento
const POSES: [number, number, number][] = [
	[1.3, -5, -0.035],
	[1.6, 4, 0.03],
	[1.22, 6, 0.045],
	[1.75, -3, -0.02],
	[1.4, -7, 0],
	[1.55, 5, 0.025],
];
const PASSO = 0.42;

const achar = (tipo: string) => EFEITOS.find((e) => e.tipo === tipo);

export const Corte: React.FC = () => {
	const t = useCurrentFrame() / FPS;
	const imp = achar('impacto');

	// corte seco: a camera fica mais perto ate a batida do "impacto" (volta junto com o clarao); quando a palavra
	// sai voando, a camera da um "soco" e assenta
	let zoom = 1;
	const iniImpacto = imp ? ta(imp.idx) : Infinity;
	for (const c of ZOOM_CORTES) if (t >= c && t < iniImpacto) zoom = 1.12;
	if (imp) {
		const volta = ta(imp.fim_idx) - SAIDA_ANTES;
		if (t >= volta && t < volta + 0.6) zoom *= 1 + 0.16 * (1 - suave((t - volta) / 0.6));
	}

	let pose: Pose = {zoom: 1, giro: 0, dx: 0};
	PULOS.forEach((p, n) => {
		if (t >= p && t < p + 2 * PASSO) {
			const q = t - p;
			const k = Math.floor(q / PASSO);
			const [z, g, dx] = POSES[(k + 2 * n) % POSES.length];
			pose = {zoom: z * (1 + 0.08 * Math.max(0, 1 - (q - k * PASSO) / 0.12)), giro: g, dx};
		}
	});

	const olho = achar('olho');
	const tonto = olho ? suave(lin(t, ta(olho.bebado), ta(olho.bebado) + 0.3)) * (1 - suave(lin(t, ta(olho.fim_idx) - 0.3, ta(olho.fim_idx)))) : 0;
	const reb = achar('rebobinar');
	const vhs = reb ? lin(t, ta(reb.voltando) - 0.05, ta(reb.voltando) + 0.05) * (1 - lin(t, tb(reb.atras), tb(reb.atras) + 0.15)) : 0;

	return (
		<AbsoluteFill style={{backgroundColor: '#000'}}>
			{/* faixa: as faixas de cima e de baixo ficam PRETAS */}
			{LAYOUT !== 'faixa' && <Fundo />}
			<Podcast zoom={zoom} pose={pose} tonto={tonto} vhs={vhs} />
			{LAYOUT !== 'quadro' && <Sombra t={t} />}
			{/* efeitos: no layout "faixa" ficam menores, em cima da legenda e dentro da area segura do TikTok (tempo.ts) */}
			<AbsoluteFill
				style={{
					transform: `translateY(${EFEITOS_DESCE}px) scale(${EFEITOS_ESCALA})`,
					transformOrigin: '540px 450px',
					// menores, as camadas de "tela inteira" dos efeitos (clarao) mostravam uma borda reta: tudo some suave
					// perto das bordas da area (os efeitos mesmo ficam em x 40-1040, y 120-760 desta area)
					...(LAYOUT === 'faixa' ? {WebkitMaskImage: MASCARA_EFEITOS, maskImage: MASCARA_EFEITOS, WebkitMaskComposite: 'source-in', maskComposite: 'intersect'} : {}),
				}}
			>
				{EFEITOS.map((e, k) => {
					const C = EM_CIMA[e.tipo];
					return C ? <C key={k} e={e} /> : null;
				})}
			</AbsoluteFill>
			{/* 18/11/2026: fotos/vídeos baixados do jeito do CapCut (grandes, no meio da faixa, fora da área pequena dos
			    efeitos); a legenda vem logo depois e fica sempre por cima */}
			{EFEITOS.filter((e) => e.tipo === 'midia').map((e, k) => (
				<MidiaCapcut key={`m${k}`} e={e} />
			))}
			<Legenda />
			<Sons />
		</AbsoluteFill>
	);
};
