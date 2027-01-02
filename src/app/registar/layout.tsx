import type { Metadata } from "next";
import type { ReactNode } from "react";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Entrar ou criar conta",
  description: `Entre no ${site.name} só com o seu email, sem palavra-passe, para gerar vídeos a partir de uma foto.`,
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
