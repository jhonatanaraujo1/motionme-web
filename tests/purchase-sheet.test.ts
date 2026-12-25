import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PackGrid } from "@/components/PackGrid";
import { PackOptions, PurchaseSheet } from "@/components/PurchaseSheet";
import { initialPack, packCountNote, packVideoCostOf, trendModeCost } from "@/lib/pricing";

vi.mock("@/context/app", () => ({ useApp: () => ({ status: "anon", openLogin: () => undefined, openPurchase: () => undefined }) }));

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
  const prices = { CHARACTER_REPLACE: 100, CHARACTER_REPLACE_LONG: 130, PERSON_SWAP: 30 };
  const people = [{ id: "p", position: 1, label: "A pessoa", thumbUrl: "/pessoas/x.jpg" }];
  it("é o que o backend diz para esta trend: a longa custa mais", () => {
    expect(trendModeCost(prices, { people, pickCoins: 100 })).toBe(100);
    expect(trendModeCost(prices, { people, pickCoins: 130 })).toBe(130);
  });
  it("backend antigo, sem preço por trend: o da troca de personagem", () => {
    expect(trendModeCost({ CHARACTER_REPLACE: 130, PERSON_SWAP: 30 }, { people })).toBe(130);
  });
  it("sem pessoas marcadas, o da troca simples", () => {
    expect(trendModeCost(prices, { people: [] })).toBe(30);
    expect(trendModeCost(prices, null)).toBe(30);
  });
  it("sem o preço na API, não mostra outro no lugar dele", () => {
    expect(trendModeCost({ PERSON_SWAP: 30 }, { people })).toBeNull();
  });
});

describe("a que vídeo se referem os pacotes", () => {
  const now = [{ jobType: "CHARACTER_REPLACE", coins: 100 }, { jobType: "CHARACTER_REPLACE_LONG", coins: 130 }, { jobType: "MOTION_TRANSFER", coins: 65 }];
  const grid = (lines: typeof now) => renderToStaticMarkup(createElement(PackGrid, { packs, prices: lines })).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  it("conta o vídeo recomendado: 1, 5 e 13 vídeos, e 4,99 € no primeiro", () => {
    expect(packVideoCostOf(now)).toBe(100);
    const html = grid(now);
    expect(html).toMatch(/1 vídeo 100 moedas · ≈ 4,99 € por vídeo 4,99 €/);
    expect(html).toContain("5 vídeos 500 moedas · ≈ 4,40 € por vídeo");
    expect(html).toContain("13 vídeos 1300 moedas · ≈ 4,23 € por vídeo");
  });
  it("diz que é até 8 segundos e quanto custam as mais longas", () => {
    expect(packCountNote(now)).toBe("Contagem com «No vídeo do trend», até 8 segundos (100 moedas por vídeo). As trends mais longas custam 130 moedas. «Na minha foto», em qualidade máxima, custa 65 moedas.");
  });
  it("com o preço antigo nunca diz que os 4,99 € pagam o vídeo", () => {
    const old = [{ jobType: "CHARACTER_REPLACE", coins: 130 }, { jobType: "MOTION_TRANSFER", coins: 65 }];
    expect(packCountNote(old)).not.toContain("8 segundos");
    expect(grid(old)).not.toMatch(/(^|\D)0 vídeos/);
    expect(grid(old)).not.toMatch(/\d vídeos? 100 moedas/);
  });
  it("sem a troca de personagem, conta o vídeo na própria foto", () => {
    expect(packVideoCostOf([{ jobType: "MOTION_TRANSFER", coins: 65 }])).toBe(65);
    expect(packCountNote([{ jobType: "MOTION_TRANSFER", coins: 65 }])).toBeNull();
  });
});
