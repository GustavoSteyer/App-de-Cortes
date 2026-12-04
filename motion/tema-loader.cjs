// TEMA DE CORES do corte (16/10/2026). Os efeitos foram feitos em LARANJA (perfil de carros, aprovado no teste 14).
// Para os cortes de FINANCAS o efeitos.json
// leva "tema": "financas" e este carregador troca, no codigo dos efeitos, toda cor da familia do laranja (tom de
// ~10 a ~42 graus) por verde, antes de montar o video. Vermelho (ruim, X, China), amarelo/dourado (estrelas, moedas),
// azul e branco ficam como estao. Sem "tema" (ou "carros") nada muda: o video sai igual ao aprovado.
// Ligado em remotion.config.ts. Nao precisa mexer nos arquivos dos efeitos.
const fs = require('fs');
const path = require('path');

// cores principais trocadas pela cor exata da marca (foto de perfil: "DO DIA" = #4ade80)
const EXATAS = {'#ff8a3d': '#4ade80', '#ff9d5c': '#6ee7a0', '#ffb27a': '#8ef0b4'};
const TOM_VERDE = 145; // graus
const SATURACAO = 0.72; // o laranja e quase 100% saturado; o verde da marca tem ~70%

const rgbParaHsl = (r, g, b) => {
	r /= 255;
	g /= 255;
	b /= 255;
	const mx = Math.max(r, g, b);
	const mn = Math.min(r, g, b);
	const l = (mx + mn) / 2;
	if (mx === mn) return [0, 0, l];
	const d = mx - mn;
	const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
	let h;
	if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
	else if (mx === g) h = (b - r) / d + 2;
	else h = (r - g) / d + 4;
	return [h * 60, s, l];
};

const hslParaRgb = (h, s, l) => {
	const c = (1 - Math.abs(2 * l - 1)) * s;
	const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
	const m = l - c / 2;
	let [r, g, b] = [0, 0, 0];
	if (h < 60) [r, g, b] = [c, x, 0];
	else if (h < 120) [r, g, b] = [x, c, 0];
	else if (h < 180) [r, g, b] = [0, c, x];
	else if (h < 240) [r, g, b] = [0, x, c];
	else if (h < 300) [r, g, b] = [x, 0, c];
	else [r, g, b] = [c, 0, x];
	return [r, g, b].map((v) => Math.round((v + m) * 255));
};

// devolve null se a cor nao e da familia do laranja
const verde = (r, g, b) => {
	const [h, s, l] = rgbParaHsl(r, g, b);
	if (h < 10 || h > 42 || s < 0.45 || l < 0.12) return null;
	return hslParaRgb(TOM_VERDE, s * SATURACAO, l);
};

const hex2 = (v) => v.toString(16).padStart(2, '0');

const trocar = (fonte) =>
	fonte
		// #rrggbb e #rgb
		.replace(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![0-9a-fA-F])/g, (tudo, h) => {
			const cheio = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
			const exata = EXATAS['#' + cheio.toLowerCase()];
			if (exata) return exata;
			const n = parseInt(cheio, 16);
			const v = verde((n >> 16) & 255, (n >> 8) & 255, n & 255);
			return v ? '#' + v.map(hex2).join('') : tudo;
		})
		// rgb(a)(R,G,B ...
		.replace(/(rgba?\(\s*)(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/g, (tudo, ini, r, g, b) => {
			const v = verde(+r, +g, +b);
			return v ? `${ini}${v.join(',')}` : tudo;
		})
		// 'R,G,B' (cores guardadas como texto e usadas dentro de rgba(${cor},...))
		.replace(/(['"`])(\d{1,3}),\s?(\d{1,3}),\s?(\d{1,3})\1/g, (tudo, q, r, g, b) => {
			const v = verde(+r, +g, +b);
			return v ? `${q}${v.join(',')}${q}` : tudo;
		});

module.exports = function (fonte) {
	// o tema pode mudar de um video para outro sem o arquivo mudar (o app passa TEMA_CORTE): nunca guardar o resultado
	this.cacheable(false);
	// 1) o app Cortes PRO diz o tema de cada corte (TEMA_CORTE=financas|carros); 2) senao, o efeitos.json daqui (Laboratorio)
	let tema = process.env.TEMA_CORTE || '';
	if (!tema) {
		try {
			tema = JSON.parse(fs.readFileSync(path.join(__dirname, 'src', 'efeitos.json'), 'utf8')).tema || 'carros';
		} catch (e) {
			tema = 'carros'; // sem efeitos.json legivel: fica o laranja
		}
	}
	return tema === 'financas' ? trocar(fonte) : fonte;
};

module.exports.trocar = trocar;
