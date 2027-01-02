import { backendFetch, unavailable } from "@/lib/server/backend";
import { forbidden, isSameOrigin } from "@/lib/server/session";

export const dynamic = "force-dynamic";

/**
 * Proxy genérico para o backend. NÃO é um proxy aberto: só encaminha rotas conhecidas (allowlist abaixo).
 * Entrar (com palavra-passe ou código), renovar e sair NÃO passam por aqui (têm rotas próprias que gerem o cookie). O access token vem do
 * browser no cabeçalho Authorization (guardado só em memória) e é reencaminhado tal qual.
 */
type Method = "GET" | "POST" | "PUT" | "DELETE";
interface Rule {
  method: Method;
  pattern: RegExp;
  /** Catálogo público: pode ser guardado no CDN. */
  cache?: boolean;
}

const UUID = "[0-9a-fA-F-]{36}";
const RULES: Rule[] = [
  { method: "GET", pattern: /^templates$/, cache: true },
  { method: "GET", pattern: /^coin-packages$/, cache: true },
  { method: "GET", pattern: /^pricing$/, cache: true },
  { method: "GET", pattern: /^features$/, cache: true },
  { method: "POST", pattern: /^auth\/(code|forgot-password|reset-password|resend-verification|verify-email)$/ },
  // Contagem anónima dos passos até ao pagamento.
  { method: "POST", pattern: /^steps$/ },
  { method: "GET", pattern: /^consent$/ },
  { method: "POST", pattern: /^consent$/ },
  { method: "GET", pattern: /^me$/ },
  { method: "PUT", pattern: /^me$/ },
  { method: "DELETE", pattern: /^me$/ },
  { method: "PUT", pattern: /^me\/notifications$/ },
  { method: "POST", pattern: /^me\/password$/ },
  { method: "GET", pattern: /^me\/export$/ },
  { method: "GET", pattern: /^wallet$/ },
  { method: "GET", pattern: /^wallet\/ledger$/ },
  { method: "GET", pattern: /^referrals$/ },
  { method: "GET", pattern: /^payments$/ },
  { method: "POST", pattern: /^payments\/checkout$/ },
  { method: "GET", pattern: /^generations$/ },
  { method: "POST", pattern: /^generations$/ },
  { method: "GET", pattern: new RegExp(`^generations/${UUID}$`) },
  { method: "GET", pattern: new RegExp(`^generations/${UUID}/export$`) },
  { method: "POST", pattern: /^assets$/ },
  // "Trocar o rosto no seu vídeo": o vídeo vai em bocados de 4 MB, porque o alojamento do site recusa pedidos acima de 4,5 MB.
  { method: "POST", pattern: /^face-swap\/(uploads|checks)$/ },
  { method: "POST", pattern: new RegExp(`^face-swap/uploads/${UUID}/(parts/[0-9]{1,3}|complete)$`) },
  { method: "GET", pattern: new RegExp(`^face-swap/checks/${UUID}$`) },
  { method: "GET", pattern: /^generations\/preview-status$/ },
  { method: "POST", pattern: /^generations\/preview$/ },
  { method: "POST", pattern: new RegExp(`^generations/${UUID}/share$`) },
  { method: "DELETE", pattern: new RegExp(`^generations/${UUID}/share$`) },
  // Público (sem login): quem tem o link vê o vídeo. Token de 43 caracteres base64url.
  { method: "GET", pattern: /^public\/share\/[A-Za-z0-9_-]{43}$/ },
];

const MAX_BODY_BYTES = 12 * 1024 * 1024;

type Ctx = { params: Promise<{ path: string[] }> };

async function handle(req: Request, ctx: Ctx, method: Method): Promise<Response> {
  const { path } = await ctx.params;
  const joined = path.join("/");
  const rule = RULES.find((r) => r.method === method && r.pattern.test(joined));
  if (!rule) return json(404, "NOT_FOUND", "Not found");

  if (method !== "GET" && !isSameOrigin(req)) return forbidden();

  const headers: Record<string, string> = { Accept: "application/json" };
  const auth = req.headers.get("authorization");
  if (auth && /^Bearer [\w.\-~+/=]+$/.test(auth)) headers.Authorization = auth;
  const ct = req.headers.get("content-type");
  if (ct) headers["Content-Type"] = ct;
  const lang = req.headers.get("accept-language");
  if (lang) headers["Accept-Language"] = lang;
  // IP real do cliente: o backend limita pedidos por IP e regista o IP do consentimento (forward-headers-strategy: native).
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip");
  if (ip) headers["X-Forwarded-For"] = ip;

  let body: ArrayBuffer | undefined;
  if (method !== "GET") {
    const len = Number(req.headers.get("content-length") ?? "0");
    if (len > MAX_BODY_BYTES) return json(413, "PAYLOAD_TOO_LARGE", "Payload too large");
    body = await req.arrayBuffer();
    if (body.byteLength > MAX_BODY_BYTES) return json(413, "PAYLOAD_TOO_LARGE", "Payload too large");
  }

  const search = method === "GET" ? new URL(req.url).search : "";
  let upstream: Response;
  try {
    upstream = await backendFetch(`/${joined}${search}`, { method, headers, body });
  } catch {
    return unavailable();
  }

  const out = new Headers();
  const type = upstream.headers.get("content-type");
  if (type) out.set("Content-Type", type);
  out.set(
    "Cache-Control",
    rule.cache && upstream.ok && !auth ? "public, s-maxage=60, stale-while-revalidate=300" : "no-store",
  );
  return new Response(upstream.status === 204 ? null : upstream.body, { status: upstream.status, headers: out });
}

function json(status: number, code: string, detail: string): Response {
  return Response.json({ status, code, detail }, { status, headers: { "Cache-Control": "no-store" } });
}

export const GET = (req: Request, ctx: Ctx) => handle(req, ctx, "GET");
export const POST = (req: Request, ctx: Ctx) => handle(req, ctx, "POST");
export const PUT = (req: Request, ctx: Ctx) => handle(req, ctx, "PUT");
export const DELETE = (req: Request, ctx: Ctx) => handle(req, ctx, "DELETE");
