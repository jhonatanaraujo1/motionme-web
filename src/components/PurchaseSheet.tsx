"use client";

import { useEffect, useState } from "react";
import { Alert } from "@/components/Fields";
import { Sheet } from "@/components/Sheet";
import { startCheckout } from "@/lib/ads";
import { checkout, getCoinPackages, getPricing } from "@/lib/api/endpoints";
import type { CoinPackage, PriceLine } from "@/lib/api/types";
import { messageFor } from "@/lib/errors";
import { formatEur } from "@/lib/format";
import { initialPack, missingFor, onlyThisVideoText, packsForVideo, packTexts, packVideoCostOf, PAY_ONCE_NOTE, type PurchaseNeed, singleVideoOf, splitPacks } from "@/lib/pricing";
import { onRadioKeys } from "@/lib/radio-keys";
import { isStripeCheckoutUrl } from "@/lib/safe-redirect";
import { countStep } from "@/lib/steps";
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
  const [lines, setLines] = useState<PriceLine[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => countStep("PACKS"), []);
  useEffect(() => {
    let live = true;
    // Os preços dos vídeos dizem que pacote é "um só vídeo". Se falharem, mostram-se os pacotes em moedas: a compra não para.
    Promise.all([getCoinPackages(), getPricing().catch(() => null)])
      .then(([list, prices]) => {
        if (!live) return;
        setLines(prices);
        setPacks(list);
        setSelected(initialPack(list, options, packVideoCostOf(prices))?.code ?? null);
      })
      .catch((e: unknown) => live && setLoadError(messageFor(e)));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const chosen = packs?.find((p) => p.code === selected) ?? null;

  async function pay() {
    if (!chosen || busy) return;
    setBusy(true);
    setError(null);
    try {
      // true = aceitou no botão: a frase da renúncia está sempre visível por cima dele (ver #waiver). Sem essa frase não se pode enviar true.
      const { url } = await checkout(chosen.code, true);
      if (!isStripeCheckoutUrl(url)) throw new Error("unexpected checkout url");
      writeSession(RETURN_PATH_KEY, window.location.pathname);
      writeSession(BALANCE_BEFORE_KEY, String(balance ?? 0));
      writeSession(PURCHASE_AT_KEY, nowMs());
      startCheckout(chosen.code, chosen.priceCents, chosen.currency);
      countStep("CHECKOUT");
      await options.beforeRedirect?.();
      window.location.assign(url);
    } catch (err) {
      setError(err instanceof Error && err.message === "unexpected checkout url" ? "Não foi possível abrir o pagamento. Tente de novo." : messageFor(err, "checkout"));
      setBusy(false);
    }
  }

  return (
    <Sheet title={options.missing && options.missing > 0 ? (balance ? "Falta saldo para este vídeo" : "Falta só pagar") : "Comprar"} onClose={onClose}>
      <p className="muted small">Preços finais, em euros, com IVA incluído. {PAY_ONCE_NOTE}</p>

      {!packs && !loadError && (
        <div className="packs compact" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skel" style={{ height: 72 }} />
          ))}
        </div>
      )}
      {loadError && <Alert kind="err">{loadError}</Alert>}

      {packs && <PackOptions packs={packs} lines={lines} selected={selected} need={options} onSelect={setSelected} />}

      <p className="small muted mt" id="methods">
        Pague com <strong>MB WAY</strong>, <strong>cartão</strong> ou <strong>Multibanco</strong>. Escolhe o método no passo seguinte, numa página segura do Stripe.
      </p>
      <p className="small tert">Multibanco: a referência é gerada e as moedas só chegam quando o pagamento for confirmado.</p>

      {/* Sempre à vista, mesmo nos ecrãs baixos do Instagram e do TikTok. A frase da renúncia não pode sair daqui: é ela que dá o «true» do pagamento. */}
      <div className="pay-bar">
        {error && <Alert kind="err">{error}</Alert>}
        <p className="small tert" id="waiver">
          Ao carregar em «Pagar», pede as moedas de imediato e perde o direito de livre resolução de 14 dias.
        </p>
        <button type="button" className="btn cta block" disabled={!chosen || busy} onClick={pay} aria-describedby="methods waiver">
          {busy ? "A processar…" : chosen ? `Pagar ${formatEur(chosen.priceCents)}` : "Pagar"}
        </button>
      </div>
    </Sheet>
  );
}

interface Option {
  pack: CoinPackage;
  title: string;
  detail: string;
}

/** Primeiro a compra de um só vídeo, depois os combos: quem só quer um vídeo nunca começa pelo preço grande. */
export function PackOptions({ packs, lines, selected, need, onSelect }: { packs: CoinPackage[]; lines: PriceLine[] | null; selected: string | null; need: PurchaseNeed; onSelect: (code: string) => void }) {
  const missing = missingFor(need);
  let singles: Option[];
  let combos: CoinPackage[];
  if (missing > 0) {
    const found = packsForVideo(packs, lines, missing);
    singles = found.only ? [{ pack: found.only, ...onlyThisVideoText(found.only, need) }] : [];
    combos = found.combos;
  } else {
    const split = splitPacks(packs, lines);
    singles = split.singles.map((pack) => ({ pack, ...(singleVideoOf(pack, lines) ?? packTexts(pack, null)) }));
    combos = split.combos;
  }
  const videoCost = need.cost ?? packVideoCostOf(lines);
  const option = ({ pack, title, detail }: Option) => (
    <button key={pack.code} type="button" role="radio" aria-checked={pack.code === selected} tabIndex={pack.code === selected ? 0 : -1} className="pack" onClick={() => onSelect(pack.code)}>
      <span className="vids">{title}</span>
      <span className="price">{formatEur(pack.priceCents)}</span>
      <span className="small muted">{detail}</span>
    </button>
  );
  return (
    <div className="packs compact" role="radiogroup" aria-label="O que quer comprar" onKeyDown={onRadioKeys}>
      {singles.map(option)}
      {combos.length > 0 && singles.length > 0 && <p className="small muted packs-label">Combos: cada vídeo sai mais barato</p>}
      {combos.map((pack) => option({ pack, ...packTexts(pack, videoCost) }))}
    </div>
  );
}
