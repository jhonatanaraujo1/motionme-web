import type { CoinPackage, PriceLine } from "@/lib/api/types";

/** Apenas apresentação: o backend é quem cobra e credita. */
export function baseCostOf(lines: PriceLine[] | null | undefined): number | null {
  return lines?.find((l) => l.jobType === "MOTION_TRANSFER")?.coins ?? null;
}

/** Quantos vídeos de `cost` moedas cabem num pacote. */
export function videosIn(coins: number, cost: number): number {
  return cost > 0 ? Math.floor(coins / cost) : 0;
}

/** Preço aproximado (cêntimos) de um vídeo de `cost` moedas comprado neste pacote. */
export function perVideoCents(pack: Pick<CoinPackage, "coins" | "priceCents">, cost: number): number {
  return pack.coins > 0 ? Math.round(pack.priceCents / (pack.coins / cost)) : 0;
}

/** Pacote de entrada (o mais barato): referência para "≈ X € por vídeo" quando não há saldo. */
export function entryPack(packs: CoinPackage[] | null | undefined): CoinPackage | null {
  if (!packs || packs.length === 0) return null;
  return [...packs].sort((a, b) => a.priceCents - b.priceCents)[0] ?? null;
}
