const eur = new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" });
const dateFmt = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "short", year: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const intFmt = new Intl.NumberFormat("pt-PT");

/** 499 -> "4,99 €". Os valores vêm do backend em cêntimos, IVA incluído. */
export function formatEur(cents: number): string {
  return eur.format(cents / 100);
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : dateFmt.format(d);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : dateTimeFmt.format(d);
}

export function formatInt(n: number): string {
  return intFmt.format(n);
}

/** "1 moeda" / "30 moedas" */
export function coinsLabel(n: number): string {
  return `${formatInt(n)} ${Math.abs(n) === 1 ? "moeda" : "moedas"}`;
}

/** Dias inteiros (arredondados para cima) até à data; negativo se já passou. */
export function daysUntil(iso: string, now: number = Date.now()): number {
  return Math.ceil((new Date(iso).getTime() - now) / 86_400_000);
}
