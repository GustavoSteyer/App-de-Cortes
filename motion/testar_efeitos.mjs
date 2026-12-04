// testar_efeitos.mjs (03/12/2026): quadros de teste de efeitos com UM bundle só (mais rápido que vários "remotion still").
// Uso (na pasta motion): TEMA_CORTE=financas node testar_efeitos.mjs <teste.json> <pasta_saida>
// teste.json = {"efeitos": {layout, tema, zoom_cortes, pulos, efeitos:[...]}, "quadros": [[nome, segundos], ...]}
// Usa o public/ daqui (dados.json, base.mp4, sons). Grava <pasta_saida>/<nome>.jpg.
import path from 'path';
import fs from 'fs';
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';

const [arq, saida] = process.argv.slice(2);
const teste = JSON.parse(fs.readFileSync(arq, 'utf8'));
fs.mkdirSync(saida, {recursive: true});
const raiz = process.cwd();
const serveUrl = await bundle({
	entryPoint: path.join(raiz, 'src/index.ts'),
	webpackOverride: (c) => ({
		...c,
		module: {
			...c.module,
			rules: [...(c.module?.rules ?? []), {test: /\.tsx?$/, enforce: 'pre', include: path.join(raiz, 'src'), use: [path.join(raiz, 'tema-loader.cjs')]}],
		},
	}),
	publicDir: path.join(raiz, 'public'),
});
const inputProps = {efeitos: teste.efeitos};
const composition = await selectComposition({serveUrl, id: 'Corte', inputProps});
for (const [nome, seg] of teste.quadros) {
	const frame = Math.min(composition.durationInFrames - 1, Math.round(seg * composition.fps));
	await renderStill({composition, serveUrl, output: path.join(saida, `${nome}.jpg`), frame, inputProps, imageFormat: 'jpeg', jpegQuality: 85});
	console.log('ok', nome, frame);
}
