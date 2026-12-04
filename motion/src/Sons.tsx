import React from 'react';
import {Audio, Sequence, staticFile} from 'remotion';
import {sonsAgua, sonsBomba, sonsEixos, sonsGuincho, sonsLargada, sonsMotor, sonsPainel, sonsPlaca, sonsSeta, sonsTurbo, sonsVelocimetro, sonsVsFotos} from './fx/Carros';
import {sonsBaliza, sonsEtiqueta, sonsFaixas, sonsPneu, sonsSuspensao, sonsUltrapassagem, sonsVolta} from './fx/CarrosNovos';
import {sonsCartoes} from './fx/Cartoes';
import {sonsLigacao, sonsPix, sonsSenha} from './fx/Celular';
import {sonsChave} from './fx/Chave';
import {sonsCorrida} from './fx/Corrida';
import {sonsDistancia} from './fx/Distancia';
import {sonsDreno} from './fx/Dreno';
import {sonsBarras, sonsCarimbo, sonsConta, sonsLista, sonsNumero, sonsVersus} from './fx/Financas';
import {sonsFoto} from './fx/FotoCard';
import {sonsMidia} from './fx/MidiaCapcut';
import {sonsGancho} from './fx/Gancho';
import {sonsImpacto} from './fx/Impacto';
import {sonsMudaTudo} from './fx/MudaTudo';
import {sonsMultidao} from './fx/Multidao';
import {sonsOlho} from './fx/Olho';
import {sonsRotativo, sonsScanner} from './fx/Oficina';
import {sonsBateria, sonsDupla, sonsMicrometro} from './fx/Garagem';
import {sonsDatacenter, sonsRendimento} from './fx/Dinheiro';
import {sonsBlusinha, sonsEntregador, sonsHeranca, sonsMandato, sonsParcelas, sonsPiramide, sonsReduflacao, sonsTrem, sonsVaga, sonsFluxo, sonsBalanca, sonsTermo} from './fx/Economia';
import {sonsDuelo, sonsPostit, sonsTrilha} from './fx/Socios2';
import {sonsConversa, sonsMapa} from './fx/Falas';
import {sonsAnuncio, sonsBalde, sonsCarteiras, sonsDobra, sonsFatura, sonsGalinha, sonsJurosZero, sonsLojas, sonsPotes} from './fx/Voz';
import {sonsMontanha, sonsCafe, sonsLobos, sonsUrgencia, sonsReserva, sonsUber, sonsEscolas, sonsAppbanco} from './fx/Assunto1';
import {sonsDuascontas, sonsPredio, sonsPreco, sonsCadeado, sonsGps, sonsBusca, sonsTalentos, sonsCasa, sonsEntrega} from './fx/Assunto2';
import {sonsPrazo, sonsBoladeneve, sonsCombustivel, sonsInflacao, sonsQuebracabeca, sonsSufoco, sonsCoracao, sonsCalculadora} from './fx/Assunto3';
import {sonsCacaniquel, sonsEstrada, sonsZigzag, sonsEscudo, sonsCaraoucoroa, sonsRobo} from './fx/Market1';
import {sonsAviao, sonsJornal, sonsCesta, sonsPizza, sonsContracheque, sonsProcesso} from './fx/Market2';
import {sonsCascata, sonsDegrauabaixo, sonsTubarao, sonsAncora, sonsMatamata, sonsTurnos, sonsCertificado, sonsTresaneis, sonsCelebracao} from './fx/Cerbasi';
import {sonsAgenda, sonsBolo, sonsBroto, sonsCarrinho, sonsCorrente, sonsDegraus, sonsLabirinto, sonsSorteio} from './fx/Socios';
import {sonsPremium} from './fx/Premium';
import {sonsPressao} from './fx/Pressao';
import {sonsRebobinar} from './fx/Rebobinar';
import {sonsRelogio} from './fx/Relogio';
import {sonsTerreno} from './fx/Terreno';
import {Bruto, EFEITOS, FPS, Som} from './tempo';

// Efeito sonoro em cada efeito. Sem musica.
// 16/10/2026 (teste 3): ele achou os sons "muito altos" -> todos x0,6, para a voz do podcast aparecer mais.
// 16/10/2026 (teste 12): "deixe bem baixinho, esta muito alto" -> 0,15 (4x mais baixo). Medido: com 0,6 os sons
// mais fortes ficavam tao altos quanto a voz (-18 a -21 dB, voz -20,6 dB); com 0,15 ficam 10 a 14 dB abaixo dela.
const VOLUME_EFEITOS = 0.15;
// 18/11/2026: os sons "capcut_*" (woosh e clique tirados dos cortes que ele fazia no CapCut) entram no volume
// próprio deles (o "vol" sem o 0,15), ~10 dB abaixo da voz, como nos cortes do CapCut
const POR_TIPO: Record<string, (e: Bruto) => Som[]> = {
	gancho: sonsGancho,
	impacto: sonsImpacto,
	foto: sonsFoto,
	midia: sonsMidia,
	cartoes: sonsCartoes,
	mudatudo: sonsMudaTudo,
	chave: sonsChave,
	rebobinar: sonsRebobinar,
	pressao: sonsPressao,
	corrida: sonsCorrida,
	relogio: sonsRelogio,
	multidao: sonsMultidao,
	olho: sonsOlho,
	distancia: sonsDistancia,
	pix: sonsPix,
	senha: sonsSenha,
	ligacao: sonsLigacao,
	premium: sonsPremium,
	dreno: sonsDreno,
	terreno: sonsTerreno,
	lista: sonsLista,
	conta: sonsConta,
	barras: sonsBarras,
	numero: sonsNumero,
	versus: sonsVersus,
	carimbo: sonsCarimbo,
	bomba: sonsBomba,
	turbo: sonsTurbo,
	painel: sonsPainel,
	seta: sonsSeta,
	motor: sonsMotor,
	guincho: sonsGuincho,
	largada: sonsLargada,
	velocimetro: sonsVelocimetro,
	eixos: sonsEixos,
	agua: sonsAgua,
	placa: sonsPlaca,
	vsfotos: sonsVsFotos,
	pneu: sonsPneu,
	etiqueta: sonsEtiqueta,
	ultrapassagem: sonsUltrapassagem,
	faixas: sonsFaixas,
	suspensao: sonsSuspensao,
	volta: sonsVolta,
	baliza: sonsBaliza,
	scanner: sonsScanner,
	rotativo: sonsRotativo,
	micrometro: sonsMicrometro,
	dupla: sonsDupla,
	bateria: sonsBateria,
	rendimento: sonsRendimento,
	datacenter: sonsDatacenter,
	reduflacao: sonsReduflacao,
	parcelas: sonsParcelas,
	entregador: sonsEntregador,
	vaga: sonsVaga,
	piramide: sonsPiramide,
	mandato: sonsMandato,
	heranca: sonsHeranca,
	trem: sonsTrem,
	blusinha: sonsBlusinha,
	fluxo: sonsFluxo,
	balanca: sonsBalanca,
	termo: sonsTermo,
	degraus: sonsDegraus,
	bolo: sonsBolo,
	carrinho: sonsCarrinho,
	agenda: sonsAgenda,
	labirinto: sonsLabirinto,
	sorteio: sonsSorteio,
	broto: sonsBroto,
	corrente: sonsCorrente,
	trilha: sonsTrilha,
	duelo: sonsDuelo,
	postit: sonsPostit,
	conversa: sonsConversa,
	mapa: sonsMapa,
	fatura: sonsFatura,
	balde: sonsBalde,
	potes: sonsPotes,
	dobra: sonsDobra,
	anuncio: sonsAnuncio,
	carteiras: sonsCarteiras,
	juroszero: sonsJurosZero,
	galinha: sonsGalinha,
	lojas: sonsLojas,
	montanha: sonsMontanha,
	cafe: sonsCafe,
	lobos: sonsLobos,
	urgencia: sonsUrgencia,
	reserva: sonsReserva,
	uber: sonsUber,
	escolas: sonsEscolas,
	appbanco: sonsAppbanco,
	duascontas: sonsDuascontas,
	predio: sonsPredio,
	preco: sonsPreco,
	cadeado: sonsCadeado,
	gps: sonsGps,
	busca: sonsBusca,
	talentos: sonsTalentos,
	casa: sonsCasa,
	entrega: sonsEntrega,
	prazo: sonsPrazo,
	boladeneve: sonsBoladeneve,
	combustivel: sonsCombustivel,
	inflacao: sonsInflacao,
	quebracabeca: sonsQuebracabeca,
	sufoco: sonsSufoco,
	coracao: sonsCoracao,
	calculadora: sonsCalculadora,
	cacaniquel: sonsCacaniquel,
	estrada: sonsEstrada,
	zigzag: sonsZigzag,
	escudo: sonsEscudo,
	caraoucoroa: sonsCaraoucoroa,
	robo: sonsRobo,
	aviao: sonsAviao,
	jornal: sonsJornal,
	cesta: sonsCesta,
	pizza: sonsPizza,
	contracheque: sonsContracheque,
	cascata: sonsCascata,
	degrauabaixo: sonsDegrauabaixo,
	tubarao: sonsTubarao,
	ancora: sonsAncora,
	matamata: sonsMatamata,
	turnos: sonsTurnos,
	certificado: sonsCertificado,
	tresaneis: sonsTresaneis,
	celebracao: sonsCelebracao,
	processo: sonsProcesso,
};

export const listaDeSons = (): Som[] => EFEITOS.flatMap((e) => (POR_TIPO[e.tipo] ? POR_TIPO[e.tipo](e) : []));

export const Sons: React.FC = () => (
	<>
		{listaDeSons().map((s, k) => (
			<Sequence key={k} from={Math.max(0, Math.round(s.t * FPS))} durationInFrames={Math.ceil(2.2 * FPS)} layout="none">
				<Audio src={staticFile(`sons/${s.nome}.wav`)} volume={s.nome.startsWith('capcut_') ? s.vol : s.vol * VOLUME_EFEITOS} />
			</Sequence>
		))}
	</>
);
