import { describe, expect, it } from "vitest";
import { coinsLabel, daysUntil, formatDate, formatEur } from "@/lib/format";

const norm = (s: string) => s.replace(/[  ]/g, " ");

describe("formatação EUR (pt-PT)", () => {
  it("formata cêntimos com vírgula e símbolo", () => {
    expect(norm(formatEur(499))).toBe("4,99 €");
    expect(norm(formatEur(2199))).toBe("21,99 €");
    expect(norm(formatEur(5499))).toBe("54,99 €");
    expect(norm(formatEur(0))).toBe("0,00 €");
    expect(norm(formatEur(100))).toBe("1,00 €");
  });
  it("usa separador de milhares pt-PT", () => {
    expect(norm(formatEur(123456))).toMatch(/^1\s?234,56 €$/);
  });
  it("singular/plural de moedas", () => {
    expect(coinsLabel(1)).toBe("1 moeda");
    expect(coinsLabel(0)).toBe("0 moedas");
    expect(norm(coinsLabel(30))).toBe("30 moedas");
    expect(norm(coinsLabel(1300))).toMatch(/^1\s?300 moedas$/);
  });
  it("datas e dias até expirar", () => {
    expect(formatDate(null)).toBe("");
    expect(formatDate("lixo")).toBe("");
    const now = Date.parse("2026-12-15T12:00:00Z");
    expect(daysUntil("2026-12-18T12:00:00Z", now)).toBe(3);
    expect(daysUntil("2026-12-15T13:00:00Z", now)).toBe(1);
    expect(daysUntil("2026-12-14T12:00:00Z", now)).toBe(-1);
  });
});
