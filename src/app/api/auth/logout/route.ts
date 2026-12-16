import { NextResponse } from "next/server";
import { backendFetch } from "@/lib/server/backend";
import { clearRefreshCookie, forbidden, isSameOrigin, REFRESH_COOKIE } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  if (!isSameOrigin(req)) return forbidden();
  const token = req.headers
    .get("cookie")
    ?.split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${REFRESH_COOKIE}=`))
    ?.slice(REFRESH_COOKIE.length + 1);

  if (token) {
    try {
      await backendFetch("/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: decodeURIComponent(token) }),
      });
    } catch {
      // melhor esforço: o cookie é apagado de qualquer forma
    }
  }
  const res = new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  clearRefreshCookie(res);
  return res;
}
