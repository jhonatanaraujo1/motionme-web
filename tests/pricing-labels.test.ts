import { describe, expect, it } from "vitest";
import { leftoverCoins, videosIn, videosLabel } from "@/lib/pricing";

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
