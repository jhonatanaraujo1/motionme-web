import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as codeLogin } from "@/app/api/auth/code/route";
import { POST as proxy } from "@/app/api/v1/[...path]/route";
import { EmailCode } from "@/components/EmailCode";
import { ApiError, messageFor } from "@/lib/errors";
import { trendOf } from "@/lib/steps";

let server: Server;
let asked: { url?: string; body: string }[] = [];
let answer: { status: number; body: unknown };

beforeEach(async () => {
  asked = [];
  answer = { status: 200, body: { token: "acesso", refreshToken: "segredo-de-renovar", expiresInSeconds: 900, created: true } };
  server = createServer((req, res) => {
    let body = "";
    req.on("data", (b: Buffer) => (body += b.toString())).on("end", () => {
      asked.push({ url: req.url, body });
      res.writeHead(answer.status, { "Content-Type": "application/json" }).end(JSON.stringify(answer.body));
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

const request = (path: string, body: string, origin = "https://site.pt") =>
  new Request(`https://site.pt/api/${path}`, { method: "POST", body, headers: { "Content-Type": "application/json", Origin: origin, Host: "site.pt" } });
const viaProxy = (path: string, body = "{}", origin?: string) => proxy(request(`v1/${path}`, body, origin), { params: Promise.resolve({ path: path.split("/") }) });

describe("entrar com o código do email", () => {
  it("o segredo que renova a sessão fica só no cookie que o JavaScript não lê", async () => {
    const res = await codeLogin(request("auth/code", '{"email":"ana@exemplo.pt","code":"123456"}'));
    expect(asked).toEqual([{ url: "/api/v1/auth/code/login", body: '{"email":"ana@exemplo.pt","code":"123456"}' }]);
    const body = await res.text();
    expect(JSON.parse(body)).toEqual({ accessToken: "acesso", expiresInSeconds: 900, created: true });
    expect(body).not.toContain("segredo-de-renovar");
    expect(res.headers.get("set-cookie")).toMatch(/mm_rt=segredo-de-renovar;.*HttpOnly/i);
  });

  it("um código errado chega como erro, sem cookie", async () => {
    answer = { status: 400, body: { status: 400, code: "INVALID_LOGIN_CODE" } };
    const res = await codeLogin(request("auth/code", '{"email":"ana@exemplo.pt","code":"000000"}'));
    expect(res.status).toBe(400);
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(messageFor(new ApiError(400, "INVALID_LOGIN_CODE"))).toContain("peça outro");
    expect(messageFor(new ApiError(429, "HTTP_429"), "code")).toContain("espere");
  });

  it("outro site não entra nem conta passos em nome da pessoa", async () => {
    expect((await codeLogin(request("auth/code", "{}", "https://mau.exemplo"))).status).toBe(403);
    expect((await viaProxy("steps", "{}", "https://mau.exemplo")).status).toBe(403);
    expect(asked).toHaveLength(0);
  });

  it("os caminhos que devolvem tokens nunca passam pelo proxy", async () => {
    for (const path of ["auth/code/login", "auth/login", "auth/refresh"]) expect((await viaProxy(path)).status).toBe(404);
    expect(asked).toHaveLength(0);
    answer = { status: 202, body: { message: "ok" } };
    expect((await viaProxy("auth/code")).status).toBe(202);
    expect((await viaProxy("steps")).status).toBe(202);
  });
});

describe("o que a pessoa vê", () => {
  const html = renderToStaticMarkup(createElement(EmailCode, { onSignedIn: () => undefined }));
  it("só um campo, sem palavra-passe, sem caixas e sem pergunta da idade", () => {
    expect(html.match(/<input/g)).toHaveLength(1);
    expect(html).not.toMatch(/type="(password|checkbox)"/);
    expect(html).not.toContain("18 anos");
  });
  it("os Termos e a Privacidade estão à vista, antes do botão", () => {
    expect(html.indexOf("/termos")).toBeGreaterThan(0);
    expect(html.indexOf("/privacidade")).toBeGreaterThan(0);
    expect(html.indexOf("/privacidade")).toBeLessThan(html.indexOf("Receber código"));
  });
});

describe("contagem dos passos", () => {
  it("sabe em que trend a pessoa está e ignora as outras páginas", () => {
    expect(trendOf("/t/cantor-e-o-rato")).toBe("cantor-e-o-rato");
    for (const p of ["/", "/conta", "/t/", "/t/a/b", "/videos"]) expect(trendOf(p)).toBeUndefined();
  });
});
