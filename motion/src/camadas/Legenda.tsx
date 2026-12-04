import React from 'react';
import {useCurrentFrame} from 'remotion';
import {MONTSERRAT} from '../fontes';
import {FPS, GRUPOS, LEGENDA_Y, LEGENDA_YS, W} from '../tempo';

// A legenda que ele ja aprovou (igual ao editar.py): 2 a 3 palavras, Montserrat Black 58, branca com contorno
// preto de 7 px, centro em y=1320, sempre por cima de tudo. 16/10/2026: a palavra falada era
// amarela, virou laranja (16/10) e voltou a AMARELA.
const COR_FALADA = '#FFE600';
export const Legenda: React.FC = () => {
	const frame = useCurrentFrame();
	const t = frame / FPS;
	// 29/10/2026: na camera fechada a legenda desce para baixo do pescoco (preparar_motion)
	const y = LEGENDA_YS.find(([a, b]) => frame >= a && frame < b)?.[2] ?? LEGENDA_Y;
	const g = GRUPOS.find((x) => x[0].a <= t && t < x[0].fim);
	if (!g) return null;
	let ativa = 0;
	g.forEach((p, i) => {
		if (t >= p.a) ativa = i;
	});
	return (
		<svg width={W} height={200} style={{position: 'absolute', left: 0, top: y - 100}}>
			<text
				x={W / 2}
				y={100}
				textAnchor="middle"
				dominantBaseline="central"
				fontFamily={MONTSERRAT}
				fontWeight={900}
				fontSize={58}
				stroke="#000"
				strokeWidth={14}
				strokeLinejoin="round"
				paintOrder="stroke"
				style={{whiteSpace: 'pre'}}
			>
				{g.map((p, i) => (
					<tspan key={i} fill={i === ativa ? COR_FALADA : '#FFFFFF'}>
						{p.txt + (i < g.length - 1 ? ' ' : '')}
					</tspan>
				))}
			</text>
		</svg>
	);
};
