import { describe, expect, it } from "vitest";
import { ApiError, fieldMessages, messageFor } from "@/lib/errors";
import { isHttpsUrl, isInternalPath, isStripeCheckoutUrl } from "@/lib/safe-redirect";

const e = (status: number, code: string, detail = "", fields: Record<string, string> = {}) => new ApiError(status, code, detail, fields);

describe("mapeamento de erros da API para pt-PT", () => {
  it("mapeia os códigos principais", () => {
    expect(messageFor(e(402, "INSUFFICIENT_COINS"))).toMatch(/moedas suficientes/);
    expect(messageFor(e(403, "CONSENT_REQUIRED"))).toMatch(/consentimento/);
    expect(messageFor(e(403, "EMAIL_NOT_VERIFIED"))).toMatch(/Confirme primeiro o seu email/);
    expect(messageFor(e(413, "PAYLOAD_TOO_LARGE"))).toMatch(/mais leve/);
    expect(messageFor(e(409, "IDEMPOTENCY_CONFLICT"))).toMatch(/já foi registada/);
  });

  it("401 depende do contexto", () => {
    expect(messageFor(e(401, "UNAUTHORIZED"), "login")).toBe("Email ou palavra-passe incorretos.");
    expect(messageFor(e(401, "UNAUTHORIZED"), "password")).toMatch(/atual/);
    expect(messageFor(e(401, "NO_SESSION"))).toMatch(/sessão terminou/);
  });

  it("429 no login fala em 15 minutos", () => {
    expect(messageFor(e(429, "TOO_MANY_REQUESTS"), "login")).toMatch(/15 minutos/);
    expect(messageFor(e(429, "TOO_MANY_REQUESTS"))).toMatch(/Demasiados pedidos/);
  });

  it("falha do Stripe não cobra nada", () => {
    expect(messageFor(e(502, "EXTERNAL_SERVICE_ERROR"), "checkout")).toMatch(/Não foi cobrado nada/);
    expect(messageFor(e(502, "BACKEND_UNAVAILABLE"), "checkout")).toMatch(/Não foi cobrado nada/);
  });

  it("rede e 5xx", () => {
    expect(messageFor(e(0, "NETWORK"))).toMatch(/Sem ligação/);
    expect(messageFor(e(500, "INTERNAL_ERROR"))).toMatch(/do nosso lado/);
  });

  it("BAD_REQUEST usa o detalhe do backend", () => {
    expect(messageFor(e(400, "BAD_REQUEST", "Invalid or expired code"))).toMatch(/Código inválido/);
    expect(messageFor(e(400, "BAD_REQUEST", "Invalid or expired token"))).toMatch(/link é inválido/);
    expect(messageFor(e(400, "BAD_REQUEST", "WebP photos are not supported yet: send JPEG or PNG"))).toMatch(/JPEG ou PNG/);
    expect(messageFor(e(400, "BAD_REQUEST", "Invalid or unsupported image"))).toMatch(/Não conseguimos ler esta foto/);
    expect(messageFor(e(400, "BAD_REQUEST", "Withdrawal waiver must be accepted to purchase digital content"))).toMatch(/14 dias/);
    expect(messageFor(e(400, "BAD_REQUEST", "nif: invalid NIF"))).toMatch(/NIF/);
    expect(messageFor(e(400, "BAD_REQUEST", "algo desconhecido"))).toMatch(/Pedido inválido/);
  });

  it("NOT_FOUND distingue trend e foto", () => {
    expect(messageFor(e(404, "NOT_FOUND", "Template not found"))).toMatch(/trend/);
    expect(messageFor(e(404, "NOT_FOUND", "Asset x (PHOTO) not found"))).toMatch(/foto/);
  });

  it("nunca vaza texto cru do servidor nem de exceções desconhecidas", () => {
    expect(messageFor(new Error("boom"))).toBe("Algo correu mal. Tente de novo.");
    expect(messageFor(e(418, "WHATEVER", "stack trace secreto"))).not.toMatch(/secreto/);
  });

  it("mensagens por campo", () => {
    const err = e(400, "VALIDATION_ERROR", "Invalid request", { email: "must be a well-formed email address", password: "size" });
    expect(messageFor(err)).toMatch(/campos assinalados/);
    expect(fieldMessages(err).email).toMatch(/email válido/);
    expect(fieldMessages(err).password).toMatch(/12 e 72/);
    expect(fieldMessages(e(400, "BAD_REQUEST", "phone: invalid Portuguese mobile number")).phone).toMatch(/Telemóvel/);
    expect(fieldMessages(new Error("x"))).toEqual({});
  });
});

describe("redirecionamentos seguros", () => {
  it("só aceita o Stripe Checkout em https", () => {
    expect(isStripeCheckoutUrl("https://checkout.stripe.com/c/pay/cs_test_123")).toBe(true);
    expect(isStripeCheckoutUrl("http://checkout.stripe.com/x")).toBe(false);
    expect(isStripeCheckoutUrl("https://checkout.stripe.com.evil.com/x")).toBe(false);
    expect(isStripeCheckoutUrl("https://evilstripe.com/x")).toBe(false);
    expect(isStripeCheckoutUrl("javascript:alert(1)")).toBe(false);
    expect(isStripeCheckoutUrl("não é url")).toBe(false);
  });
  it("https para vídeos e caminhos internos", () => {
    expect(isHttpsUrl("https://cdn.exemplo.pt/v.mp4")).toBe(true);
    expect(isHttpsUrl("http://cdn.exemplo.pt/v.mp4")).toBe(false);
    expect(isHttpsUrl("data:video/mp4;base64,AAA")).toBe(false);
    expect(isHttpsUrl(null)).toBe(false);
    expect(isInternalPath("/t/dança")).toBe(true);
    expect(isInternalPath("//evil.com")).toBe(false);
    expect(isInternalPath("https://evil.com")).toBe(false);
  });
});
