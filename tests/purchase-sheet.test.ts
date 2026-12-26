import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PackGrid } from "@/components/PackGrid";
import { PackOptions, PurchaseSheet } from "@/components/PurchaseSheet";
import { initialPack, normalIsCheaper, packCountNote, packVideoCostOf, priceTag, splitPacks, trendModeCost } from "@/lib/pricing";

vi.mock("@/context/app", () => ({ useApp: () => ({ status: "anon", openLogin: () => undefined, openPurchase: () => undefined }) }));

// Valores de exemplo: o que se testa são as regras, não a tabela de preços (essa vem da API).
const packs = [
  { code: "NORMAL_1", name: "1 vídeo na sua foto (Normal)", coins: 40, priceCents: 199, currency: "eur" },
  { code: "FOTO_1", name: "1 vídeo na sua foto", coins: 65, priceCents: 300, currency: "eur" },
  { code: "STARTER", name: "Starter", coins: 100, priceCents: 499, currency: "eur" },
  { code: "TREND_LONGO_1", name: "1 vídeo num trend longo", coins: 130, priceCents: 599, currency: "eur" },
  { code: "PRO", name: "Pro", coins: 500, priceCents: 2199, currency: "eur" },
  { code: "MAX", name: "Max", coins: 1300, priceCents: 5499, currency: "eur" },
];
const lines = [
  { jobType: "CHARACTER_REPLACE", coins: 100 },
  { jobType: "CHARACTER_REPLACE_LONG", coins: 130 },
  { jobType: "MOTION_TRANSFER", coins: 65 },
  { jobType: "MOTION_TRANSFER_STD", coins: 40 },
];
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

/** Texto visível de cada opção da compra, pela ordem do ecrã (com espaços normais). */
function cards(need: { cost?: number; missing?: number }, list = packs, prices: typeof lines | null = lines): string[] {
  const html = renderToStaticMarkup(createElement(PackOptions, { packs: list, lines: prices, selected: null, need, onSelect: () => undefined }));
  return html
    .split("<button")
    .slice(1)
    .map((b) => text(b.slice(b.indexOf(">") + 1, b.indexOf("</button>"))));
}

describe("pacote com que a compra abre", () => {
  it("com vídeo em curso, só esse vídeo: 1,99 €, 3,00 €, 4,99 € ou 5,99 €", () => {
    expect(initialPack(packs, { cost: 40, missing: 40 })?.priceCents).toBe(199);
    expect(initialPack(packs, { cost: 65, missing: 65 })?.priceCents).toBe(300);
    expect(initialPack(packs, { cost: 100, missing: 100 })?.priceCents).toBe(499);
    expect(initialPack(packs, { cost: 130, missing: 130 })?.priceCents).toBe(599);
    expect(initialPack(packs, { cost: 130 })?.priceCents).toBe(599); // saldo ainda por carregar
  });
  it("conta com o saldo: a faltar 30 moedas, o mais barato chega", () => {
    expect(initialPack(packs, { cost: 130, missing: 30 })?.code).toBe("NORMAL_1");
    expect(initialPack(packs, { cost: 130, missing: 50 })?.code).toBe("FOTO_1");
  });
  it("sem vídeo em curso (ou com saldo que já chega), o do vídeo recomendado; sem preços, o mais barato", () => {
    expect(initialPack(packs, {}, packVideoCostOf(lines))?.code).toBe("STARTER");
    expect(initialPack(packs, { cost: 65, missing: 0 }, packVideoCostOf(lines))?.code).toBe("STARTER");
    expect(initialPack(packs, {}, null)?.code).toBe("NORMAL_1");
  });
  it("respeita o pacote em que a pessoa tocou", () => {
    expect(initialPack(packs, { packCode: "MAX" }, 100)?.code).toBe("MAX");
  });
});

describe("janela de compra", () => {
  it("trend longo: primeiro «só este vídeo» a 5,99 €, e nunca os 21,99 € como única saída", () => {
    const c = cards({ cost: 130, missing: 130 });
    expect(c[0]).toBe("Só este vídeo 5,99 € 130 moedas");
    expect(c.slice(1).map((x) => x.split(" moedas")[0])).toEqual(["3 vídeos 21,99 € 500", "10 vídeos 54,99 € 1300"]);
  });
  it("na minha foto e no trend: um só vídeo primeiro, sem os outros vídeos avulsos a confundir", () => {
    expect(cards({ cost: 65, missing: 65 })[0]).toBe("Só este vídeo 3,00 € 65 moedas");
    expect(cards({ cost: 100, missing: 100 })[0]).toBe("Só este vídeo 4,99 € 100 moedas");
    expect(cards({ cost: 100, missing: 100 })).toHaveLength(3);
  });
  it("com saldo a ajudar, diz que chega e quantas moedas sobram mesmo", () => {
    expect(cards({ cost: 100, missing: 80 })[0]).toBe("Só este vídeo 4,99 € 100 moedas · sobram 20 moedas");
    expect(cards({ cost: 130, missing: 30 })[0]).toBe("Só este vídeo 1,99 € 40 moedas · com o seu saldo, chega · sobram 10 moedas");
    expect(cards({ cost: 40, missing: 40 })[0]).toBe("Só este vídeo 1,99 € 40 moedas");
  });
  it("sem vídeo em curso, mostra os quatro vídeos avulsos e depois os combos", () => {
    const c = cards({});
    expect(c.map((x) => x.split(" €")[0])).toEqual(["1 vídeo na minha foto 1,99", "1 vídeo na minha foto 3,00", "1 vídeo no trend 4,99", "1 vídeo num trend longo 5,99", "5 vídeos 21,99", "13 vídeos 54,99"]);
    expect(c[0]).toContain("Qualidade normal (720p)");
    expect(c[1]).toContain("Qualidade máxima (1080p)");
    expect(cards({ cost: 65, missing: 0 }).slice(0, 4)).toEqual(c.slice(0, 4)); // saldo já chega: os mesmos avulsos
  });
  it("se nenhum pacote chegar, di-lo; nunca «0 vídeos»", () => {
    const [only] = cards({ cost: 130, missing: 130 }, packs.slice(0, 3));
    expect(only).toContain("Não chega: este vídeo precisa de 130 moedas");
    expect(only).not.toMatch(/\d vídeos?|≈|sobram/);
  });
  it("sem a tabela de preços, a compra continua possível, em moedas", () => {
    expect(cards({}, packs, null)).toHaveLength(6);
    expect(cards({}, packs, null)[2]).toBe("100 moedas 4,99 € IVA incluído");
  });
  it("só o escolhido vem marcado e nenhum leva «MELHOR VALOR»", () => {
    const html = renderToStaticMarkup(createElement(PackOptions, { packs, lines, selected: "STARTER", need: {}, onSelect: () => undefined }));
    expect(html.match(/aria-checked="true"/g)).toHaveLength(1);
    expect(html).not.toMatch(/melhor valor/i);
  });
  it("a janela diz que é pagamento único e que as moedas não expiram", () => {
    const html = renderToStaticMarkup(createElement(PurchaseSheet, { options: {}, balance: 0, onClose: () => undefined }));
    expect(html).toContain("Paga uma vez. Sem mensalidade. As moedas não expiram.");
  });
});

describe("preço mostrado em cada vídeo", () => {
  it("o valor em euros é o que se paga mesmo por esse vídeo", () => {
    expect(text(priceTag(40, packs))).toBe("1,99 € · 40 moedas");
    expect(text(priceTag(65, packs))).toBe("3,00 € · 65 moedas");
    expect(text(priceTag(100, packs))).toBe("4,99 € · 100 moedas");
    expect(text(priceTag(130, packs))).toBe("5,99 € · 130 moedas");
  });
  it("sem pacote à medida, não inventa um preço por vídeo", () => {
    expect(text(priceTag(75, packs))).toBe("75 moedas · pacote desde 4,99 €");
    expect(priceTag(40, null)).toBe("40 moedas");
    expect(priceTag(null, packs)).toBe("");
  });
});

describe("qualidade «Normal»", () => {
  const prices = { MOTION_TRANSFER: 65, MOTION_TRANSFER_STD: 40 };
  it("oferece-se porque tem preço próprio, mais baixo: 1,99 €", () => {
    expect(normalIsCheaper(prices, packs)).toBe(true);
  });
  it("sem esse pacote pagava-se o mesmo que pela máxima: não se oferece", () => {
    expect(normalIsCheaper(prices, packs.filter((p) => p.code !== "NORMAL_1"))).toBe(false);
  });
  it("sem pacotes ou sem preços, não se oferece", () => {
    expect(normalIsCheaper(prices, null)).toBe(false);
    expect(normalIsCheaper({ MOTION_TRANSFER: 65 }, packs)).toBe(false);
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

describe("tabela de preços", () => {
  const grid = (list: typeof packs, prices: typeof lines) => text(renderToStaticMarkup(createElement(PackGrid, { packs: list, prices })));
  it("um só vídeo primeiro, combos depois", () => {
    const t = grid(packs, lines);
    expect(t).toContain("Só um vídeo 1 vídeo na minha foto 1,99 € Qualidade normal (720p) · 40 moedas");
    expect(t).toContain("1 vídeo na minha foto 3,00 € Qualidade máxima (1080p) · 65 moedas");
    expect(t).toContain("1 vídeo no trend 4,99 € Trends até 8 segundos · 100 moedas");
    expect(t).toContain("1 vídeo num trend longo 5,99 € Trends com mais de 8 segundos · 130 moedas");
    expect(t.indexOf("Combos")).toBeGreaterThan(t.indexOf("5,99 €"));
    expect(t).toContain("5 vídeos 21,99 € 500 moedas · ≈ 4,40 € por vídeo");
    expect(t).toContain("13 vídeos 54,99 € 1300 moedas · ≈ 4,23 € por vídeo");
    expect(packCountNote(lines)).toBe("Contamos vídeos «No vídeo do trend» até 8 segundos (100 moedas cada). Pode gastar as moedas em qualquer vídeo.");
  });
  it("com os pacotes antigos (site publicado antes do servidor) nada se parte", () => {
    const old = packs.filter((p) => ["STARTER", "PRO", "MAX"].includes(p.code));
    expect(splitPacks(old, lines).singles.map((p) => p.code)).toEqual(["STARTER"]);
    expect(grid(old, lines)).not.toMatch(/(^|\D)0 vídeos/);
  });
  it("sem a troca de personagem, conta o vídeo na própria foto", () => {
    const only = [{ jobType: "MOTION_TRANSFER", coins: 65 }];
    expect(packVideoCostOf(only)).toBe(65);
    expect(packCountNote(only)).toBeNull();
  });
});

describe("renúncia aos 14 dias", () => {
  it("é uma frase por cima do botão, sem caixa para marcar", () => {
    const html = renderToStaticMarkup(createElement(PurchaseSheet, { options: {}, balance: 0, onClose: () => undefined }));
    expect(html).not.toContain('type="checkbox"');
    // O pedido ao servidor diz que o cliente aceitou: a frase tem de estar sempre à vista, antes do botão.
    expect(html.indexOf("perde o direito de livre resolução de 14 dias")).toBeGreaterThan(0);
    expect(html.indexOf("perde o direito de livre resolução de 14 dias")).toBeLessThan(html.lastIndexOf("Pagar</button>"));
  });
});
