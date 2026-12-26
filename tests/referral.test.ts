import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ledgerLabel } from "@/components/CoinHistory";
import { ReferralCard, ReferralDetails, ReferralTerms } from "@/components/Referral";
import { ApiError, fieldMessages, messageFor } from "@/lib/errors";
import { inviteFrom, inviteUrl, maskInvite, referralRules } from "@/lib/referral";

vi.mock("@/context/app", () => ({ useApp: () => ({ status: "authed", toast: () => undefined, openLogin: () => undefined }) }));

const offer = { coins: 40, minPurchaseCents: 599, maxFriends: 20 };
const view = { code: "ABCD2345", offer, friendsJoined: 5, friendsBought: 3, coinsEarned: 80, limitReached: false };
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/[\s\u00a0]+/g, " ").trim();
const screen = (over = {}) => renderToStaticMarkup(createElement(ReferralDetails, { view: { ...view, ...over } }));

describe("código do convite", () => {
  it("vai no link e volta igual", () => {
    const url = inviteUrl("https://exemplo.pt", "ABCD2345");
    expect(url).toBe("https://exemplo.pt/?convite=ABCD2345");
    expect(inviteFrom(new URL(url).search)).toBe("ABCD2345");
  });

  it("aceita o que as pessoas escrevem e ignora lixo do endereço", () => {
    expect(maskInvite(" abcd-2345 ")).toBe("ABCD2345");
    expect(inviteFrom("?convite=abcd%202345&fbclid=x")).toBe("ABCD2345");
    for (const bad of ["", "?convite=", "?convite=ABC", "?convite=%3Cscript%3E", "?outro=ABCD2345"]) expect(inviteFrom(bad)).toBeNull();
  });
});

describe("ecrã Indique e ganhe", () => {
  it("mostra o prémio, a compra mínima, o link, o código e os números", () => {
    const html = screen();
    const t = text(html);
    expect(t).toContain("40 moedas");
    expect(t).toContain("5,99 €");
    expect(html).toContain("/?convite=ABCD2345");
    expect(t).toContain("ABCD2345");
    expect(t).toMatch(/Criaram conta 5 Compra válida 3 Moedas ganhas 80/);
    expect(t).not.toContain("máximo de 20 amigos.");
  });

  it("avisa quem chegou ao máximo", () => {
    expect(text(screen({ limitReached: true }))).toContain("Já chegou ao máximo de 20 amigos.");
  });

  it("as regras dizem tudo o que pode tirar ou negar moedas, com os números do servidor", () => {
    const rules = referralRules({ coins: 10, minPurchaseCents: 1000, maxFriends: 7 }).join(" ").replace(/\u00a0/g, " ");
    for (const s of ["10 moedas", "10,00 €", "até 7 amigos", "uma vez", "contas novas", "devolvida ou contestada", "Não são dinheiro"]) expect(rules).toContain(s);
  });

  it("desligado (ou antes de se saber) não aparece na conta nem nos Termos", () => {
    expect(renderToStaticMarkup(createElement(ReferralCard))).toBe("");
    expect(renderToStaticMarkup(createElement(ReferralTerms))).toBe("");
  });
});

describe("histórico e erros", () => {
  it("o prémio e a sua retirada têm nome próprio", () => {
    expect(ledgerLabel("REFERRAL", 40)).toBe("Indique e ganhe");
    expect(ledgerLabel("REFERRAL", -40)).toBe("Indique e ganhe (devolução)");
    expect(ledgerLabel("PURCHASE", 170)).toBe("Compra de moedas");
    expect(ledgerLabel("GRANT", 520)).toBe("Moedas oferecidas");
  });

  it("um código errado diz o que fazer, no próprio campo", () => {
    const err = new ApiError(400, "INVALID_REFERRAL_CODE", "Unknown referral code");
    expect(fieldMessages(err).referralCode).toContain("deixe o campo vazio");
    expect(messageFor(err, "register")).toContain("código de convite");
    expect(messageFor(new ApiError(400, "REFERRAL_NOT_AVAILABLE"))).toContain("não está disponível");
  });
});
