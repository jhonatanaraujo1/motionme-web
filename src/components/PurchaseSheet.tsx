"use client";

import { useEffect, useState } from "react";
import { Alert, Check } from "@/components/Fields";
import { Sheet } from "@/components/Sheet";
import { startCheckout } from "@/lib/ads";
import { checkout, getCoinPackages, getPricing } from "@/lib/api/endpoints";
import type { CoinPackage } from "@/lib/api/types";
import { messageFor } from "@/lib/errors";
import { formatEur } from "@/lib/format";
import { initialPack, packTexts, PAY_ONCE_NOTE, type PurchaseNeed } from "@/lib/pricing";
import { onRadioKeys } from "@/lib/radio-keys";
import { isStripeCheckoutUrl } from "@/lib/safe-redirect";
import { nowMs, writeSession } from "@/lib/storage";

/** `cost` = vídeo que o utilizador está a tentar gerar; `missing` = moedas em falta para ele. */
export interface PurchaseOptions extends PurchaseNeed {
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
        setSelected(initialPack(sorted, options)?.code ?? null);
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

  const chosen = packs?.find((p) => p.code === selected) ?? null;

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
      <p className="muted small">Preços finais, em euros, com IVA incluído. {PAY_ONCE_NOTE}</p>

      {!packs && !loadError && (
        <div className="packs compact" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skel" style={{ height: 72 }} />
          ))}
        </div>
      )}
      {loadError && <Alert kind="err">{loadError}</Alert>}

      {packs && <PackOptions packs={packs} selected={selected} need={options} baseCost={baseCost} onSelect={setSelected} />}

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

export function PackOptions({ packs, selected, need, baseCost, onSelect }: { packs: CoinPackage[]; selected: string | null; need: PurchaseNeed; baseCost: number | null; onSelect: (code: string) => void }) {
  return (
    <div className="packs compact" role="radiogroup" aria-label="Pacotes de moedas" onKeyDown={onRadioKeys}>
      {packs.map((p) => {
        const { title, detail } = packTexts(p, need, baseCost);
        return (
          <button key={p.code} type="button" role="radio" aria-checked={p.code === selected} tabIndex={p.code === selected ? 0 : -1} className="pack" onClick={() => onSelect(p.code)}>
            <span className="vids">{title}</span>
            <span className="price">{formatEur(p.priceCents)}</span>
            <span className="small muted">{detail}</span>
          </button>
        );
      })}
    </div>
  );
}
