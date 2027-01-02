"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AccountMenu } from "@/components/AccountMenu";
import { BrandMark } from "@/components/BrandMark";
import { useApp } from "@/context/app";
import { coinsLabel } from "@/lib/format";
import { site } from "@/lib/site";

const icons = {
  home: <path d="M4 11l8-7 8 7v9a1 1 0 01-1 1h-4v-6H9v6H5a1 1 0 01-1-1z" />,
  videos: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="M10 9l5 3-5 3z" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1-4 4-6 8-6s7 2 8 6" />
    </>
  ),
};

function Icon({ d }: { d: keyof typeof icons }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      {icons[d]}
    </svg>
  );
}

/** Num telemóvel não cabe tudo: fica o número ao lado da moeda. A leitura em voz alta diz sempre «moedas» (aria-label). */
function Coins({ label }: { label: string }) {
  const cut = label.lastIndexOf(" ");
  return (
    <span>
      {label.slice(0, cut)}
      <span className="pill-word">{label.slice(cut)}</span>
    </span>
  );
}

export function Header() {
  const { status, balance, pendingPayment, openPurchase, openLogin } = useApp();
  const path = usePathname();
  const curVal = (href: string) => (href === "/" ? (path === "/" || path.startsWith("/t/") ? "page" : undefined) : path.startsWith(href) ? "page" : undefined);

  return (
    <>
      <header className="site-header">
        <div className="wrap bar">
          <Link className="logo" href="/" aria-label={`${site.name}, página inicial`}>
            <BrandMark />
            {site.name}
          </Link>
          <nav className="top" aria-label="Principal">
            <Link href="/" aria-current={curVal("/")}>
              Trends
            </Link>
            <Link href="/videos" aria-current={curVal("/videos")}>
              Os meus vídeos
            </Link>
            <Link href="/precos" aria-current={curVal("/precos")}>
              Preços
            </Link>
            {status === "authed" && (
              <Link href="/conta" aria-current={curVal("/conta")}>
                Conta
              </Link>
            )}
          </nav>
          <span className="sp" />
          {status === "authed" ? (
          <>
            <button type="button" className={`pill${pendingPayment ? " pending" : ""}`} onClick={() => openPurchase()} aria-label={`Saldo: ${balance === null ? "a carregar" : coinsLabel(balance)}. Comprar moedas`}>
              <span className="dot" aria-hidden="true" />
              {balance === null ? "…" : <Coins label={coinsLabel(balance)} />}
              {pendingPayment && (
                <>
                  <span className="small tert hide-m">a aguardar pagamento</span>
                  <span className="small tert only-m">pendente</span>
                </>
              )}
            </button>
            <AccountMenu />
          </>
          ) : status === "anon" ? (
            <>
              <button type="button" className="btn ghost-tx sm hide-m" onClick={openLogin}>
                Entrar
              </button>
              <button type="button" className="btn cta sm" onClick={openLogin}>
                Criar conta
              </button>
            </>
          ) : null}
        </div>
      </header>
      <nav className="tabbar" aria-label="Principal (telemóvel)">
        <Link href="/" aria-current={curVal("/")}>
          <Icon d="home" />
          Trends
        </Link>
        <Link href="/videos" aria-current={curVal("/videos")}>
          <Icon d="videos" />
          Vídeos
        </Link>
        {status === "authed" ? (
          <Link href="/conta" aria-current={curVal("/conta")}>
            <Icon d="user" />
            Conta
          </Link>
        ) : (
          <button type="button" onClick={openLogin}>
            <Icon d="user" />
            Entrar
          </button>
        )}
      </nav>
    </>
  );
}
