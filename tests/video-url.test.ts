import { describe, expect, it } from "vitest";
import { linkExpired, stableVideoUrl } from "@/lib/video-url";

const signed = (date: string, signature: string, key = "result/u1/j1.mp4", expires = "7200") =>
  `https://bucket.storage.example/${key}?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Date=${date}&X-Amz-Expires=${expires}&X-Amz-Signature=${signature}`;
const at = (iso: string) => Date.parse(iso);

describe("endereço do leitor de vídeo", () => {
  const first = signed("20261226T144600Z", "aaa");
  const second = signed("20261226T144605Z", "bbb");

  it("mesmo ficheiro com assinatura nova: fica o que já está a tocar", () => {
    expect(stableVideoUrl(first, second, at("2026-12-26T14:46:05Z"))).toBe(first);
    expect(stableVideoUrl(first, signed("20261226T160000Z", "ccc"), at("2026-12-26T16:00:00Z"))).toBe(first);
  });
  it("perto de caducar ou já caducado: passa ao novo", () => {
    const later = signed("20261226T163700Z", "ddd");
    expect(stableVideoUrl(first, later, at("2026-12-26T16:37:00Z"))).toBe(later);
    expect(stableVideoUrl(first, later, at("2026-12-26T20:00:00Z"))).toBe(later);
  });
  it("outro ficheiro ou outro servidor: passa ao novo", () => {
    const other = signed("20261226T144605Z", "bbb", "result/u1/j2.mp4");
    expect(stableVideoUrl(first, other, at("2026-12-26T14:46:05Z"))).toBe(other);
    const moved = second.replace("bucket.storage.example", "outro.example");
    expect(stableVideoUrl(first, moved, at("2026-12-26T14:46:05Z"))).toBe(moved);
  });
  it("vídeo que acabou de ficar pronto, ou que deixou de estar disponível", () => {
    expect(stableVideoUrl(null, first)).toBe(first);
    expect(stableVideoUrl(first, null)).toBeNull();
    expect(stableVideoUrl(null, null)).toBeNull();
  });
  it("vídeo que passa pelo nosso servidor: também não recomeça a cada atualização da lista", () => {
    const ours = (until: string, sig: string) => `https://site.pt/api/v1/public/video/j1?until=${Date.parse(until) / 1000}&sig=${sig}`;
    const a = ours("2026-12-28T23:00:00Z", "aaa");
    const b = ours("2026-12-28T23:00:05Z", "bbb");
    expect(stableVideoUrl(a, b, at("2026-12-28T21:00:05Z"))).toBe(a);
    expect(stableVideoUrl(a, b, at("2026-12-28T22:55:00Z"))).toBe(b);
  });
  it("link caducado: só quando se sabe o prazo", () => {
    expect(linkExpired(first, at("2026-12-26T15:00:00Z"))).toBe(false);
    expect(linkExpired(first, at("2026-12-26T16:46:00Z"))).toBe(true);
    expect(linkExpired("https://site.pt/v?until=1798492800&sig=x", 1798492801_000)).toBe(true);
    for (const u of [null, "lixo", "https://a.example/v.mp4"]) expect(linkExpired(u)).toBe(false);
  });
  it("validade desconhecida ou endereço inválido: usa sempre o novo", () => {
    expect(stableVideoUrl("https://a.example/v.mp4?t=1", "https://a.example/v.mp4?t=2")).toBe("https://a.example/v.mp4?t=2");
    expect(stableVideoUrl("lixo", first)).toBe(first);
    const noExpiry = signed("20261226T144600Z", "aaa", "result/u1/j1.mp4", "x");
    expect(stableVideoUrl(noExpiry, second, at("2026-12-26T14:46:05Z"))).toBe(second);
  });
});
