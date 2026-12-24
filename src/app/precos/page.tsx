"use client";

import Link from "next/link";
import { Alert } from "@/components/Fields";
import { useApp } from "@/context/app";
import { getCoinPackages, getPricing } from "@/lib/api/endpoints";
import { messageFor } from "@/lib/errors";
import { PackGrid } from "@/components/PackGrid";
import { trendCostOf, baseCostOf } from "@/lib/pricing";
import { useResource } from "@/lib/use-resource";

export default function PricesPage() {
  const { status, openLogin, openPurchase } = useApp();
  const packs = useResource(() => getCoinPackages(), []);
  const pricing = useResource(() => getPricing(), []);
  const base = baseCostOf(pricing.data);

  return (
    <div className="wrap" style={{ maxWidth: 860 }}>
      <section className="hero">
        <h1>Preços</h1>
        <p className="muted">Compra moedas em euros, IVA incluído. Cada vídeo mostra o custo em moedas antes de gerar. Se falhar, devolvemos as moedas.</p>
      </section>

      {packs.error != null && <Alert kind="err">{messageFor(packs.error)}</Alert>}
      {packs.data && (
        <PackGrid packs={packs.data} baseCost={base} trendCost={trendCostOf(pricing.data)} />
      )}
      {packs.data && (
        <p className="mt2">
          <button type="button" className="btn cta" onClick={() => (status === "authed" ? openPurchase() : openLogin())}>
            {status === "authed" ? "Comprar moedas" : "Entrar para comprar"}
          </button>
        </p>
      )}
      <p className="small muted mt2">
        Pagamento por MB WAY, cartão ou Multibanco. Ao comprar, aceita receber as moedas de imediato e perde o direito de livre resolução de 14 dias. Reembolsos: pedido por email, analisado em até 5 dias úteis e só concluído depois de confirmado no Stripe. Veja os <Link href="/termos">Termos</Link>.
      </p>
    </div>
  );
}
