"use client";

import { useEffect, useState } from "react";
import { Alert, Check } from "@/components/Fields";
import { Sheet } from "@/components/Sheet";
import { startCheckout } from "@/lib/ads";
import { checkout, getCoinPackages, getPricing } from "@/lib/api/endpoints";
import type { CoinPackage } from "@/lib/api/types";
import { messageFor } from "@/lib/errors";
import { coinsLabel, formatEur } from "@/lib/format";
import { coveringPack, leftoverCoins, perVideoCents, videosIn, videosLabel } from "@/lib/pricing";
import { onRadioKeys } from "@/lib/radio-keys";
import { isStripeCheckoutUrl } from "@/lib/safe-redirect";
import { nowMs, writeSession } from "@/lib/storage";

export interface PurchaseOptions {
  /** Moedas em falta para a ação em curso (só para o cabeçalho). */
  missing?: number;
  /** Custo do vídeo que o utilizador está a tentar gerar: os pacotes contam vídeos a este preço. */
  cost?: number;
  /** Pacote a pré-selecionar (ex.: o que o utilizador tocou na lista de preços). */
  packCode?: string;
  /** Chamado antes de sair para o Stripe (ex.: guardar a foto no dispositivo). */
  beforeRedirect?: () => Promise<void>;
}

export const RETURN_PATH_KEY = "mm_return_path";
export const BALANCE_BEFORE_KEY = "mm_balance_before";
export const PURCHASE_AT_KEY = "mm_purchase_at";

export function PurchaseSheet({ options, balance, onClose }: { options: PurchaseOptions; balance: number | null; onClose: () => void }) {
  const [packs, setPacks] = useState<CoinPackage[] | null>(null);
  const [baseCost, setBaseCost] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [waiver, setWaiver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    getCoinPackages()
      .then((list) => {
        if (!live) return;
        const sorted = [...list].sort((a, b) => a.coins - b.coins);
        setPacks(sorted);
        const usual = sorted.find((p) => p.code === "PRO") ?? sorted[Math.floor(sorted.length / 2)];
        // Nunca pré-selecionar um pacote que não cobre o que falta para o vídeo em curso.
        const covers = usual && options.missing && usual.coins < options.missing ? coveringPack(sorted, options.missing) : usual;
        setSelected((sorted.find((p) => p.code === options.packCode) ?? covers)?.code ?? null);
      })
      .catch((e: unknown) => live && setLoadError(messageFor(e)));
    getPricing()
      .then((lines) => live && setBaseCost(lines.find((l) => l.jobType === "MOTION_TRANSFER")?.coins ?? null))
      .catch(() => undefined);
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const videoCost = options.cost ?? baseCost;
  const chosen = packs?.find((p) => p.code === selected) ?? null;
  const bestCode = packs ? (packs.find((p) => p.code === "PRO") ?? packs[Math.floor(packs.length / 2)])?.code : null;

  async function pay() {
    if (!chosen || !waiver || busy) return;
    setBusy(true);
    setError(null);
    try {
      const { url } = await checkout(chosen.code, true);
      if (!isStripeCheckoutUrl(url)) throw new Error("unexpected checkout url");
      writeSession(RETURN_PATH_KEY, window.location.pathname);
      writeSession(BALANCE_BEFORE_KEY, String(balance ?? 0));
      writeSession(PURCHASE_AT_KEY, nowMs());
      startCheckout(chosen.code, chosen.priceCents, chosen.currency);
      await options.beforeRedirect?.();
      window.location.assign(url);
    } catch (err) {
      setError(err instanceof Error && err.message === "unexpected checkout url" ? "Não foi possível abrir o pagamento. Tente de novo." : messageFor(err, "checkout"));
      setBusy(false);
    }
  }

  return (
    <Sheet title={options.missing && options.missing > 0 ? "Falta saldo para este vídeo" : "Comprar moedas"} onClose={onClose}>
      <p className="muted small">Preços finais, em euros, com IVA incluído.</p>

      {!packs && !loadError && (
        <div className="packs compact" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skel" style={{ height: 72 }} />
          ))}
        </div>
      )}
      {loadError && <Alert kind="err">{loadError}</Alert>}

      {packs && (
        <div className="packs compact" role="radiogroup" aria-label="Pacotes de moedas" onKeyDown={onRadioKeys}>
          {packs.map((p) => {
            return (
              <button key={p.code} type="button" role="radio" aria-checked={p.code === selected} tabIndex={p.code === selected ? 0 : -1} className="pack" onClick={() => setSelected(p.code)}>
                {p.code === bestCode && <span className="best">MELHOR VALOR</span>}
                <span className="vids">{videoCost ? videosLabel(videosIn(p.coins, videoCost)) : coinsLabel(p.coins)}</span>
                <span className="price">{formatEur(p.priceCents)}</span>
                <span className="small muted">
                  {coinsLabel(p.coins)}
                  {videoCost ? ` · ≈ ${formatEur(perVideoCents(p, videoCost))} por vídeo` : " · IVA incluído"}
                  {videoCost && leftoverCoins(p.coins, videoCost) > 0 ? ` · sobram ${coinsLabel(leftoverCoins(p.coins, videoCost))}` : ""}
                </span>
                {options.missing && p.coins < options.missing ? <span className="small">Não chega para este vídeo</span> : null}
              </button>
            );
          })}
        </div>
      )}

      <p className="small muted mt" id="methods">
        Pague com <strong>MB WAY</strong>, <strong>cartão</strong> ou <strong>Multibanco</strong>. Escolhe o método no passo seguinte, numa página segura do Stripe.
      </p>
      <p className="small tert">Multibanco: a referência é gerada e as moedas só chegam quando o pagamento for confirmado.</p>

      <Check checked={waiver} onChange={setWaiver}>
        Quero as moedas já e perco o direito de livre resolução de 14 dias.
      </Check>
      {error && <Alert kind="err">{error}</Alert>}
      <button type="button" className="btn cta block" disabled={!chosen || !waiver || busy} onClick={pay} aria-describedby="methods">
        {busy ? "A processar…" : chosen ? `Pagar ${formatEur(chosen.priceCents)}` : "Pagar"}
      </button>
    </Sheet>
  );
}
