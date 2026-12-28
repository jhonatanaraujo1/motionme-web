import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/v1/public/video/[id]/route";

const ID = "0f6d7c1e-6c0b-4a53-9f0e-0a5a4d3b2c1d";
const SIG = "A".repeat(43);

let server: Server;
let asked: IncomingMessage[] = [];
let answer: (req: IncomingMessage, res: ServerResponse) => void;

beforeEach(async () => {
  asked = [];
  server = createServer((req, res) => {
    asked.push(req);
    answer(req, res);
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  vi.stubEnv("API_BASE_URL", `http://127.0.0.1:${(server.address() as AddressInfo).port}`);
});
afterEach(async () => {
  vi.unstubAllEnvs();
  server.closeAllConnections();
  await new Promise((ok) => server.close(ok));
});

const open = (query = `until=1798492800&sig=${SIG}`, headers: Record<string, string> = {}, id = ID) =>
  GET(new Request(`https://site.pt/api/v1/public/video/${id}?${query}`, { headers }), { params: Promise.resolve({ id }) });

describe("vídeo que passa pelo nosso site", () => {
  it("entrega o ficheiro e só os cabeçalhos necessários", async () => {
    answer = (_req, res) => res.writeHead(200, { "Content-Type": "video/mp4", "Content-Length": "5", "Accept-Ranges": "bytes", "X-Fal-Request-Id": "1", Server: "x" }).end("abcde");
    const r = await open();
    expect(r.status).toBe(200);
    expect(await r.text()).toBe("abcde");
    expect([...r.headers.keys()].sort()).toEqual(["accept-ranges", "cache-control", "content-length", "content-type"]);
    expect(asked[0]?.url).toBe(`/api/v1/public/video/${ID}?until=1798492800&sig=${SIG}`);
  });

  it("saltar no vídeo funciona; um pedido estranho não segue", async () => {
    answer = (req, res) =>
      req.headers.range
        ? res.writeHead(206, { "Content-Type": "video/mp4", "Content-Range": "bytes 0-1/5" }).end("ab")
        : res.writeHead(200, { "Content-Type": "video/mp4" }).end("abcde");
    const part = await open(undefined, { Range: "bytes=0-1" });
    expect(part.status).toBe(206);
    expect(part.headers.get("content-range")).toBe("bytes 0-1/5");
    expect((await open(undefined, { Range: "bytes=0-1,3-4" })).status).toBe(200);
    answer = (_req, res) => res.writeHead(416, { "Content-Range": "bytes */5" }).end();
    expect((await open(undefined, { Range: "bytes=99-" })).status).toBe(416);
  });

  it("segue para a cópia no nosso armazenamento, só por https", async () => {
    answer = (_req, res) => res.writeHead(302, { Location: "https://bucket.exemplo/v.mp4?X=1" }).end();
    const r = await open();
    expect([r.status, r.headers.get("location")]).toEqual([302, "https://bucket.exemplo/v.mp4?X=1"]);
    answer = (_req, res) => res.writeHead(302, { Location: "http://mau.exemplo/" }).end();
    expect((await open()).status).toBe(502);
  });

  it("cada falha dá uma frase que se percebe, sem detalhes internos", async () => {
    for (const [upstream, status, text] of [
      [404, 404, /já não é válido/],
      [400, 404, /já não é válido/],
      [429, 429, /Aguarde um minuto/],
      [500, 502, /daqui a pouco/],
      [502, 502, /daqui a pouco/],
      [503, 503, /daqui a pouco/],
    ] as const) {
      answer = (_req, res) => res.writeHead(upstream, { "Content-Type": "application/problem+json" }).end('{"detail":"fal.media"}');
      const r = await open();
      const body = await r.text();
      expect(r.status).toBe(status);
      expect(body).toMatch(text);
      expect(body).not.toMatch(/fal|\{/i);
      expect(r.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    }
    answer = (_req, res) => res.writeHead(200, { "Content-Type": "text/html" }).end("<script>1</script>");
    expect((await open()).status).toBe(502);
  });

  it("servidor em baixo, ou o cliente que desiste antes da resposta", async () => {
    answer = (req) => req.socket.destroy();
    expect((await open()).status).toBe(502);
    answer = () => undefined;
    const ctl = new AbortController();
    const pending = GET(new Request(`https://site.pt/v?until=1&sig=${SIG}`, { signal: ctl.signal }), { params: Promise.resolve({ id: ID }) });
    setTimeout(() => ctl.abort(), 50);
    expect((await pending).status).toBe(502);
  });

  it("um vídeo cortado a meio dá erro, nunca um ficheiro incompleto dado por bom", async () => {
    answer = (_req, res) => {
      res.writeHead(200, { "Content-Type": "video/mp4" });
      res.write("abc", () => setTimeout(() => res.destroy(), 30));
    };
    const r = await open();
    await expect(r.arrayBuffer()).rejects.toThrow();
  });

  it("um link mal escrito nem chega ao servidor", async () => {
    for (const [query, id] of [
      ["", ID],
      [`until=abc&sig=${SIG}`, ID],
      [`until=1&sig=${SIG}x`, ID],
      [`until=1&sig=${SIG}`, "../../me"],
    ] as const) {
      expect((await open(query, {}, id)).status).toBe(404);
    }
    expect(asked).toHaveLength(0);
  });
});
