"use client";

import { useApp } from "@/context/app";
import type { CoinPackage } from "@/lib/api/types";
import { coinsLabel, formatEur } from "@/lib/format";
import { leftoverCoins, PAY_ONCE_NOTE, perVideoCents, videosIn, videosLabel } from "@/lib/pricing";

/**
 * Lista de pacotes (landing e /precos). Cada cartão é um botão: abre a compra com aquele pacote
 * (ou o login). Os números vêm do backend; aqui é só apresentação.
 */
export function PackGrid({ packs, baseCost, trendCost }: { packs: CoinPackage[]; baseCost: number | null; trendCost?: number | null }) {
  const { status, openLogin, openPurchase } = useApp();
  const sorted = [...packs].sort((a, b) => a.coins - b.coins);
  return (
    <>
    <p className="small muted">{PAY_ONCE_NOTE}</p>
    {baseCost && trendCost && trendCost > baseCost ? (
      <p className="small muted">
        Contagem para um vídeo na sua foto ({coinsLabel(baseCost)}). No vídeo do trend, escolhendo a pessoa, custa {coinsLabel(trendCost)}.
      </p>
    ) : null}
    <div className="packs wide">
      {sorted.map((p) => {
        const left = baseCost ? leftoverCoins(p.coins, baseCost) : 0;
        return (
          <button key={p.code} type="button" className="pack" onClick={() => (status === "authed" ? openPurchase({ packCode: p.code }) : openLogin())}>
            <span className="vids">{baseCost ? videosLabel(videosIn(p.coins, baseCost)) : coinsLabel(p.coins)}</span>
            <span className="small muted" style={{ display: "block" }}>
              {coinsLabel(p.coins)}
              {baseCost ? ` · ≈ ${formatEur(perVideoCents(p, baseCost))} por vídeo` : ""}
            </span>
            {left > 0 && (
              <span className="small tert" style={{ display: "block" }}>
                Sobram {coinsLabel(left)} para o próximo
              </span>
            )}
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
