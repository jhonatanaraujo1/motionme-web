import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Gerar vídeo",
  description: "Envie uma foto e receba este trend em vídeo, gerado por IA. Se falhar, não paga.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
