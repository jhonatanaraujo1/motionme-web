import { readSession, writeSession } from "@/lib/storage";

/** "photo" = a dança entra na minha foto. "video" = eu entro no vídeo do trend. */
export type VideoMode = "photo" | "video";
/** "max" = 1080p; "normal" = 720p, mais barato. Só conta no modo "photo". */
export type PhotoQuality = "max" | "normal";
export interface TrendChoice {
  mode: VideoMode;
  quality: PhotoQuality;
}

export const DEFAULT_CHOICE: TrendChoice = { mode: "video", quality: "max" };
/** O "Desde 1,99 €" dos anúncios: a própria foto, na qualidade normal. */
const CHEAPEST: TrendChoice = { mode: "photo", quality: "normal" };

/** Anúncios já publicados, pelo `utm_content` do link (mudar o link obriga a nova revisão da Meta). Os novos usam `?modo=`. */
const BY_AD = new Map<string, TrendChoice>([
  ["cantor", CHEAPEST],
  ["pontape", DEFAULT_CHOICE],
]);

/**
 * A página abre com o modo e o preço que o anúncio prometeu: `?modo=foto` ou `?modo=video`. Só se lê o endereço para
 * desenhar a página; não é medição e nada se envia (a origem da visita tem regras próprias em origin.ts).
 */
export function choiceFromLink(search: string): TrendChoice | null {
  const params = new URLSearchParams(search);
  const asked = params.get("modo");
  if (asked === "foto") return CHEAPEST;
  if (asked === "video") return DEFAULT_CHOICE;
  return BY_AD.get((params.get("utm_content") ?? "").toLowerCase()) ?? null;
}

const MODE_KEY = "mm_mode_";
const QUALITY_KEY = "mm_quality_";

/** A escolha sobrevive ao login e à ida ao Stripe: voltar com outro modo ou outra qualidade mudaria o preço em silêncio. */
export function readChoice(slug: string): TrendChoice | null {
  const mode = readSession(MODE_KEY + slug);
  if (mode !== "photo" && mode !== "video") return null;
  return { mode, quality: readSession(QUALITY_KEY + slug) === "normal" ? "normal" : "max" };
}

export function writeChoice(slug: string, choice: TrendChoice): void {
  writeSession(MODE_KEY + slug, choice.mode);
  writeSession(QUALITY_KEY + slug, choice.quality);
}
