import path from 'path';
import {Config} from '@remotion/cli/config';

// tema de cores (16/10/2026): "tema": "financas" no efeitos.json troca o laranja dos efeitos pelo verde do
// "Financas do Dia" (tema-loader.cjs). Sem tema, o video sai igual ao aprovado (laranja, carros).
Config.overrideWebpackConfig((c) => ({
	...c,
	module: {
		...c.module,
		rules: [
			...(c.module?.rules ?? []),
			{test: /\.tsx?$/, enforce: 'pre', include: path.join(process.cwd(), 'src'), use: [path.join(process.cwd(), 'tema-loader.cjs')]},
		],
	},
}));

Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(92);
Config.setOverwriteOutput(true);
Config.setCodec('h264');
Config.setCrf(16);
Config.setPixelFormat('yuv420p');
// 20/10/2026: 8 quadros ao mesmo tempo (o padrão usava 5 dos 10 núcleos)
Config.setConcurrency(8);
