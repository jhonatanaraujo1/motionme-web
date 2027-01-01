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

/** Diz que vídeo é que os combos contam. null = só há um preço, nada a explicar. */
export function packCountNote(lines: PriceLine[] | null | undefined): string | null {
  const trend = trendCostOf(lines);
  if (!trend || !baseCostOf(lines)) return null;
  const long = longTrendCostOf(lines);
  return `Contamos vídeos «No vídeo do trend»${long && long > trend ? " até 8 segundos" : ""} (${coinsLabel(trend)} cada). Pode gastar as moedas em qualquer vídeo.`;
}

/** Compra de um só vídeo: o pacote que dá exatamente as moedas de um tipo de vídeo. null = é um combo. */
export function singleVideoOf(pack: Pick<CoinPackage, "coins">, lines: PriceLine[] | null | undefined): { title: string; detail: string } | null {
  const coins = coinsLabel(pack.coins);
  const trend = trendCostOf(lines);
  const long = longTrendCostOf(lines);
  if (pack.coins === trend) return { title: "1 vídeo no trend", detail: long && long > trend ? `Trends até 8 segundos · ${coins}` : coins };
  if (pack.coins === long) return { title: "1 vídeo num trend longo", detail: `Trends com mais de 8 segundos · ${coins}` };
  if (pack.coins === baseCostOf(lines)) return { title: "1 vídeo na minha foto", detail: `Qualidade máxima (1080p) · ${coins}` };
  if (pack.coins === lines?.find((l) => l.jobType === "MOTION_TRANSFER_STD")?.coins) return { title: "1 vídeo na minha foto", detail: `Qualidade normal (720p) · ${coins}` };
  return null;
}

/** Separa a compra de um só vídeo dos combos, cada grupo do mais barato para o mais caro. */
export function splitPacks<P extends Pick<CoinPackage, "coins" | "priceCents">>(packs: P[], lines: PriceLine[] | null | undefined): { singles: P[]; combos: P[] } {
  const sorted = [...packs].sort((a, b) => a.priceCents - b.priceCents);
  return { singles: sorted.filter((p) => singleVideoOf(p, lines)), combos: sorted.filter((p) => !singleVideoOf(p, lines)) };
}

/** "Normal" só se oferece quando fica mesmo mais barato do que a qualidade máxima: pelo mesmo dinheiro ninguém escolhe a pior. */
export function normalIsCheaper(prices: Record<string, number>, packs: CoinPackage[] | null | undefined): boolean {
  if (prices.MOTION_TRANSFER_STD == null || prices.MOTION_TRANSFER == null) return false;
  const normal = coveringPack(packs, prices.MOTION_TRANSFER_STD);
  const max = coveringPack(packs, prices.MOTION_TRANSFER);
  return normal !== null && max !== null && normal.priceCents < max.priceCents;
}

/** O que comprar para o vídeo em curso: primeiro o mais barato que chega (só este vídeo), depois os combos. */
export function packsForVideo<P extends Pick<CoinPackage, "code" | "coins" | "priceCents">>(packs: P[], lines: PriceLine[] | null | undefined, missing: number): { only: P | null; combos: P[] } {
  const only = coveringPack(packs, missing);
  return { only, combos: splitPacks(packs, lines).combos.filter((p) => p.code !== only?.code && p.coins >= missing) };
}

/** Preço de um vídeo: euros primeiro, e só quando esse valor se pode mesmo pagar por um vídeo; senão, o pacote mais barato que chega. */
export function priceTag(coins: number | null | undefined, packs: CoinPackage[] | null | undefined): string {
  return priceParts(coins, packs).join(" · ");
}

/** As duas partes do preço, para as escrever em linhas separadas: a que mais conta primeiro. */
export function priceParts(coins: number | null | undefined, packs: CoinPackage[] | null | undefined): string[] {
  if (coins == null) return [];
  const pack = coveringPack(packs, coins);
  if (!pack) return [coinsLabel(coins)];
  return pack.coins === coins ? [formatEur(pack.priceCents), coinsLabel(coins)] : [coinsLabel(coins), `pacote desde ${formatEur(pack.priceCents)}`];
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

/** Moedas que faltam para o vídeo em curso; 0 = não há vídeo em curso, ou o saldo já chega. */
export function missingFor(need: PurchaseNeed): number {
  return need.missing ?? need.cost ?? 0;
}

/** Pacote com que a compra abre: o que a pessoa tocou; senão o mais barato que chega para o vídeo; sem vídeo, o do vídeo recomendado. */
export function initialPack<P extends Pick<CoinPackage, "code" | "coins" | "priceCents">>(packs: P[], need: PurchaseNeed & { packCode?: string }, recommendedCost: number | null = null): P | null {
  return packs.find((p) => p.code === need.packCode) ?? coveringPack(packs, missingFor(need) || recommendedCost || 0);
}

/** Texto da compra "só este vídeo": conta com o saldo, por isso as moedas que sobram são as compradas menos as que faltavam. */
export function onlyThisVideoText(pack: Pick<CoinPackage, "coins">, need: PurchaseNeed): { title: string; detail: string } {
  const missing = missingFor(need);
  if (pack.coins < missing) return { title: coinsLabel(pack.coins), detail: `Não chega: este vídeo precisa de ${coinsLabel(need.cost ?? missing)}` };
  const left = pack.coins - missing;
  const withBalance = need.cost !== undefined && pack.coins < need.cost ? " · com o seu saldo, chega" : "";
  return { title: "Só este vídeo", detail: `${coinsLabel(pack.coins)}${withBalance}${left > 0 ? ` · sobram ${coinsLabel(left)}` : ""}` };
}

/** Textos de um combo: quantos vídeos de `cost` moedas dá e a quanto sai cada um. */
export function packTexts(pack: Pick<CoinPackage, "coins" | "priceCents">, cost: number | null): { title: string; detail: string } {
  const coins = coinsLabel(pack.coins);
  // Sem preço por vídeo, ou se o pacote não dá um vídeo inteiro: nunca se mostra "0 vídeos" nem um preço por vídeo.
  if (!cost || videosIn(pack.coins, cost) === 0) return { title: coins, detail: "IVA incluído" };
  const left = leftoverCoins(pack.coins, cost);
  return {
    title: videosLabel(videosIn(pack.coins, cost)),
    detail: `${coins} · ≈ ${formatEur(perVideoCents(pack, cost))} por vídeo${left > 0 ? ` · sobram ${coinsLabel(left)}` : ""}`,
  };
}
