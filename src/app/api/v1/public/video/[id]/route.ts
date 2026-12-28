import { backendStream } from "@/lib/server/backend";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const RANGE = /^bytes=(\d{1,15}-\d{0,15}|-\d{1,15})$/;
const PASS = ["Content-Length", "Content-Range", "Accept-Ranges", "Content-Disposition"];

/**
 * Vídeo cuja cópia para o nosso armazenamento falhou: o ficheiro passa pelo servidor e por aqui, e o cliente só vê o nosso endereço.
 * O link é assinado e tem prazo (o leitor do browser não envia a sessão). Quem o abre pode ver a resposta: os erros são frases, não JSON.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await ctx.params;
  const query = new URL(req.url).searchParams;
  const until = query.get("until") ?? "";
  const sig = query.get("sig") ?? "";
  if (!UUID.test(id) || !/^\d{1,12}$/.test(until) || !/^[\w-]{43}$/.test(sig)) return failure(404);

  const range = req.headers.get("range");
  let res: Response;
  try {
    res = await backendStream(`/public/video/${id}?until=${until}&sig=${sig}`, range && RANGE.test(range) ? { Range: range } : {}, req.signal);
  } catch {
    return failure(502);
  }

  const headers = new Headers({ "Cache-Control": "private, no-store" });
  if (res.status === 302) {
    const to = res.headers.get("location") ?? "";
    if (!to.startsWith("https://")) return failure(502);
    headers.set("Location", to);
    return new Response(null, { status: 302, headers });
  }
  for (const name of PASS) {
    const value = res.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (res.status === 416) {
    headers.delete("Content-Length");
    return new Response(null, { status: 416, headers });
  }
  const isVideo = (res.status === 200 || res.status === 206) && res.headers.get("content-type")?.startsWith("video/mp4");
  if (!isVideo) {
    void res.body?.cancel().catch(() => undefined);
    return failure(res.status);
  }
  headers.set("Content-Type", "video/mp4");
  return new Response(res.body, { status: res.status, headers });
}

function failure(upstream: number): Response {
  const [status, text] =
    upstream === 400 || upstream === 404
      ? [404, "Este link do vídeo já não é válido. Volte a Os meus vídeos e abra-o de novo."]
      : upstream === 429
        ? [429, "Demasiados pedidos seguidos. Aguarde um minuto e tente de novo."]
        : [upstream === 503 ? 503 : 502, "Não conseguimos abrir o vídeo agora. Volte a Os meus vídeos e tente de novo daqui a pouco."];
  const headers: Record<string, string> = { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" };
  if (status !== 404) headers["Retry-After"] = "60";
  return new Response(text as string, { status: status as number, headers });
}
