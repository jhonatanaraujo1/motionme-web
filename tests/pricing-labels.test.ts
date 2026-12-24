import { describe, expect, it } from "vitest";
import { coveringPack, leftoverCoins, videosIn, videosLabel } from "@/lib/pricing";

describe("pricing (apresentação)", () => {
  it("pluraliza vídeos em pt-PT", () => {
    expect(videosLabel(1)).toBe("1 vídeo");
    expect(videosLabel(0)).toBe("0 vídeos");
    expect(videosLabel(7)).toBe("7 vídeos");
  });
  it("calcula vídeos inteiros e as moedas que sobram", () => {
    expect(videosIn(100, 65)).toBe(1);
    expect(leftoverCoins(100, 65)).toBe(35);
    expect(leftoverCoins(130, 65)).toBe(0);
    expect(leftoverCoins(100, 0)).toBe(0);
  });
});

describe("pacote que cobre o vídeo", () => {
  const packs = [{ coins: 500, priceCents: 2199 }, { coins: 100, priceCents: 499 }, { coins: 1300, priceCents: 5499 }];
  it("escolhe o mais barato que chega", () => {
    expect(coveringPack(packs, 65)?.priceCents).toBe(499);
    expect(coveringPack(packs, 130)?.priceCents).toBe(2199);
  });
  it("sem pacote que chegue, devolve o maior; sem pacotes, null", () => {
    expect(coveringPack(packs, 5000)?.coins).toBe(1300);
    expect(coveringPack([], 10)).toBeNull();
  });
});
