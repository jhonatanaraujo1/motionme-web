"use client";

import { useSyncExternalStore } from "react";
import { LegalLayout } from "@/components/LegalLayout";
import { getCookieChoice, setCookieChoice, subscribeCookieChoice } from "@/lib/cookie-consent";

export default function Cookies() {
  const choice = useSyncExternalStore(subscribeCookieChoice, getCookieChoice, () => null);
  return (
    <LegalLayout title="Política de Cookies" updated="15 de dezembro de 2026">
      <h2>Cookies essenciais</h2>
      <p>
        Usamos um cookie essencial para manter a sua sessão iniciada (<code>mm_rt</code>). É necessário ao funcionamento, não é acessível por scripts e não tem finalidades de publicidade.
      </p>
      <h2>Cookies de medição</h2>
      <p>Neste momento não usamos cookies de medição nem de publicidade. Se um dia os usarmos, só serão ativados depois de aceitar.</p>
      <h2>A sua escolha</h2>
      <p>
        Escolha atual: <strong>{choice === "all" ? "aceitou a medição" : choice === "essential" ? "só essenciais" : "ainda sem escolha"}</strong>.
      </p>
      <div style={{ display: "flex", gap: 8, marginTop: 16, flexWrap: "wrap" }}>
        <button type="button" className="btn sec" onClick={() => setCookieChoice("essential")}>
          Recusar medição
        </button>
        <button type="button" className="btn sec" onClick={() => setCookieChoice("all")}>
          Aceitar medição
        </button>
      </div>
    </LegalLayout>
  );
}
