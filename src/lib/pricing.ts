import type { CoinPackage, PriceLine, TemplateView } from "@/lib/api/types";
import { coinsLabel, formatEur } from "@/lib/format";

/** Verdade no backend: checkout de pagamento único e moedas sem data de validade (o email de compra diz o mesmo). */
export const PAY_ONCE_NOTE = "Paga uma vez. Sem mensalidade. As moedas não expiram.";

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

/** Vídeo no vídeo do trend, escolhendo a pessoa: custa mais do que o vídeo na própria foto. */
export function trendCostOf(lines: PriceLine[] | null | undefined): number | null {
  return lines?.find((l) => l.jobType === "CHARACTER_REPLACE")?.coins ?? null;
}

/** O mesmo, nas trends com mais de 8 segundos. */
export function longTrendCostOf(lines: PriceLine[] | null | undefined): number | null {
  return lines?.find((l) => l.jobType === "CHARACTER_REPLACE_LONG")?.coins ?? null;
}

/** O vídeo com que se contam os pacotes: o recomendado ("No vídeo do trend"); sem ele, o vídeo na própria foto. */
export function packVideoCostOf(lines: PriceLine[] | null | undefined): number | null {
  return trendCostOf(lines) ?? baseCostOf(lines);
}

/** Diz que vídeo é que os pacotes contam. null = só há um preço, nada a explicar. */
export function packCountNote(lines: PriceLine[] | null | undefined): string | null {
  const trend = trendCostOf(lines);
  const base = baseCostOf(lines);
  if (!trend || !base) return null;
  const long = longTrendCostOf(lines);
  const upTo = long && long > trend ? ", até 8 segundos" : "";
  const longer = upTo ? ` As trends mais longas custam ${coinsLabel(long ?? 0)}.` : "";
  return `Contagem com «No vídeo do trend»${upTo} (${coinsLabel(trend)} por vídeo).${longer} «Na minha foto», em qualidade máxima, custa ${coinsLabel(base)}.`;
}

/** Moedas do modo "No vídeo do trend". Depende da trend (pessoas marcadas e duração), nunca da opção que está tocada no ecrã. */
export function trendModeCost(prices: Record<string, number>, trend: Pick<TemplateView, "people" | "pickCoins"> | null | undefined): number | null {
  if (!trend?.people?.length) return prices.PERSON_SWAP ?? null;
  return trend.pickCoins ?? prices.CHARACTER_REPLACE ?? null;
}

/** Pacote mais barato que chega para `need` moedas; se nenhum chegar, o maior. */
export function coveringPack<P extends Pick<CoinPackage, "coins" | "priceCents">>(packs: P[] | null | undefined, need: number): P | null {
  if (!packs || packs.length === 0) return null;
  const sorted = [...packs].sort((a, b) => a.priceCents - b.priceCents);
  return sorted.find((p) => p.coins >= need) ?? sorted[sorted.length - 1] ?? null;
}

/** "1 vídeo" / "7 vídeos" (pt-PT: só o 1 é singular). */
export function videosLabel(n: number): string {
  return `${n} ${n === 1 ? "vídeo" : "vídeos"}`;
}

/** Moedas que sobram depois de gastar `cost` em vídeos inteiros; guardam-se para o próximo. */
export function leftoverCoins(coins: number, cost: number): number {
  return cost > 0 ? coins - videosIn(coins, cost) * cost : 0;
}

/** O vídeo em curso na compra: quanto custa e quantas moedas faltam (descontado o saldo). */
export interface PurchaseNeed {
  cost?: number;
  missing?: number;
}

/** Pacote com que a compra abre: o que a pessoa tocou; senão o mais barato que chega para o vídeo; sem vídeo, o mais barato. */
export function initialPack<P extends Pick<CoinPackage, "code" | "coins" | "priceCents">>(packs: P[], need: PurchaseNeed & { packCode?: string }): P | null {
  return packs.find((p) => p.code === need.packCode) ?? coveringPack(packs, need.missing ?? need.cost ?? 0);
}

/** Textos de um pacote na janela de compra. `baseCost` (o vídeo recomendado) só conta vídeos quando não há um vídeo em curso. */
export function packTexts(pack: Pick<CoinPackage, "coins" | "priceCents">, need: PurchaseNeed, baseCost: number | null): { title: string; detail: string } {
  const coins = coinsLabel(pack.coins);
  if (need.cost && pack.coins < (need.missing ?? need.cost)) {
    return { title: coins, detail: `Não chega: este vídeo precisa de ${coinsLabel(need.cost)}` };
  }
  const cost = need.cost ?? baseCost;
  if (!cost || videosIn(pack.coins, cost) === 0) {
    // Sozinho o pacote não dá um vídeo inteiro, mas com o saldo pode dar: nunca se mostra "0 vídeos" nem um preço por vídeo.
    return { title: coins, detail: need.missing ? "Com o seu saldo, chega para este vídeo" : "IVA incluído" };
  }
  const left = leftoverCoins(pack.coins, cost);
  return {
    title: videosLabel(videosIn(pack.coins, cost)),
    detail: `${coins} · ≈ ${formatEur(perVideoCents(pack, cost))} por vídeo${left > 0 ? ` · sobram ${coinsLabel(left)}` : ""}`,
  };
}
