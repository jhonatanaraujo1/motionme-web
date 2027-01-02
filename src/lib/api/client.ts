import { ApiError } from "@/lib/errors";
import type { SignupOrigin } from "@/lib/origin";

/**
 * Cliente da API (browser). O access JWT (15 min) vive SÓ em memória deste módulo. O refresh token está num cookie
 * httpOnly que este código nunca vê; a renovação passa por /api/auth/refresh (BFF).
 */
let accessToken: string | null = null;
let expiresAtMs = 0;
const sessionListeners = new Set<(hasSession: boolean, expiresAtMs: number) => void>();

export function getAccessToken(): string | null {
  return accessToken;
}

export function onSessionChange(fn: (hasSession: boolean, expiresAtMs: number) => void): () => void {
  sessionListeners.add(fn);
  return () => sessionListeners.delete(fn);
}

export function setSession(token: string, expiresInSeconds: number): void {
  accessToken = token;
  expiresAtMs = Date.now() + expiresInSeconds * 1000;
  sessionListeners.forEach((fn) => fn(true, expiresAtMs));
}

export function clearSession(): void {
  accessToken = null;
  expiresAtMs = 0;
  sessionListeners.forEach((fn) => fn(false, 0));
}

let inflight: Promise<boolean> | null = null;

/**
 * Renovação SINGLE-FLIGHT: uma chamada de cada vez neste separador, e entre separadores via Web Locks, porque o
 * backend rotaciona o refresh token e reutilizar um token consumido revoga a sessão inteira.
 */
export function refreshSession(): Promise<boolean> {
  inflight ??= runRefresh().finally(() => {
    inflight = null;
  });
  return inflight;
}

async function doRefresh(): Promise<boolean> {
  try {
    const res = await fetch("/api/auth/refresh", { method: "POST", credentials: "same-origin", cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { accessToken: string; expiresInSeconds: number };
      setSession(data.accessToken, data.expiresInSeconds);
      return true;
    }
    if (res.status === 401) clearSession();
    return false;
  } catch {
    return false; // rede em baixo: mantém estado, o utilizador pode tentar de novo
  }
}

function runRefresh(): Promise<boolean> {
  if (typeof navigator !== "undefined" && "locks" in navigator) {
    return navigator.locks.request("motionme-refresh", doRefresh);
  }
  return doRefresh();
}

export async function loginRequest(email: string, password: string): Promise<void> {
  const res = await rawFetch("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }), headers: { "Content-Type": "application/json" } });
  const data = (await parseOrThrow<{ accessToken: string; expiresInSeconds: number }>(res));
  setSession(data.accessToken, data.expiresInSeconds);
}

/** Entra com o código que foi por email e cria a conta se ainda não existir (`created`). */
export async function codeLoginRequest(p: { email: string; code: string; origin?: SignupOrigin; referralCode?: string }): Promise<{ created: boolean }> {
  const res = await rawFetch("/api/auth/code", { method: "POST", body: JSON.stringify(p), headers: { "Content-Type": "application/json" } });
  const data = await parseOrThrow<{ accessToken: string; expiresInSeconds: number; created?: boolean }>(res);
  setSession(data.accessToken, data.expiresInSeconds);
  return { created: data.created === true };
}

export async function logoutRequest(): Promise<void> {
  try {
    await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
  } finally {
    clearSession();
  }
}

export interface ApiOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  json?: unknown;
  form?: FormData;
  /** Corpo em bytes (bocados de um vídeo). */
  bytes?: Blob;
  /** false = não envia token (catálogo público, cacheável no CDN). */
  auth?: boolean;
  signal?: AbortSignal;
}

export async function api<T>(path: string, opts: ApiOptions = {}): Promise<T> {
  const { method = "GET", json, form, bytes, auth = true, signal } = opts;

  if (auth && !accessToken && !(await refreshSession())) {
    throw new ApiError(401, "NO_SESSION", "No session");
  }
  const attempt = () => {
    const headers: Record<string, string> = {};
    let body: BodyInit | undefined;
    if (json !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(json);
    } else if (form) {
      body = form; // o browser define o boundary
    } else if (bytes) {
      headers["Content-Type"] = "application/octet-stream";
      body = bytes;
    }
    if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;
    return rawFetch(`/api/v1${path}`, { method, headers, body, signal });
  };

  let res = await attempt();
  // So tenta renovar a sessao quando o 401 vem SEM codigo (token expirado). Um 401 com codigo (ex.: palavra-passe errada) e definitivo
  // e repetir contaria uma 2.a falha no limitador de tentativas da conta.
  if (res.status === 401 && auth && !(await hasErrorCode(res))) {
    if (await refreshSession()) res = await attempt();
    else throw new ApiError(401, "NO_SESSION", "Session expired");
  }
  return parseOrThrow<T>(res);
}

async function hasErrorCode(res: Response): Promise<boolean> {
  try {
    const body = (await res.clone().json()) as { code?: string };
    return typeof body.code === "string" && body.code !== "";
  } catch {
    return false;
  }
}

async function rawFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { credentials: "same-origin", cache: "no-store", ...init });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new ApiError(0, "NETWORK", "Network error");
  }
}

async function parseOrThrow<T>(res: Response): Promise<T> {
  if (res.ok) {
    if (res.status === 204) return undefined as T;
    const type = res.headers.get("content-type") ?? "";
    return (type.includes("json") ? await res.json() : undefined) as T;
  }
  let code = `HTTP_${res.status}`;
  let detail = "";
  let fields: Record<string, string> = {};
  try {
    const body = (await res.json()) as { code?: string; detail?: string; fields?: Record<string, string> };
    code = body.code ?? code;
    detail = body.detail ?? "";
    fields = body.fields ?? {};
  } catch {
    // corpo não-JSON (ex.: erro de infraestrutura): usa o status
  }
  if (res.status === 401 && code.startsWith("HTTP_")) code = "UNAUTHORIZED";
  throw new ApiError(res.status, code, detail, fields);
}

/** Tempo restante (ms) do access token em memória. */
export function msUntilExpiry(): number {
  return expiresAtMs - Date.now();
}
