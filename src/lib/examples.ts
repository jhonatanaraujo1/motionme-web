import type { VideoMode } from "@/lib/trend-choice";

/** Um vídeo feito na app a partir de uma foto, para mostrar ao lado da trend. */
export interface TrendExample {
  /** O modo com que foi feito: o outro modo dá um resultado diferente. */
  mode: VideoMode;
  video: string;
  poster: string;
  trendPoster: string;
  /** Parte do vídeo que se vê no telemóvel, onde o palco é mais baixo do que 9:16 (object-position): a pessoa nunca fica sem cabeça. */
  focus: string;
}

/**
 * Só resultados reais da app, nunca montagens. Os ficheiros estão em public/exemplos e têm a duração da amostra da trend,
 * para os gestos andarem a par. Quem aparece: cantor e detido = pessoa fictícia; pontapé = autorização confirmada pelo fundador a 31/12/2026.
 * Para retirar um exemplo basta apagar a linha: a página volta a mostrar só a trend.
 */
const MADE_WITH = new Map<string, { mode: VideoMode; focus: string }>([
  ["cantor-e-o-rato", { mode: "photo", focus: "50% 0%" }],
  ["pontape-de-bicicleta", { mode: "video", focus: "50% 45%" }],
  ["detido-com-estilo", { mode: "video", focus: "50% 25%" }],
]);

/** Só há exemplo se foi feito no modo que a pessoa vai comprar: mostrar o outro era prometer um vídeo diferente. */
export function exampleFor(slug: string, mode: VideoMode): TrendExample | null {
  const made = MADE_WITH.get(slug);
  if (made?.mode !== mode) return null;
  const base = `/exemplos/${slug}`;
  return { ...made, video: `${base}.mp4`, poster: `${base}.jpg`, trendPoster: `${base}-trend.jpg` };
}

/** Um exemplo na página inicial: o resultado, a fotografia de onde saiu (só se for mesmo essa) e a página onde se faz igual. */
export interface Proof {
  slug: string;
  title: string;
  video: string;
  poster: string;
  photo: string | null;
  href: string;
}

const PROOFS: { slug: string; title: string; photo?: string }[] = [
  { slug: "detido-com-estilo", title: "Detido com estilo", photo: "foto-dela" },
  { slug: "pontape-de-bicicleta", title: "Pontapé de bicicleta", photo: "foto-dele" },
  // Sem fotografia: a que gerou este vídeo não está guardada, e mostrar outra era dizer uma coisa que não é verdade.
  { slug: "cantor-e-o-rato", title: "O cantor e o rato" },
];

/** O link abre a trend no modo com que o exemplo foi feito: quem toca compra o que acabou de ver. */
export function proofs(): Proof[] {
  return PROOFS.flatMap(({ slug, title, photo }) => {
    const made = MADE_WITH.get(slug);
    if (!made) return [];
    // capa-*: os melhores segundos do mesmo resultado, já no corte do bloco.
    const cover = `/exemplos/capa-${slug}`;
    return [{ slug, title, video: `${cover}.mp4`, poster: `${cover}.jpg`, photo: photo ? `/exemplos/${photo}.jpg` : null, href: `/t/${slug}?modo=${made.mode === "photo" ? "foto" : "video"}` }];
  });
}
