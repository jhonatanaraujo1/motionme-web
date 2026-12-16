import { describe, expect, it } from "vitest";
import { fitWithin, isAllowedName, MAX_EDGE, portraitCrop, sniffImage, validatePhotoFile } from "@/lib/image";
import { isDraftFresh } from "@/lib/photo-store";
import { baseCostOf, entryPack, perVideoCents, videosIn } from "@/lib/pricing";

const packs = [
  { code: "PRO", name: "Pro", coins: 500, priceCents: 2199, currency: "eur" },
  { code: "STARTER", name: "Starter", coins: 100, priceCents: 499, currency: "eur" },
  { code: "MAX", name: "Max", coins: 1300, priceCents: 5499, currency: "eur" },
];

describe("pacotes em vídeos e preço por vídeo", () => {
  it("vídeos por pacote (30 moedas/vídeo): 3 / 16 / 43", () => {
    expect(packs.map((p) => videosIn(p.coins, 30)).sort((a, b) => a - b)).toEqual([3, 16, 43]);
    expect(videosIn(100, 0)).toBe(0);
  });
  it("≈ euros por vídeo: 1,50 / 1,32 / 1,27", () => {
    expect(perVideoCents(packs[1]!, 30)).toBe(150);
    expect(perVideoCents(packs[0]!, 30)).toBe(132);
    expect(perVideoCents(packs[2]!, 30)).toBe(127);
  });
  it("pacote de entrada é o mais barato; custo base vem do /pricing", () => {
    expect(entryPack(packs)?.code).toBe("STARTER");
    expect(entryPack([])).toBeNull();
    expect(baseCostOf([{ jobType: "MOTION_TRANSFER", coins: 30 }])).toBe(30);
    expect(baseCostOf(null)).toBeNull();
  });
});

describe("foto no cliente", () => {
  it("lado longo ≤ 1600 px, nunca aumenta, mantém proporção", () => {
    expect(MAX_EDGE).toBe(1600);
    expect(fitWithin(4000, 3000)).toEqual({ w: 1600, h: 1200 });
    expect(fitWithin(3000, 4000)).toEqual({ w: 1200, h: 1600 });
    expect(fitWithin(800, 600)).toEqual({ w: 800, h: 600 });
  });
  it("valida tipo e tamanho", () => {
    expect(validatePhotoFile({ type: "image/jpeg", size: 1000 })).toBeNull();
    expect(validatePhotoFile({ type: "image/gif", size: 1000 })).toMatch(/Formato/);
    expect(validatePhotoFile({ type: "image/png", size: 31 * 1024 * 1024 })).toMatch(/30 MB/);
  });
  it("rascunho expira em 1 h e só vale para a mesma trend", () => {
    const now = 1_000_000_000;
    expect(isDraftFresh({ slug: "a", savedAt: now - 59 * 60_000 }, "a", now)).toBe(true);
    expect(isDraftFresh({ slug: "a", savedAt: now - 61 * 60_000 }, "a", now)).toBe(false);
    expect(isDraftFresh({ slug: "a", savedAt: now }, "b", now)).toBe(false);
    expect(isDraftFresh(undefined, "a", now)).toBe(false);
  });
});

describe("recorte 9:16 (Reels, TikTok, Facebook Reels)", () => {
  it("foto horizontal perde os lados, no centro", () => {
    expect(portraitCrop(1600, 900)).toEqual({ x: 547, y: 0, w: 506, h: 900 });
  });
  it("foto mais alta que 9:16 perde topo e fundo", () => {
    const c = portraitCrop(1000, 2400);
    expect(c.w).toBe(1000);
    expect(c.h).toBe(1778);
    expect(c.x).toBe(0);
  });
  it("foto ja 9:16 nao e recortada", () => {
    expect(portraitCrop(1080, 1920)).toEqual({ x: 0, y: 0, w: 1080, h: 1920 });
  });
});

describe("seguranca da foto no cliente", () => {
  const bytes = (...n: number[]) => Uint8Array.from(n);
  const png = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0x04, 0x38, 0, 0, 0x07, 0x80);
  it("reconhece PNG e le as dimensoes do cabecalho", () => {
    expect(sniffImage(png)).toEqual({ type: "png", width: 1080, height: 1920 });
  });
  it("reconhece JPEG e le as dimensoes do SOF", () => {
    const jpg = bytes(0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, 0x07, 0x80, 0x04, 0x38, 3, 1, 0x22, 0);
    expect(sniffImage(jpg)).toEqual({ type: "jpeg", height: 1920, width: 1080 });
  });
  it("reconhece HEIC e WebP", () => {
    expect(sniffImage(bytes(0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63, 0, 0))?.type).toBe("heic");
    expect(sniffImage(bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50))?.type).toBe("webp");
  });
  it("recusa o que nao e foto, mesmo com nome de foto", () => {
    expect(sniffImage(bytes(0x4d, 0x5a, 0x90, 0, 3, 0, 0, 0, 4, 0, 0, 0, 0xff, 0xff))).toBeNull(); // executavel
    expect(sniffImage(new TextEncoder().encode("<svg xmlns=\"http://www.w3.org/2000/svg\"><script>x</script></svg>"))).toBeNull();
    expect(sniffImage(bytes(0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0, 0, 0, 0))).toBeNull(); // pdf
    expect(sniffImage(bytes(0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0, 0, 0, 0, 0))).toBeNull(); // zip
  });
  it("nomes: so extensoes de foto, sem dupla extensao perigosa", () => {
    expect(isAllowedName("IMG_0001.HEIC")).toBe(true);
    expect(isAllowedName("foto")).toBe(true);
    expect(isAllowedName("foto.jpg.exe")).toBe(false);
    expect(isAllowedName("logo.svg")).toBe(false);
    expect(isAllowedName("relatorio.pdf")).toBe(false);
  });
});
