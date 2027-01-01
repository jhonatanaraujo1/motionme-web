import type { VideoMode } from "@/lib/trend-choice";

/** Um vídeo feito na app a partir de uma foto, para mostrar ao lado da trend. */
export interface TrendExample {
  /** O modo com que foi feito: diz-se na página, porque o outro modo dá um resultado diferente. */
  mode: VideoMode;
  video: string;
  poster: string;
  trendPoster: string;
  /** Parte do vídeo que se vê no telemóvel, onde o palco é mais baixo do que 9:16 (object-position): a pessoa nunca fica sem cabeça. */
  focus: string;
}

/**
 * Só resultados reais da app, nunca montagens. Os ficheiros estão em public/exemplos e têm a duração da amostra da trend,
 * para os gestos andarem a par. Quem aparece: cantor = pessoa fictícia; pontapé = autorização confirmada pelo fundador a 31/12/2026.
 * Para retirar um exemplo basta apagar a linha: a página volta a mostrar só a trend.
 */
const MADE_WITH = new Map<string, { mode: VideoMode; focus: string }>([
  ["cantor-e-o-rato", { mode: "photo", focus: "50% 0%" }],
  ["pontape-de-bicicleta", { mode: "video", focus: "50% 45%" }],
]);

export function exampleFor(slug: string): TrendExample | null {
  const made = MADE_WITH.get(slug);
  if (!made) return null;
  const base = `/exemplos/${slug}`;
  return { ...made, video: `${base}.mp4`, poster: `${base}.jpg`, trendPoster: `${base}-trend.jpg` };
}
