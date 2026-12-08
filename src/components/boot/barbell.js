// Barra olímpica de perfil, partilhada pela abertura e pelo ecrã de entrada (viewBox 390 x 120).
// Como numa barra real: veio fino ao centro, manga grossa por fora do travão,
// anilhas da maior (junto ao travão) para a menor e a mola no fim. Lado esquerdo; o direito é o espelho.
export const BARBELL_VIEWBOX = '0 0 390 120';
export const BARBELL_W = 390;

export const BAR_FILL = '#3f3f46';
/** [x, y, largura, altura] */
export const SHAFT = [0, 58, 390, 4];
export const SLEEVE = [0, 55, 118, 10];
export const STOP = [112, 44, 6, 32, '#52525b'];

/** [x, y, largura, altura, cor], de dentro para fora: é a ordem em que se carregam */
export const PLATES = [
  [96, 14, 16, 92, '#ffffff'],
  [80, 22, 14, 76, '#ffffff'],
  [68, 34, 10, 52, '#d4d4d8'],
  [58, 46, 8, 28, '#71717a']
];

export const mirrorX = (x, w) => BARBELL_W - x - w;
