"use client";

import Link from "next/link";
import { Alert } from "@/components/Fields";
import { LedgerSection, PaymentsSection } from "@/components/CoinHistory";
import { useApp } from "@/context/app";
import { getCoinPackages, getPricing } from "@/lib/api/endpoints";
import { messageFor } from "@/lib/errors";
import { coinsLabel, formatEur } from "@/lib/format";
import { trendCostOf, baseCostOf, PAY_ONCE_NOTE, perVideoCents, videosIn } from "@/lib/pricing";
import { useResource } from "@/lib/use-resource";

/** Moedas: saldo, tabela de preços (comprar) e histórico de compras. Os pagamentos reais só entram pelo webhook do Stripe. */
export default function CoinsPage() {
  const { status, balance, openLogin, openPurchase } = useApp();
  const packs = useResource(() => getCoinPackages(), []);
  const pricing = useResource(() => getPricing(), []);
  const base = baseCostOf(pricing.data);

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
      <p className="muted small">Euros, IVA incluído. Cada vídeo mostra o custo em moedas antes de gerar. Se falhar, devolvemos as moedas. {PAY_ONCE_NOTE}</p>
      {packs.error != null && <Alert kind="err">{messageFor(packs.error)}</Alert>}
      {base && (trendCostOf(pricing.data) ?? 0) > base && (
        <p className="muted small">
          Contagem para um vídeo na sua foto ({coinsLabel(base)}). No vídeo do trend, escolhendo a pessoa, custa {coinsLabel(trendCostOf(pricing.data) ?? 0)}.
        </p>
      )}
      {packs.data && (
        <div className="packs wide mt">
          {[...packs.data]
            .sort((a, b) => a.coins - b.coins)
            .map((p) => (
              <div key={p.code} className="pack" style={{ cursor: "default" }}>
                <div className="vids">{base ? `${videosIn(p.coins, base)} vídeos` : coinsLabel(p.coins)}</div>
                <div className="small muted">
                  {coinsLabel(p.coins)}
                  {base ? ` · ≈ ${formatEur(perVideoCents(p, base))} por vídeo` : ""}
                </div>
                <div className="price">{formatEur(p.priceCents)}</div>
                <div className="small tert">IVA incluído</div>
              </div>
            ))}
        </div>
      )}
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
