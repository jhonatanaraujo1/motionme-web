"use client";

import { useApp } from "@/context/app";
import type { CoinPackage, PriceLine } from "@/lib/api/types";
import { formatEur } from "@/lib/format";
import { packCountNote, packTexts, packVideoCostOf, PAY_ONCE_NOTE, singleVideoOf, splitPacks } from "@/lib/pricing";

/** Número par de cartões: duas colunas, para nenhum ficar sozinho numa linha. */
const gridClass = (n: number) => `packs wide${n % 2 === 0 ? " two" : ""}`;

/**
 * Preços (landing, /precos e /moedas): primeiro um só vídeo, depois os combos. Cada cartão é um botão: abre a compra com
 * aquele pacote (ou o login). Os números vêm do backend; aqui é só apresentação.
 */
export function PackGrid({ packs, prices }: { packs: CoinPackage[]; prices: PriceLine[] | null | undefined }) {
  const { status, openLogin, openPurchase } = useApp();
  const videoCost = packVideoCostOf(prices);
  const note = packCountNote(prices);
  const { singles, combos } = splitPacks(packs, prices);
  const card = (p: CoinPackage, { title, detail }: { title: string; detail: string }) => (
    <button key={p.code} type="button" className="pack" onClick={() => (status === "authed" ? openPurchase({ packCode: p.code }) : openLogin())}>
      <span className="vids">{title}</span>
      <span className="price" style={{ display: "block" }}>
        {formatEur(p.priceCents)}
      </span>
      <span className="small muted" style={{ display: "block" }}>
        {detail}
      </span>
      <span className="small tert" style={{ display: "block" }}>
        IVA incluído · {status === "authed" ? "Comprar" : "Entrar para comprar"}
      </span>
    </button>
  );
  return (
    <>
      <p className="small muted">{PAY_ONCE_NOTE}</p>
      {singles.length > 0 && (
        <>
          <h3 className="mt2">Só um vídeo</h3>
          <div className={gridClass(singles.length)}>{singles.map((p) => card(p, singleVideoOf(p, prices) ?? packTexts(p, null)))}</div>
        </>
      )}
      {combos.length > 0 && (
        <>
          {singles.length > 0 && <h3 className="mt2">Combos: cada vídeo sai mais barato</h3>}
          {note && <p className="small muted">{note}</p>}
          <div className={gridClass(combos.length)}>{combos.map((p) => card(p, packTexts(p, videoCost)))}</div>
        </>
      )}
    </>
  );
}
