"use client";

import Link from "next/link";
import { Alert } from "@/components/Fields";
import { LedgerSection, PaymentsSection } from "@/components/CoinHistory";
import { useApp } from "@/context/app";
import { getCoinPackages, getPricing } from "@/lib/api/endpoints";
import { messageFor } from "@/lib/errors";
import { PackGrid } from "@/components/PackGrid";
import { coinsLabel } from "@/lib/format";
import { useResource } from "@/lib/use-resource";

/** Moedas: saldo, tabela de preços (comprar) e histórico de compras. Os pagamentos reais só entram pelo webhook do Stripe. */
export default function CoinsPage() {
  const { status, balance, openLogin, openPurchase } = useApp();
  const packs = useResource(() => getCoinPackages(), []);
  const pricing = useResource(() => getPricing(), []);

  if (status === "anon") {
    return (
      <div className="narrow">
        <div className="empty">
          <h3>Entre para ver as suas moedas</h3>
          <button type="button" className="btn cta" onClick={openLogin}>
            Entrar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="wrap" style={{ maxWidth: 860 }}>
      <h1 className="mt2">Moedas</h1>
      <p className="mt">
        Saldo: <strong>{balance === null ? "…" : coinsLabel(balance)}</strong>
      </p>

      <h2 className="mt2" style={{ fontSize: 22 }}>
        Preços
      </h2>
      <p className="muted small">Euros, IVA incluído. Cada vídeo mostra o custo em moedas antes de gerar. Se falhar, devolvemos as moedas.</p>
      {packs.error != null && <Alert kind="err">{messageFor(packs.error)}</Alert>}
      {packs.data && <PackGrid packs={packs.data} prices={pricing.data} />}
      <p className="mt">
        <button type="button" className="btn cta" onClick={() => openPurchase()}>
          Comprar moedas
        </button>
      </p>
      <p className="small muted mt">
        Pagamento por MB WAY, cartão ou Multibanco. Ao comprar, aceita receber as moedas de imediato e perde o direito de livre resolução de 14 dias. Reembolsos: pedido por email, analisado em até 5 dias úteis e só concluído depois de confirmado no Stripe. Veja os <Link href="/termos">Termos</Link>.
      </p>

      <PaymentsSection />
      <LedgerSection />
    </div>
  );
}
