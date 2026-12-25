import type { Metadata } from "next";
import type { ReactNode } from "react";
import { site } from "@/lib/site";

/**
 * Página privada por link: nunca indexada e sem Referer (o token está no URL, não pode vazar para sites externos).
 */
export const metadata: Metadata = {
  title: "Vídeo partilhado",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
  openGraph: { title: `Um vídeo feito com ${site.name}`, description: "Veja o vídeo que foi gerado por IA a partir de uma foto." },
};

export default function SharedLayout({ children }: { children: ReactNode }) {
  return children;
}
