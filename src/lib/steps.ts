// Em que passo as pessoas desistem. Cada passo conta uma vez por abertura da página e segue sem conta, sem cookie e sem identificador:
// o servidor só soma totais por dia. Não é publicidade nem segue ninguém, por isso não depende da escolha de cookies (está na Política de Privacidade).
import { cleanTag } from "@/lib/origin";

/** Os mesmos nomes do servidor (SiteStep.kt), pela ordem em que acontecem. */
export type Step = "OPEN" | "PHOTO" | "GENERATE" | "EMAIL" | "CODE" | "SIGNED_IN" | "PACKS" | "CHECKOUT";

const counted = new Set<string>();
/** Etiqueta do anúncio (`utm_content`), lida quando o site abre. Vive só na memória desta página. */
const ad = typeof window === "undefined" ? undefined : cleanTag(new URLSearchParams(window.location.search).get("utm_content"));

export const trendOf = (path: string) => /^\/t\/([a-z0-9-]+)$/.exec(path)?.[1];

export function countStep(step: Step): void {
  if (typeof window === "undefined" || navigator.webdriver) return;
  const trend = trendOf(window.location.pathname);
  const key = `${step} ${trend ?? ""}`;
  if (counted.has(key)) return;
  counted.add(key);
  // keepalive: o último passo acontece quando a página já está a sair para o Stripe. Uma falha aqui nunca pode travar uma compra.
  void fetch("/api/v1/steps", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ step, trend, content: ad }) }).catch(() => undefined);
}
