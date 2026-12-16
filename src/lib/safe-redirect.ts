/** Só seguimos para o Stripe Checkout hospedado (https + domínio stripe.com). Qualquer outra coisa é recusada. */
export function isStripeCheckoutUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" && (u.hostname === "stripe.com" || u.hostname.endsWith(".stripe.com"));
  } catch {
    return false;
  }
}

/** Vídeos do fornecedor: apenas https. */
export function isHttpsUrl(raw: string | null | undefined): raw is string {
  if (!raw) return false;
  try {
    return new URL(raw).protocol === "https:";
  } catch {
    return false;
  }
}

/** Caminho interno seguro (evita open redirect): começa com "/" e não com "//". */
export function isInternalPath(p: string | null | undefined): p is string {
  return !!p && p.startsWith("/") && !p.startsWith("//") && !p.includes("\\");
}
