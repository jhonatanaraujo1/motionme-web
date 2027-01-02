import { existsSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { exampleFor, proofs } from "@/lib/examples";
import { priceParts, priceTag } from "@/lib/pricing";
import { choiceFromLink, readChoice, writeChoice } from "@/lib/trend-choice";

describe("a página abre com o preço que o anúncio promete", () => {
  it("anúncio do cantor («Desde 1,99 €»): a própria foto, na qualidade normal", () => {
    expect(choiceFromLink("?utm_source=instagram&utm_medium=anuncio&utm_campaign=arranque&utm_content=cantor")).toEqual({ mode: "photo", quality: "normal" });
  });
  it("anúncio do pontapé («5,99 €»): dentro do vídeo do trend", () => {
    expect(choiceFromLink("?utm_source=instagram&utm_content=pontape")?.mode).toBe("video");
  });
  it("links novos dizem o modo, e isso vale mais do que o nome do anúncio", () => {
    expect(choiceFromLink("?modo=foto")).toEqual({ mode: "photo", quality: "normal" });
    expect(choiceFromLink("?modo=video&utm_content=cantor")?.mode).toBe("video");
  });
  it("sem anúncio, ou com um valor estranho, não muda nada", () => {
    for (const q of ["", "?utm_content=outro", "?modo=FOTO2", "?utm_content=constructor", "?modo=__proto__"]) expect(choiceFromLink(q)).toBeNull();
  });
});

describe("a escolha aguenta a ida ao pagamento", () => {
  beforeEach(() => {
    const data = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("volta com o mesmo modo e a mesma qualidade (antes voltava na mais cara)", () => {
    expect(readChoice("cantor-e-o-rato")).toBeNull();
    writeChoice("cantor-e-o-rato", { mode: "photo", quality: "normal" });
    expect(readChoice("cantor-e-o-rato")).toEqual({ mode: "photo", quality: "normal" });
    expect(readChoice("pontape-de-bicicleta")).toBeNull();
  });
  it("quem tinha só o modo guardado continua na qualidade máxima", () => {
    sessionStorage.setItem("mm_mode_x", "photo");
    expect(readChoice("x")).toEqual({ mode: "photo", quality: "max" });
  });
});

describe("exemplos ao lado da trend", () => {
  it("os ficheiros existem; trends sem exemplo não inventam nenhum", () => {
    for (const [slug, mode] of [["cantor-e-o-rato", "photo"], ["pontape-de-bicicleta", "video"], ["detido-com-estilo", "video"]] as const) {
      const e = exampleFor(slug, mode)!;
      for (const f of [e.video, e.poster, e.trendPoster]) expect(existsSync(path.join(process.cwd(), "public", f))).toBe(true);
    }
    expect(exampleFor("onda-de-ombros", "video")).toBeNull();
  });
  it("nunca mostra um exemplo feito no outro modo: era vender um vídeo diferente", () => {
    expect(exampleFor("cantor-e-o-rato", "video")).toBeNull();
    expect(exampleFor("detido-com-estilo", "photo")).toBeNull();
  });
  it("na página inicial cada exemplo tem a sua foto e abre a trend no modo em que foi feito", () => {
    expect(proofs()).toHaveLength(3);
    for (const p of proofs()) {
      for (const f of [p.video, p.poster, ...(p.photo ? [p.photo] : [])]) expect(existsSync(path.join(process.cwd(), "public", f))).toBe(true);
      const choice = choiceFromLink(p.href.slice(p.href.indexOf("?")))!;
      expect(exampleFor(p.slug, choice.mode)).not.toBeNull();
    }
  });
});

describe("preço em duas linhas", () => {
  const packs = [
    { code: "A", name: "A", coins: 40, priceCents: 199, currency: "eur" },
    { code: "B", name: "B", coins: 500, priceCents: 2199, currency: "eur" },
  ];
  it("diz o mesmo que o preço numa linha só", () => {
    for (const coins of [40, 65, null]) expect(priceParts(coins, packs).join(" · ")).toBe(priceTag(coins, packs));
    expect(priceParts(40, packs)).toHaveLength(2);
    expect(priceParts(null, packs)).toEqual([]);
  });
});
