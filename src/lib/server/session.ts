import { NextResponse } from "next/server";

/**
 * O refresh token vive APENAS neste cookie httpOnly. Path restrito a /api/auth: o browser só o envia aos
 * endpoints de sessão (nunca às páginas nem ao proxy genérico). O backend impõe idle 7 d / máx. 30 d.
 */
export const REFRESH_COOKIE = "mm_rt";
const REFRESH_MAX_AGE_S = 7 * 24 * 60 * 60;

const base = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/api/auth",
};

export function setRefreshCookie(res: NextResponse, token: string): void {
  res.cookies.set(REFRESH_COOKIE, token, { ...base, maxAge: REFRESH_MAX_AGE_S });
}

export function clearRefreshCookie(res: NextResponse): void {
  res.cookies.set(REFRESH_COOKIE, "", { ...base, maxAge: 0 });
}

/**
 * Defesa CSRF em profundidade (além de SameSite=Lax): pedidos que mudam estado têm de vir da própria origem.
 * Browsers enviam sempre Origin em POST/PUT/DELETE; ausência = recusa.
 */
export function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function forbidden(): NextResponse {
  return NextResponse.json({ status: 403, code: "FORBIDDEN_ORIGIN", detail: "Cross-origin request refused" }, { status: 403 });
}
