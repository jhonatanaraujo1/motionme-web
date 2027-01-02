"use client";

import { useSyncExternalStore } from "react";
import { LegalLayout } from "@/components/LegalLayout";
import { getCookieChoice, setCookieChoice, subscribeCookieChoice } from "@/lib/cookie-consent";

export default function Cookies() {
  const choice = useSyncExternalStore(subscribeCookieChoice, getCookieChoice, () => null);
  return (
    <LegalLayout title="Política de Cookies" updated="2 de janeiro de 2027">
      <h2>Cookies essenciais</h2>
      <p>
        Usamos um cookie essencial para manter a sua sessão iniciada (<code>mm_rt</code>). É necessário ao funcionamento, não é acessível por scripts e não tem finalidades de publicidade.
      </p>
      <p>
        Se chegar por um convite de um amigo, o código do convite fica guardado neste separador do browser até criar conta ou o fechar. Não é um cookie, não o identifica e não serve para publicidade.
      </p>
      <p>
        Para não perder o que escolheu ao criar conta ou ao pagar, a foto e o vídeo que escolher ficam guardados neste browser, no seu aparelho, e só os usamos durante 1 hora. São apagados quando cria o vídeo ou, passada essa hora, quando voltar a abrir a página de uma trend.
      </p>
      <h2>Cookies de publicidade (opcionais)</h2>
      <p>
        Se aceitar, o Meta Pixel (Meta Platforms) e o Google Ads (Google) registam visitas às páginas de venda, a criação de conta e a compra de moedas, com o valor. Servem para saber que anúncios trazem clientes. Não enviamos nome, email, telefone, NIF nem fotografias. Estas empresas podem tratar dados fora da União Europeia.
      </p>
      <p>
        Se aceitar, guardamos também, neste separador do browser e até o fechar, a etiqueta do link que o trouxe (por exemplo, a rede e o vídeo). Se criar conta, essa etiqueta fica na conta, para sabermos que publicações trazem clientes. A etiqueta não contém dados seus e é apagada com a conta.
      </p>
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
