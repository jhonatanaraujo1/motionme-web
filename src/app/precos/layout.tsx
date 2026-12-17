import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Preços",
  description: "Pacotes de moedas em euros, com IVA incluído. Pague com MB WAY, cartão ou Multibanco. Se o vídeo falhar, as moedas voltam.",
  alternates: { canonical: "/precos" },
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
