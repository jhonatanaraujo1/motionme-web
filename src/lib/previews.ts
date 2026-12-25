/** Endereço com que o catálogo foi publicado (V26/V27). Está gravado em cada trend na base de dados. */
const PUBLISHED_AT = "https://motionme-ai.vercel.app";

/**
 * As amostras das trends vivem na pasta `public/previews` deste site, mas a base guarda-as com o endereço completo do dia
 * em que foram publicadas. Devolve só o caminho, para abrirem no domínio atual, seja qual for: trocar de domínio não pode
 * deixar as trends sem vídeo. Qualquer outro endereço (CDN, outro site) devolve null e segue como está.
 */
export function ownPreviewPath(src: string): string | null {
  if (!src.startsWith(`${PUBLISHED_AT}/`)) return null;
  const path = src.slice(PUBLISHED_AT.length);
  return /^\/previews\/[a-z0-9-]+\.mp4$/.test(path) ? path : null;
}
