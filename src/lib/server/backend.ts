/**
 * Acesso ao backend (SERVER-ONLY: só é importado por route handlers).
 * API_BASE_URL nunca é exposta ao browser (sem prefixo NEXT_PUBLIC_).
 */
import { createHmac } from "node:crypto";
import { headers as nextHeaders } from "next/headers";

const DEFAULT_DEV_BASE = "http://localhost:8080";
const TIMEOUT_MS = 30_000;

export function apiBase(): string {
  const raw = process.env.API_BASE_URL?.trim() || (process.env.NODE_ENV === "production" ? "" : DEFAULT_DEV_BASE);
  if (!raw) throw new Error("API_BASE_URL não está definido");
  const url = new URL(raw);
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:" && !local) {
    throw new Error("API_BASE_URL tem de ser https em produção (http só para localhost)");
  }
  return url.origin + url.pathname.replace(/\/+$/, "");
}

/**
 * IP do cliente assinado (HMAC-SHA256 com BFF_SHARED_SECRET): o backend só confia nele se a assinatura bater,
 * por isso um cliente não o consegue forjar. Sem segredo configurado não se envia nada (o backend usa o IP do proxy).
 */
async function signedClientIp(): Promise<Record<string, string>> {
  const secret = process.env.BFF_SHARED_SECRET;
  if (!secret || secret.length < 32) return {};
  try {
    const h = await nextHeaders();
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim();
    if (!ip || ip.length > 64) return {};
    return { "X-MM-Client-IP": ip, "X-MM-Client-Sig": createHmac("sha256", secret).update(ip).digest("hex") };
  } catch {
    return {};
  }
}

export async function backendFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const ipHeaders = await signedClientIp();
  const merged = new Headers(init.headers);
  for (const [k, v] of Object.entries(ipHeaders)) merged.set(k, v);
  return fetch(`${apiBase()}/api/v1${path}`, {
    ...init,
    headers: merged,
    cache: "no-store",
    redirect: "manual",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

/**
 * Para ficheiros que passam por aqui (vídeos): o prazo conta só até a resposta começar, porque a transferência pode demorar mais.
 * Se o cliente sair, o pedido ao backend também é fechado.
 */
export async function backendStream(path: string, headers: Record<string, string>, client: AbortSignal): Promise<Response> {
  const late = new AbortController();
  const timer = setTimeout(() => late.abort(), TIMEOUT_MS);
  try {
    return await fetch(`${apiBase()}/api/v1${path}`, {
      headers: { ...headers, ...(await signedClientIp()), "Accept-Encoding": "identity" },
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.any([late.signal, client]),
    });
  } finally {
    clearTimeout(timer);
  }
}

/** Resposta de erro uniforme (ProblemDetail-like) quando o backend está inacessível. */
export function unavailable(): Response {
  return Response.json(
    { status: 502, code: "BACKEND_UNAVAILABLE", detail: "Backend unavailable" },
    { status: 502, headers: { "Cache-Control": "no-store" } },
  );
}
