import type { ReferralOffer } from "@/lib/api/types";
import { coinsLabel, formatEur } from "@/lib/format";

/** Chave (sessionStorage) com o código do convite que trouxe a visita. É um código aleatório, não identifica ninguém. */
export const INVITE_KEY = "mm_invite";

/** Código como o servidor o guarda: maiúsculas, sem espaços nem hífenes. Serve também de máscara do campo. */
export const maskInvite = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);

/** Código de um link `?convite=XXXXXXXX`; null se não vier ou não tiver a forma certa (nunca se guarda lixo do endereço). */
export function inviteFrom(search: string): string | null {
  const code = maskInvite(new URLSearchParams(search).get("convite") ?? "");
  return code.length === 8 ? code : null;
}

export const inviteUrl = (origin: string, code: string) => `${origin}/?convite=${encodeURIComponent(code)}`;

/** Quem chega por um convite tem de saber que a outra pessoa ganha com isso. */
export const inviteText = (o: ReferralOffer) =>
  `Quem o convidou ganha ${coinsLabel(o.coins)} se fizer uma compra de ${formatEur(o.minPurchaseCents)} ou mais. Não fica a saber quem é nem o que comprou.`;

/** Regras do programa. Uma só lista para o ecrã e para os Termos, com os números que o servidor aplica. */
export function referralRules(o: ReferralOffer): string[] {
  const coins = coinsLabel(o.coins);
  return [
    `Ganha ${coins} quando um amigo cria conta com o seu convite e faz uma compra paga de ${formatEur(o.minPurchaseCents)} ou mais.`,
    `Cada amigo conta uma vez, até ${o.maxFriends} amigos por pessoa.`,
    "Só contam contas novas e de outras pessoas. Não contam contas suas, contas repetidas, emails temporários nem muitas contas criadas na mesma ligação à internet.",
    `Se a compra do amigo for devolvida ou contestada, as ${coins} são retiradas e esse amigo deixa de contar.`,
    "As moedas são só para quem convida. Não são dinheiro e não se transferem.",
  ];
}
