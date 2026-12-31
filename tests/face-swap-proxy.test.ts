import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/v1/[...path]/route";

const ID = "0f6d7c1e-6c0b-4a53-9f0e-0a5a4d3b2c1d";
let server: Server;
let asked: { url?: string; type?: string; body: Buffer }[] = [];

beforeEach(async () => {
  asked = [];
  server = createServer((req, res) => {
    const parts: Buffer[] = [];
    req.on("data", (b: Buffer) => parts.push(b)).on("end", () => {
      asked.push({ url: req.url, type: req.headers["content-type"], body: Buffer.concat(parts) });
      res.writeHead(204).end();
    });
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  vi.stubEnv("API_BASE_URL", `http://127.0.0.1:${(server.address() as AddressInfo).port}`);
});
afterEach(async () => {
  vi.unstubAllEnvs();
  server.closeAllConnections();
  await new Promise((ok) => server.close(ok));
});

const ctx = (path: string) => ({ params: Promise.resolve({ path: path.split("/") }) });
const post = (path: string, body: BodyInit = "x", origin = "https://site.pt") =>
  POST(new Request(`https://site.pt/api/v1/${path}`, { method: "POST", body, headers: { "Content-Type": "application/octet-stream", Origin: origin, Host: "site.pt" } }), ctx(path));

describe("trocar o rosto: o que o site deixa passar para o servidor", () => {
  it("um bocado de vídeo chega igual, byte por byte", async () => {
    const bytes = new Uint8Array(4_000_000).map((_, i) => i % 251);
    expect((await post(`face-swap/uploads/${ID}/parts/3`, bytes)).status).toBe(204);
    expect(asked[0]?.url).toBe(`/api/v1/face-swap/uploads/${ID}/parts/3`);
    expect(asked[0]?.type).toBe("application/octet-stream");
    expect(asked[0]?.body.equals(Buffer.from(bytes))).toBe(true);
  });

  it("caminhos fora da lista não seguem", async () => {
    for (const path of ["face-swap", "face-swap/uploads/1/parts/1", `face-swap/uploads/${ID}/parts/x`, `face-swap/uploads/${ID}/parts/1/../../x`, `face-swap/uploads/${ID}`]) {
      expect((await post(path)).status).toBe(404);
    }
    expect((await GET(new Request("https://site.pt/api/v1/face-swap/checks"), ctx("face-swap/checks"))).status).toBe(404);
    expect(asked).toHaveLength(0);
  });

  it("outro site não consegue enviar em nome do cliente", async () => {
    expect((await post("face-swap/checks", "{}", "https://mau.exemplo")).status).toBe(403);
    expect(asked).toHaveLength(0);
  });
});
