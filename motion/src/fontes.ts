import {loadFont as carregarArchivo} from '@remotion/google-fonts/ArchivoBlack';
import {loadFont as carregarCaveat} from '@remotion/google-fonts/Caveat';
import {loadFont as carregarMono} from '@remotion/google-fonts/JetBrainsMono';
import {loadFont as carregarMontserrat} from '@remotion/google-fonts/Montserrat';

const latim: ('latin' | 'latin-ext')[] = ['latin', 'latin-ext'];

// Letra grossa e larga das palavras de impacto (parecida com o "NENHUM." da referencia)
export const ARCHIVO = carregarArchivo('normal', {weights: ['400'], subsets: latim}).fontFamily;
// A mesma letra da legenda que ele ja aprovou (Montserrat Black)
export const MONTSERRAT = carregarMontserrat('normal', {weights: ['900'], subsets: latim}).fontFamily;
// Letra "de codigo" para os detalhes (relogio, etiquetas)
export const MONO = carregarMono('normal', {weights: ['500', '800'], subsets: latim}).fontFamily;
// Letra de caneta (o que e escrito a mao na agenda)
export const CANETA = carregarCaveat('normal', {weights: ['700'], subsets: latim}).fontFamily;
