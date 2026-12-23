"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { COOKIE_PREFS_EVENT, getCookieChoice, setCookieChoice, subscribeCookieChoice } from "@/lib/cookie-consent";

/** "Recusar" tem exatamente o mesmo peso visual que "Aceitar". Nada de medição antes de consentir. */
export function CookieBanner() {
  const choice = useSyncExternalStore(subscribeCookieChoice, getCookieChoice, () => "ssr" as const);
  const [reopened, setReopened] = useState(false);

  useEffect(() => {
    const open = () => setReopened(true);
    window.addEventListener(COOKIE_PREFS_EVENT, open);
    return () => window.removeEventListener(COOKIE_PREFS_EVENT, open);
  }, []);

  if (choice === "ssr" || (choice !== null && !reopened)) return null;

  const pick = (c: "all" | "essential") => {
    setCookieChoice(c);
    setReopened(false);
  };
  return (
    <div className="cookie" role="region" aria-label="Cookies">
      <span>
        Cookies essenciais. Medição e publicidade só se aceitar.
      </span>
      <span className="btns">
        <button type="button" className="btn sec sm" onClick={() => pick("essential")}>
          Recusar
        </button>
        <button type="button" className="btn sec sm" onClick={() => pick("all")}>
          Aceitar
        </button>
      </span>
    </div>
  );
}
