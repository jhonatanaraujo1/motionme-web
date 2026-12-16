import { readPref, writePref } from "@/lib/storage";

/**
 * Consentimento de cookies. Hoje o site só usa cookies ESSENCIAIS (sessão httpOnly) e nenhum analytics.
 * Qualquer ferramenta de medição futura TEM de ser carregada só se analyticsAllowed() for true.
 */
export type CookieChoice = "all" | "essential";
const KEY = "mm_cookie_consent_v1";
const EVENT = "mm:cookie-consent";

export function getCookieChoice(): CookieChoice | null {
  const v = readPref(KEY);
  return v === "all" || v === "essential" ? v : null;
}

export function setCookieChoice(choice: CookieChoice | null): void {
  writePref(KEY, choice ?? "");
  window.dispatchEvent(new Event(EVENT));
}

export function analyticsAllowed(): boolean {
  return getCookieChoice() === "all";
}

export function subscribeCookieChoice(cb: () => void): () => void {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export const COOKIE_PREFS_EVENT = "mm:cookie-prefs";
