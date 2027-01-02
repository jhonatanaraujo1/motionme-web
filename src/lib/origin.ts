// De que rede e de que vídeo veio a visita (etiquetas utm do link), para saber que conteúdo traz contas e vendas.
// É medição: só se guarda no browser e só segue no registo com a escolha "Aceitar". Até lá vive apenas na memória desta página.
import { analyticsAllowed } from "@/lib/cookie-consent";
import { readSession, writeSession } from "@/lib/storage";

const KEY = "mm_origin";
const TAGS = ["source", "medium", "campaign", "content"] as const;

export type SignupOrigin = { source: string } & Partial<Record<"medium" | "campaign" | "content", string>>;

/** As mesmas regras do servidor (SignupOrigin.kt): minúsculas, 64 caracteres, sem "@", para nunca apanhar um email posto num link. */
export function cleanTag(raw: string | null): string | undefined {
  const value = (raw ?? "").trim().toLowerCase().replace(/\s+/g, "-");
  return /^[a-z0-9][a-z0-9._-]{0,63}$/.test(value) ? value : undefined;
}

/** Origem num endereço `?utm_source=tiktok&utm_content=video1`. Sem rede (`utm_source`) não há origem. */
export function originFrom(search: string): SignupOrigin | null {
  const params = new URLSearchParams(search);
  const [source, medium, campaign, content] = TAGS.map((tag) => cleanTag(params.get(`utm_${tag}`)));
  return source ? { source, medium, campaign, content } : null;
}

function toSearch(origin: SignupOrigin): string {
  return new URLSearchParams(TAGS.flatMap((tag) => (origin[tag] ? [[`utm_${tag}`, origin[tag]]] : []))).toString();
}

/** Lido uma só vez, quando o site abre: é a primeira página visitada. */
const landing = typeof window === "undefined" ? null : originFrom(window.location.search);

/** Aplica a escolha de cookies: aceite, guarda neste separador (aguenta recarregar a página) e a primeira origem fica; senão, apaga. */
export function syncOrigin(): void {
  if (!analyticsAllowed()) writeSession(KEY, null);
  else if (landing && !readSession(KEY)) writeSession(KEY, toSearch(landing));
}

/** Origem a enviar no registo. `undefined` sem etiquetas ou sem consentimento: a conta conta como "direto". */
export function signupOrigin(): SignupOrigin | undefined {
  if (!analyticsAllowed()) return undefined;
  return originFrom(readSession(KEY) ?? "") ?? landing ?? undefined;
}
