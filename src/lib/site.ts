/** Dados legais: vêm de variáveis NEXT_PUBLIC_* (preencher antes do lançamento). Nada inventado. */
const TBD = "[a preencher]";

export const site = {
  name: process.env.NEXT_PUBLIC_BRAND_NAME || "MotionMe",
  /** Versão do nome para nomes de ficheiro: minúsculas, só a-z0-9. */
  slug: (process.env.NEXT_PUBLIC_BRAND_NAME || "MotionMe").toLowerCase().replace(/[^a-z0-9]/g, "") || "app",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  legalName: process.env.NEXT_PUBLIC_LEGAL_NAME || TBD,
  legalNif: process.env.NEXT_PUBLIC_LEGAL_NIF || TBD,
  legalAddress: process.env.NEXT_PUBLIC_LEGAL_ADDRESS || TBD,
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || TBD,
  complaintsUrl: "https://www.livroreclamacoes.pt/",
} as const;
