import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PackOptions, PurchaseSheet } from "@/components/PurchaseSheet";
import { initialPack, trendModeCost } from "@/lib/pricing";

// Valores de exemplo: o que se testa são as regras, não a tabela de preços (essa vem da API).
const packs = [
  { code: "STARTER", name: "Starter", coins: 100, priceCents: 499, currency: "eur" },
  { code: "PRO", name: "Pro", coins: 500, priceCents: 2199, currency: "eur" },
  { code: "MAX", name: "Max", coins: 1300, priceCents: 5499, currency: "eur" },
];

/** Texto visível de cada pacote, pela ordem do ecrã (com espaços normais). */
function cards(need: { cost?: number; missing?: number }, selected: string | null = null, baseCost: number | null = 65): string[] {
  const html = renderToStaticMarkup(createElement(PackOptions, { packs, selected, need, baseCost, onSelect: () => undefined }));
  return html.split("<button").slice(1).map((b) => b.slice(b.indexOf(">") + 1).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
}

describe("pacote com que a compra abre", () => {
  it("sem vídeo em curso, o mais barato", () => {
    expect(initialPack(packs, {})?.code).toBe("STARTER");
  });
  it("com vídeo em curso, o mais barato que chega", () => {
    expect(initialPack(packs, { cost: 40, missing: 40 })?.code).toBe("STARTER");
    expect(initialPack(packs, { cost: 130, missing: 130 })?.code).toBe("PRO");
    expect(initialPack(packs, { cost: 130 })?.code).toBe("PRO"); // saldo ainda por carregar
  });
  it("conta com o saldo: a faltar 30 moedas, o pequeno chega", () => {
    expect(initialPack(packs, { cost: 130, missing: 30 })?.code).toBe("STARTER");
  });
  it("respeita o pacote em que a pessoa tocou", () => {
    expect(initialPack(packs, { packCode: "MAX" })?.code).toBe("MAX");
  });
});

describe("cartões da janela de compra", () => {
  it("pacote que não chega: diz quantas moedas são precisas, sem «0 vídeos» nem «≈»", () => {
    const [small, medium] = cards({ cost: 130, missing: 130 });
    expect(small).toContain("Não chega: este vídeo precisa de 130 moedas");
    expect(small).toContain("100 moedas");
    expect(small).not.toMatch(/\d vídeos?|≈|sobram/);
    expect(medium).toContain("3 vídeos");
    expect(medium).not.toContain("Não chega");
  });
  it("pacote que só chega com o saldo: também sem «0 vídeos»", () => {
    const [small] = cards({ cost: 130, missing: 30 });
    expect(small).toContain("Com o seu saldo, chega para este vídeo");
    expect(small).not.toMatch(/0 vídeos|≈|Não chega/);
  });
  it("sem vídeo em curso, conta vídeos ao preço base", () => {
    expect(cards({})[0]).toContain("1 vídeo 4,99 €");
    expect(cards({}, null, null)[0]).toContain("100 moedas");
  });
  it("nenhum pacote leva «MELHOR VALOR» e só o escolhido vem marcado", () => {
    expect(cards({}).join(" ")).not.toMatch(/melhor valor/i);
    const html = renderToStaticMarkup(createElement(PackOptions, { packs, selected: "STARTER", need: {}, baseCost: 65, onSelect: () => undefined }));
    expect(html.match(/aria-checked="true"/g)).toHaveLength(1);
  });
  it("a janela diz que é pagamento único e que as moedas não expiram", () => {
    const html = renderToStaticMarkup(createElement(PurchaseSheet, { options: {}, balance: 0, onClose: () => undefined }));
    expect(html).toContain("Paga uma vez. Sem mensalidade. As moedas não expiram.");
  });
});

describe("preço de «No vídeo do trend»", () => {
  const prices = { CHARACTER_REPLACE: 130, PERSON_SWAP: 30 };
  it("com pessoas marcadas é sempre o da troca de personagem", () => {
    expect(trendModeCost(prices, true)).toBe(130);
    expect(trendModeCost(prices, false)).toBe(30);
  });
  it("sem o preço na API, não mostra outro no lugar dele", () => {
    expect(trendModeCost({ PERSON_SWAP: 30 }, true)).toBeNull();
  });
});
