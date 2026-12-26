import { isValidNif } from "./validation/nif";

/** Dados legais: vêm de variáveis NEXT_PUBLIC_* (preencher antes do lançamento). Nada inventado. */
const TBD = "[a preencher]";
const name = process.env.NEXT_PUBLIC_BRAND_NAME?.trim() || "MotionMe";

const legal = {
  legalName: process.env.NEXT_PUBLIC_LEGAL_NAME?.trim() || TBD,
  legalNif: process.env.NEXT_PUBLIC_LEGAL_NIF?.trim() || TBD,
  legalAddress: process.env.NEXT_PUBLIC_LEGAL_ADDRESS?.trim() || TBD,
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || TBD,
};

export const site = {
  /** Nome da marca. Mudar a marca = mudar só NEXT_PUBLIC_BRAND_NAME: nenhum ecrã escreve o nome à mão (tests/brand.test.ts). */
  name,
  /** Letra dos ícones (separador, ecrã do telemóvel e cartão de partilha). */
  initial: (name.match(/[\p{L}\p{N}]/u)?.[0] ?? "V").toUpperCase(),
  /** Versão do nome para nomes de ficheiro: minúsculas, só a-z0-9. */
  slug: name.toLowerCase().replace(/[^a-z0-9]/g, "") || "app",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  ...legal,
  /** Falso enquanto faltar um destes dados ou o NIF for de exemplo: as páginas legais avisam que estão incompletas. */
  legalComplete: !Object.values(legal).some((v) => /a preencher/i.test(v)) && isValidNif(legal.legalNif),
  complaintsUrl: "https://www.livroreclamacoes.pt/",
} as const;
