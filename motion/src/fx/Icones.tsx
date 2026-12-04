import React from 'react';

// Icones em linha (desenhados em codigo, sem marca de ninguem)
export const Icone: React.FC<{nome: string; tam: number; cor?: string; traco?: number; brilho?: string}> = ({
	nome,
	tam,
	cor = '#ffffff',
	traco = 5,
	brilho = 'rgba(255,120,40,0.9)',
}) => {
	const comum = {fill: 'none', stroke: cor, strokeWidth: traco, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};
	let corpo: React.ReactNode = null;
	if (nome === 'chip') {
		const pinos = [36, 50, 64];
		corpo = (
			<g {...comum}>
				<rect x={28} y={28} width={44} height={44} rx={7} />
				<rect x={40} y={40} width={20} height={20} rx={3} />
				{pinos.map((p) => (
					<g key={p}>
						<line x1={p} y1={28} x2={p} y2={16} />
						<line x1={p} y1={72} x2={p} y2={84} />
						<line x1={28} y1={p} x2={16} y2={p} />
						<line x1={72} y1={p} x2={84} y2={p} />
					</g>
				))}
			</g>
		);
	} else if (nome === 'celular') {
		corpo = (
			<g {...comum}>
				<rect x={30} y={10} width={40} height={80} rx={9} />
				<line x1={44} y1={19} x2={56} y2={19} />
				<circle cx={50} cy={80} r={2.5} fill={cor} />
			</g>
		);
	} else if (nome === 'bateria') {
		corpo = (
			<g {...comum}>
				<rect x={14} y={30} width={64} height={40} rx={7} />
				<rect x={80} y={41} width={6} height={18} rx={2} fill={cor} />
				<path d="M50 35 L39 52 L48 52 L44 65 L58 47 L49 47 Z" fill={cor} stroke="none" />
			</g>
		);
	} else if (nome === 'carro') {
		corpo = (
			<g {...comum}>
				<path d="M8 62 L12 50 Q14 46 20 45 L32 44 L42 33 Q45 30 50 30 L66 30 Q71 30 74 34 L83 44 L89 46 Q93 47 93 52 L93 62 Z" />
				<path d="M40 44 L47 36 L64 36 L71 44 Z" />
				<circle cx={28} cy={63} r={9} fill="#120c18" />
				<circle cx={74} cy={63} r={9} fill="#120c18" />
			</g>
		);
	} else if (nome === 'raio') {
		corpo = <path d="M56 6 L22 56 L46 56 L40 94 L78 40 L54 40 Z" fill={cor} stroke="none" />;
	} else if (nome === 'pessoa') {
		corpo = (
			<g fill={cor} stroke="none">
				<circle cx={50} cy={30} r={17} />
				<path d="M18 96 C18 70 32 56 50 56 C68 56 82 70 82 96 Z" />
			</g>
		);
	} else if (nome === 'braco') {
		// braço dobrado mostrando o bíceps (20/10/2026, corte 8: "um braço para o braço")
		corpo = (
			<g fill="none" stroke={cor} strokeWidth={15} strokeLinecap="round" strokeLinejoin="round">
				<path d="M12 84 L46 84 Q56 84 58 74 L62 38" />
				<circle cx={64} cy={22} r={13} fill={cor} stroke="none" />
				<path d="M30 70 Q42 50 56 66" strokeWidth={11} />
			</g>
		);
	} else if (nome === 'mao') {
		corpo = (
			<g fill={cor} stroke={cor} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round">
				<path d="M28 54 H72 V72 Q72 92 50 92 Q30 92 28 72 Z" />
				<line x1={33} y1={50} x2={31} y2={20} />
				<line x1={46} y1={50} x2={46} y2={10} />
				<line x1={59} y1={50} x2={60} y2={14} />
				<line x1={71} y1={54} x2={77} y2={28} />
				<line x1={28} y1={70} x2={14} y2={50} />
			</g>
		);
	} else if (nome === 'perna') {
		corpo = (
			<g fill="none" stroke={cor} strokeWidth={17} strokeLinecap="round" strokeLinejoin="round">
				<path d="M40 8 L42 50 L48 80" />
				<path d="M48 82 L74 88" />
			</g>
		);
	} else if (nome === 'balao') {
		corpo = (
			<g {...comum}>
				<path d="M14 18 H66 Q74 18 74 26 V52 Q74 60 66 60 H34 L20 72 L22 60 H14 Q6 60 6 52 V26 Q6 18 14 18 Z" />
				<path d="M80 34 H88 Q94 34 94 40 V66 Q94 72 88 72 H82 L84 84 L70 72 H52 Q46 72 46 66" />
				<circle cx={26} cy={39} r={3.5} fill={cor} stroke="none" />
				<circle cx={40} cy={39} r={3.5} fill={cor} stroke="none" />
				<circle cx={54} cy={39} r={3.5} fill={cor} stroke="none" />
			</g>
		);
	} else if (nome === 'estrela') {
		corpo = <path d="M50 10 L61 37 L90 39 L67 57 L75 86 L50 70 L25 86 L33 57 L10 39 L39 37 Z" {...comum} />;
	} else if (nome === 'aviao') {
		corpo = (
			<g {...comum}>
				<path d="M50 8 C55 8 57 14 57 22 L57 40 L90 58 L90 66 L57 56 L57 76 L68 84 L68 91 L50 86 L32 91 L32 84 L43 76 L43 56 L10 66 L10 58 L43 40 L43 22 C43 14 45 8 50 8 Z" />
			</g>
		);
	} else if (nome === 'presente') {
		corpo = (
			<g {...comum}>
				<rect x={14} y={40} width={72} height={20} rx={4} />
				<rect x={20} y={60} width={60} height={30} rx={4} />
				<line x1={50} y1={40} x2={50} y2={90} />
				<path d="M50 40 C40 22 22 24 28 36 C31 41 42 40 50 40 C58 40 69 41 72 36 C78 24 60 22 50 40 Z" />
			</g>
		);
	} else if (nome === 'gerente') {
		corpo = (
			<g {...comum}>
				<circle cx={50} cy={30} r={15} />
				<path d="M20 92 C20 66 33 54 50 54 C67 54 80 66 80 92" />
				<path d="M44 56 L50 74 L56 56" />
				<path d="M50 74 L46 84 L50 90 L54 84 Z" fill={cor} />
			</g>
		);
	} else if (nome === 'cadeado') {
		corpo = (
			<g {...comum}>
				<rect x={22} y={44} width={56} height={46} rx={8} />
				<path d="M33 44 L33 32 C33 18 67 18 67 32 L67 44" />
				<circle cx={50} cy={64} r={5} fill={cor} />
				<line x1={50} y1={68} x2={50} y2={78} />
			</g>
		);
	} else if (nome === 'digital') {
		corpo = (
			<g {...comum} strokeWidth={traco * 0.8}>
				<path d="M28 34 C36 18 64 18 72 34" />
				<path d="M24 50 C24 30 76 30 76 50 C76 62 72 74 66 84" />
				<path d="M34 86 C38 76 36 62 38 54 C40 44 60 44 62 54 C64 64 60 76 56 88" />
				<path d="M46 90 C50 80 50 66 50 58" />
				<path d="M22 68 C24 74 26 78 28 82" />
			</g>
		);
	} else if (nome === 'banco') {
		corpo = (
			<g {...comum}>
				<path d="M12 36 L50 14 L88 36 Z" />
				<line x1={14} y1={86} x2={86} y2={86} />
				<line x1={20} y1={78} x2={80} y2={78} />
				{[26, 42, 58, 74].map((x) => (
					<line key={x} x1={x} y1={44} x2={x} y2={72} />
				))}
			</g>
		);
	} else if (nome === 'email') {
		corpo = (
			<g {...comum}>
				<rect x={12} y={24} width={76} height={54} rx={7} />
				<path d="M14 28 L50 56 L86 28" />
			</g>
		);
	} else if (nome === 'telefone') {
		corpo = (
			<path
				d="M30 14 L42 14 L48 32 L38 40 C44 54 50 60 62 66 L70 56 L88 62 L88 74 C88 82 82 88 74 88 C42 86 16 60 14 28 C14 20 20 14 30 14 Z"
				{...comum}
			/>
		);
	} else if (nome === 'seta') {
		corpo = (
			<g {...comum}>
				<line x1={28} y1={72} x2={72} y2={28} />
				<path d="M40 28 L72 28 L72 60" />
			</g>
		);
	} else if (nome === 'alerta') {
		corpo = (
			<g {...comum}>
				<path d="M50 12 L92 86 L8 86 Z" />
				<line x1={50} y1={38} x2={50} y2={62} />
				<circle cx={50} cy={74} r={3.5} fill={cor} />
			</g>
		);
	} else if (nome === 'ladrao') {
		// ladrao (silhueta preenchida, com mascara nos olhos)
		corpo = (
			<g stroke="none">
				<circle cx={50} cy={28} r={17} fill={cor} />
				<rect x={31} y={22} width={38} height={10} rx={5} fill="#120c18" />
				<circle cx={42} cy={27} r={2.6} fill={cor} />
				<circle cx={58} cy={27} r={2.6} fill={cor} />
				<path d="M33 16 C36 6 64 6 67 16 Z" fill={cor} />
				<path d="M20 96 C20 70 34 50 50 50 C66 50 80 70 80 96 Z" fill={cor} />
				{/* saco de dinheiro nas costas */}
				<circle cx={80} cy={66} r={15} fill="#c9b27a" />
				<path d="M73 52 L87 52 L83 58 L77 58 Z" fill="#c9b27a" />
				<text x={80} y={72} textAnchor="middle" fontSize={17} fontWeight={900} fill="#20170f" fontFamily="Arial">$</text>
			</g>
		);
		// icones de financas (16/10/2026, episodio 3)
	} else if (nome === 'casa') {
		corpo = (
			<g {...comum}>
				<path d="M12 48 L50 16 L88 48" />
				<path d="M22 40 L22 86 L78 86 L78 40" />
				<rect x={42} y={58} width={16} height={28} rx={2} />
			</g>
		);
	} else if (nome === 'moeda') {
		corpo = (
			<g {...comum}>
				<circle cx={50} cy={50} r={36} />
				<path d="M60 36 C56 31 44 30 41 37 C38 45 62 46 60 58 C58 67 44 68 39 61" />
				<line x1={50} y1={24} x2={50} y2={76} />
			</g>
		);
	} else if (nome === 'chuveiro') {
		corpo = (
			<g {...comum}>
				<path d="M20 86 L20 22 C20 14 26 10 34 10 L52 10 C60 10 64 16 64 24 L64 30" />
				<path d="M46 40 L82 40 L76 30 L52 30 Z" />
				{[50, 60, 70, 80].map((x, k) => (
					<line key={x} x1={x - 2} y1={50 + (k % 2) * 6} x2={x - 6} y2={62 + (k % 2) * 6} />
				))}
				{[54, 66, 78].map((x, k) => (
					<line key={x} x1={x - 6} y1={74 + (k % 2) * 4} x2={x - 9} y2={82 + (k % 2) * 4} />
				))}
			</g>
		);
	} else if (nome === 'caixasom') {
		corpo = (
			<g {...comum}>
				<rect x={24} y={8} width={52} height={84} rx={8} />
				<circle cx={50} cy={62} r={16} />
				<circle cx={50} cy={62} r={5} fill={cor} />
				<circle cx={50} cy={28} r={8} />
			</g>
		);
	} else if (nome === 'microfone') {
		corpo = (
			<g {...comum}>
				<rect x={36} y={8} width={28} height={48} rx={14} />
				<path d="M24 46 C24 64 36 72 50 72 C64 72 76 64 76 46" />
				<line x1={50} y1={72} x2={50} y2={90} />
				<line x1={34} y1={90} x2={66} y2={90} />
			</g>
		);
	} else if (nome === 'calendario') {
		corpo = (
			<g {...comum}>
				<rect x={12} y={18} width={76} height={70} rx={8} />
				<line x1={12} y1={38} x2={88} y2={38} />
				<line x1={30} y1={10} x2={30} y2={24} />
				<line x1={70} y1={10} x2={70} y2={24} />
				{[28, 50, 72].map((x) => [52, 70].map((y) => <rect key={`${x}${y}`} x={x - 5} y={y - 5} width={10} height={10} rx={2} fill={cor} stroke="none" />))}
			</g>
		);
	} else if (nome === 'maleta') {
		corpo = (
			<g {...comum}>
				<rect x={10} y={30} width={80} height={56} rx={8} />
				<path d="M36 30 L36 20 C36 16 40 14 44 14 L56 14 C60 14 64 16 64 20 L64 30" />
				<line x1={10} y1={54} x2={90} y2={54} />
				<rect x={44} y={48} width={12} height={12} rx={2} fill={cor} />
			</g>
		);
	} else if (nome === 'loja') {
		corpo = (
			<g {...comum}>
				<path d="M12 34 L20 14 L80 14 L88 34 Z" />
				<path d="M12 34 C12 44 30 44 30 34 C30 44 50 44 50 34 C50 44 70 44 70 34 C70 44 88 44 88 34" />
				<path d="M18 44 L18 88 L82 88 L82 44" />
				<rect x={40} y={60} width={20} height={28} />
			</g>
		);
	} else if (nome === 'grafico') {
		corpo = (
			<g {...comum}>
				<line x1={12} y1={88} x2={90} y2={88} />
				<rect x={18} y={60} width={14} height={28} />
				<rect x={42} y={44} width={14} height={44} />
				<rect x={66} y={24} width={14} height={64} />
				<path d="M14 48 L40 30 L56 38 L86 12" />
				<path d="M72 12 L86 12 L86 26" />
			</g>
		);
	} else if (nome === 'boleto') {
		corpo = (
			<g {...comum}>
				<path d="M20 8 L80 8 L80 92 L70 84 L60 92 L50 84 L40 92 L30 84 L20 92 Z" />
				{[24, 32, 38, 46, 50, 58, 64, 70].map((x, k) => (
					<line key={x} x1={x + 4} y1={54} x2={x + 4} y2={72} strokeWidth={k % 3 === 0 ? traco * 1.2 : traco * 0.6} />
				))}
				<line x1={30} y1={24} x2={70} y2={24} />
				<line x1={30} y1={38} x2={58} y2={38} />
			</g>
		);
	} else if (nome === 'idoso') {
		corpo = (
			<g {...comum}>
				<circle cx={44} cy={20} r={11} />
				<path d="M44 32 C34 40 32 52 34 66 L28 92" />
				<path d="M36 64 L48 92" />
				<path d="M38 44 L58 52 L64 62" />
				<path d="M66 58 L74 92" />
				<path d="M66 58 C70 54 76 54 78 58" />
			</g>
		);
	} else if (nome === 'arvore') {
		corpo = (
			<g {...comum}>
				<path d="M50 90 L50 56" />
				<path d="M50 62 L36 50" />
				<path d="M50 70 L64 58" />
				<path d="M50 10 C70 10 84 24 82 42 C88 50 82 64 70 62 C64 70 36 70 30 62 C18 64 12 50 18 42 C16 24 30 10 50 10 Z" />
			</g>
		);
	} else if (nome === 'carteira') {
		corpo = (
			<g {...comum}>
				<path d="M14 30 L72 14 L76 30" />
				<rect x={10} y={30} width={80} height={56} rx={8} />
				<path d="M90 48 L66 48 C60 48 58 52 58 56 C58 60 60 64 66 64 L90 64" />
				<circle cx={68} cy={56} r={2.5} fill={cor} />
			</g>
		);
	} else if (nome === 'porquinho') {
		corpo = (
			<g {...comum}>
				<path d="M20 56 C20 36 36 26 54 26 C68 26 80 34 84 46 L92 48 L92 62 L84 64 C80 72 76 76 72 78 L72 88 L62 88 L60 82 L44 82 L42 88 L32 88 L32 78 C24 72 20 64 20 56 Z" />
				<line x1={44} y1={36} x2={60} y2={36} />
				<circle cx={72} cy={46} r={2.5} fill={cor} />
				<path d="M20 52 C12 52 10 44 14 40" />
			</g>
		);
	} else if (nome === 'cartao') {
		corpo = (
			<g {...comum}>
				<rect x={8} y={22} width={84} height={56} rx={8} />
				<line x1={8} y1={38} x2={92} y2={38} strokeWidth={traco * 1.6} />
				<line x1={20} y1={62} x2={44} y2={62} />
			</g>
		);
	} else if (nome === 'dado') {
		corpo = (
			<g {...comum}>
				<rect x={14} y={14} width={72} height={72} rx={14} />
				{[
					[32, 32],
					[68, 32],
					[50, 50],
					[32, 68],
					[68, 68],
				].map(([x, y]) => (
					<circle key={`${x}${y}`} cx={x} cy={y} r={5} fill={cor} stroke="none" />
				))}
			</g>
		);
	} else if (nome === 'cerebro') {
		// cérebro visto de lado, com as dobras (22/10/2026, corte 10: "coloque um motion de um cérebro e não de um chip")
		corpo = (
			<g {...comum}>
				<path d="M50 18 C40 10 24 14 22 28 C10 30 6 46 14 54 C8 64 16 78 28 76 C32 86 46 88 50 80 C54 88 68 86 72 76 C84 78 92 64 86 54 C94 46 90 30 78 28 C76 14 60 10 50 18 Z" />
				<path d="M50 18 L50 80" />
				<path d="M50 38 C40 36 34 42 36 50" />
				<path d="M50 56 C42 54 32 58 30 66" />
				<path d="M50 34 C60 32 68 38 66 46" />
				<path d="M50 62 C58 60 68 64 70 70" />
			</g>
		);
	} else if (nome === 'tacape') {
		// tacape / porrete de homem das cavernas: cabeça grossa com nós e cabo fino (22/10/2026, corte 10)
		corpo = (
			<g {...comum}>
				<path d="M44 94 L48 58 L56 58 L60 94 Z" />
				<path d="M50 58 C34 54 26 38 32 22 C36 10 48 6 58 8 C74 10 80 26 76 40 C73 52 62 58 54 58" />
				<circle cx={42} cy={28} r={3.5} />
				<circle cx={62} cy={22} r={3.5} />
				<circle cx={56} cy={42} r={3.5} />
				<path d="M30 30 L22 26" />
				<path d="M78 30 L86 26" />
				<path d="M52 8 L50 0" />
			</g>
		);
	} else if (nome === 'livro') {
		corpo = (
			<g {...comum}>
				<path d="M50 24 C40 16 24 14 10 16 L10 80 C24 78 40 80 50 88 C60 80 76 78 90 80 L90 16 C76 14 60 16 50 24 Z" />
				<line x1={50} y1={24} x2={50} y2={88} />
			</g>
		);
	} else if (nome === 'bicicleta') {
		corpo = (
			<g {...comum}>
				<circle cx={24} cy={66} r={16} />
				<circle cx={76} cy={66} r={16} />
				<path d="M24 66 L40 40 L62 40 L76 66" />
				<path d="M40 40 L50 66 L62 40" />
				<path d="M36 30 L46 30" />
				<path d="M60 40 L56 28 L66 28" />
			</g>
		);
	} else if (nome === 'violao') {
		corpo = (
			<g {...comum}>
				<path d="M40 52 C24 50 14 62 18 76 C22 90 40 94 50 86 C58 92 74 88 76 76 C78 66 70 58 62 58 C64 50 58 44 50 46 Z" />
				<circle cx={46} cy={70} r={6} />
				<path d="M54 50 L80 14" />
				<path d="M76 10 L86 16 L82 22 L72 18 Z" fill={cor} />
			</g>
		);
	} else if (nome === 'camera') {
		corpo = (
			<g {...comum}>
				<path d="M10 34 C10 30 12 28 16 28 L30 28 L36 18 L64 18 L70 28 L84 28 C88 28 90 30 90 34 L90 78 C90 82 88 84 84 84 L16 84 C12 84 10 82 10 78 Z" />
				<circle cx={50} cy={56} r={17} />
				<circle cx={50} cy={56} r={6} fill={cor} />
			</g>
		);
	} else if (nome === 'uber' || nome === 'volante') {
		corpo = (
			<g {...comum}>
				<circle cx={50} cy={50} r={38} />
				<circle cx={50} cy={50} r={9} />
				<path d="M14 44 C30 40 40 44 44 48" />
				<path d="M86 44 C70 40 60 44 56 48" />
				<path d="M50 59 L50 88" />
			</g>
		);
	} else if (nome === 'check') {
		corpo = <path d="M22 52 L42 72 L80 30" {...comum} />;
	} else if (nome === 'xis') {
		corpo = (
			<g {...comum}>
				<line x1={28} y1={28} x2={72} y2={72} />
				<line x1={72} y1={28} x2={28} y2={72} />
			</g>
		);
	}
	return (
		<svg width={tam} height={tam} viewBox="0 0 100 100" style={{overflow: 'visible', filter: `drop-shadow(0 0 ${tam * 0.06}px ${brilho})`}}>
			{corpo}
		</svg>
	);
};

// Carro eletrico grande (de lado), desenhado em linha. desenho: 0 a 1 (o traco "se desenha"); carga: 0 a 1 (acende).
export const CarroEletrico: React.FC<{larg: number; desenho?: number; carga?: number; cor?: string; raio?: boolean}> = ({
	larg,
	desenho = 1,
	carga = 0,
	cor = '#ffffff',
	raio = true,
}) => {
	const alt = (larg * 170) / 400;
	const tr = {
		fill: 'none',
		stroke: cor,
		strokeWidth: 6,
		strokeLinecap: 'round' as const,
		strokeLinejoin: 'round' as const,
		pathLength: 1,
		strokeDasharray: 1,
		strokeDashoffset: 1 - desenho,
	};
	return (
		<svg width={larg} height={alt} viewBox="0 0 400 170" style={{overflow: 'visible', filter: `drop-shadow(0 0 ${8 + 14 * carga}px rgba(255,130,50,${0.6 + 0.4 * carga}))`}}>
			<path
				d="M30 128 L30 108 C30 98 38 92 52 90 L96 86 C118 64 150 48 196 44 L256 44 C286 44 312 58 336 80 L368 86 C384 89 392 99 392 112 L392 128 L350 128 A34 34 0 0 0 282 128 L132 128 A34 34 0 0 0 64 128 Z"
				{...tr}
				fill={`rgba(255,120,40,${0.18 * carga})`}
			/>
			<path d="M114 86 C134 66 158 55 198 52 L252 52 C276 52 296 62 314 82 Z" {...tr} />
			<path d="M226 53 L226 84" {...tr} />
			<path d="M372 97 L388 101" {...tr} strokeWidth={8} stroke={carga > 0.5 ? '#ffd25a' : cor} />
			<circle cx={98} cy={128} r={27} {...tr} />
			<circle cx={98} cy={128} r={12} {...tr} />
			<circle cx={316} cy={128} r={27} {...tr} />
			<circle cx={316} cy={128} r={12} {...tr} />
			{raio && desenho > 0.95 && (
				<path d="M206 92 L186 118 L200 118 L194 138 L216 110 L202 110 Z" fill={carga > 0 ? '#ffd25a' : cor} opacity={0.4 + 0.6 * carga} />
			)}
		</svg>
	);
};
