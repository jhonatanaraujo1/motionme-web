/**
 * Símbolo da marca: um S que é uma pessoa a dançar (cabeça + corpo num só traço). Desenhado em 48×48 e sem fundo.
 * Vive só aqui: o cabeçalho, o ícone do separador, o do telemóvel e o cartão de partilha usam o mesmo desenho.
 */
export const MARK = {
  viewBox: "0 0 48 48",
  body: "M40.5 9.5C38.5 18.7 17 15.8 16 24.6c-.9 7.6 18.4 4.9 17.7 13C33.1 44.6 20 45 8.5 40.7",
  stroke: 7.2,
  head: { cx: 22.4, cy: 7.6, r: 5.7 },
} as const;

/** Cores da marca fora do CSS (os ícones são imagens). */
export const AMBER = "#FFB020";
export const INK = "#0C0B10";

/** O símbolo como imagem, para os ícones gerados em servidor. */
export function markDataUri(color: string): string {
  const { viewBox, body, stroke, head } = MARK;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="${viewBox}">` +
    `<path d="${body}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round"/>` +
    `<circle cx="${head.cx}" cy="${head.cy}" r="${head.r}" fill="${color}"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
