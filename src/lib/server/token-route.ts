import { NextResponse } from "next/server";
import { backendFetch, unavailable } from "@/lib/server/backend";
import { forbidden, isSameOrigin, setRefreshCookie } from "@/lib/server/session";

interface TokenResponse {
  token: string;
  refreshToken: string;
  expiresInSeconds: number;
  /** Só na entrada por código: a conta nasceu agora. */
  created?: boolean;
}

/** Entrar, com palavra-passe ou com código: o backend devolve os tokens e o refresh fica SÓ no cookie httpOnly, nunca no corpo. */
export async function tokenRoute(req: Request, path: "/auth/login" | "/auth/code/login"): Promise<Response> {
  if (!isSameOrigin(req)) return forbidden();
  const body = await req.text();
  if (body.length > 2_000) return NextResponse.json({ status: 400, code: "BAD_REQUEST", detail: "Malformed request" }, { status: 400 });

  let upstream: Response;
  try {
    upstream = await backendFetch(path, { method: "POST", headers: { "Content-Type": "application/json", ...forwardedFor(req) }, body });
  } catch {
    return unavailable();
  }
  if (!upstream.ok) return passError(upstream);

  const data = (await upstream.json()) as TokenResponse;
  const res = NextResponse.json({ accessToken: data.token, expiresInSeconds: data.expiresInSeconds, created: data.created }, { headers: { "Cache-Control": "no-store" } });
  setRefreshCookie(res, data.refreshToken);
  return res;
}

function forwardedFor(req: Request): Record<string, string> {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip");
  return ip ? { "X-Forwarded-For": ip } : {};
}

async function passError(upstream: Response): Promise<Response> {
  const text = await upstream.text();
  return new Response(text, {
    status: upstream.status,
    headers: { "Content-Type": upstream.headers.get("content-type") ?? "application/json", "Cache-Control": "no-store" },
  });
}
