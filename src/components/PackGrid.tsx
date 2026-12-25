"use client";

import { useApp } from "@/context/app";
import type { CoinPackage, PriceLine } from "@/lib/api/types";
import { formatEur } from "@/lib/format";
import { packCountNote, packTexts, packVideoCostOf, PAY_ONCE_NOTE } from "@/lib/pricing";

/**
 * Lista de pacotes (landing e /precos). Cada cartão é um botão: abre a compra com aquele pacote
 * (ou o login). Os números vêm do backend; aqui é só apresentação.
 */
export function PackGrid({ packs, prices }: { packs: CoinPackage[]; prices: PriceLine[] | null | undefined }) {
  const { status, openLogin, openPurchase } = useApp();
  const videoCost = packVideoCostOf(prices);
  const note = packCountNote(prices);
  const sorted = [...packs].sort((a, b) => a.coins - b.coins);
  return (
    <>
    <p className="small muted">{PAY_ONCE_NOTE}</p>
    {note && <p className="small muted">{note}</p>}
    <div className="packs wide">
      {sorted.map((p) => {
        const { title, detail } = packTexts(p, {}, videoCost);
        return (
          <button key={p.code} type="button" className="pack" onClick={() => (status === "authed" ? openPurchase({ packCode: p.code }) : openLogin())}>
            <span className="vids">{title}</span>
            <span className="small muted" style={{ display: "block" }}>
              {detail}
            </span>
            <span className="price" style={{ display: "block" }}>
              {formatEur(p.priceCents)}
            </span>
            <span className="small tert" style={{ display: "block" }}>
              IVA incluído · {status === "authed" ? "Comprar" : "Entrar para comprar"}
            </span>
          </button>
        );
      })}
    </div>
    </>
  );
}
