import type { Metadata } from "next";
import type { ReactNode } from "react";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Criar conta",
  description: `Crie a sua conta ${site.name} para gerar vídeos a partir de uma foto.`,
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
