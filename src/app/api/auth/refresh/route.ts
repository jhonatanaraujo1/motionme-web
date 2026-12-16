import { NextResponse } from "next/server";
import { backendFetch, unavailable } from "@/lib/server/backend";
import { clearRefreshCookie, forbidden, isSameOrigin, REFRESH_COOKIE, setRefreshCookie } from "@/lib/server/session";

export const dynamic = "force-dynamic";

interface TokenResponse {
  token: string;
  refreshToken: string;
  expiresInSeconds: number;
}

export async function POST(req: Request): Promise<Response> {
  if (!isSameOrigin(req)) return forbidden();
  const current = readCookie(req, REFRESH_COOKIE);
  if (!current) return NextResponse.json({ status: 401, code: "NO_SESSION", detail: "No session" }, { status: 401 });

  let upstream: Response;
  try {
    upstream = await backendFetch("/auth/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: current }),
    });
  } catch {
    return unavailable(); // falha transitória: NÃO apagar o cookie (o utilizador não deve perder a sessão)
  }

  if (upstream.status === 401 || upstream.status === 400) {
    const res = NextResponse.json({ status: 401, code: "NO_SESSION", detail: "Session expired" }, { status: 401 });
    clearRefreshCookie(res);
    return res;
  }
  if (!upstream.ok) return unavailable();

  const data = (await upstream.json()) as TokenResponse;
  const res = NextResponse.json({ accessToken: data.token, expiresInSeconds: data.expiresInSeconds }, { headers: { "Cache-Control": "no-store" } });
  setRefreshCookie(res, data.refreshToken); // rotação: o token antigo morreu no backend
  return res;
}

function readCookie(req: Request, name: string): string | null {
  const header = req.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}
