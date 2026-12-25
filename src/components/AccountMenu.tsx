"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useApp } from "@/context/app";
import { getFeatures, getProfile } from "@/lib/api/endpoints";
import { useResource } from "@/lib/use-resource";

/** Menu de conta no cabeçalho (desktop e telemóvel): quem sou, Conta, Vídeos, Comprar moedas, Sair. */
export function AccountMenu() {
  const { logout } = useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState(false); // o perfil só é pedido na primeira abertura
  const [busy, setBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const profile = useResource(() => getProfile(), [], asked);
  const features = useResource((s) => getFeatures(s), [], asked);

  // Fecha com Esc (devolve o foco ao botão) e ao tocar fora. Só escuta enquanto aberto.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  function toggle() {
    setAsked(true);
    setOpen((o) => !o);
  }

  async function leave() {
    if (busy) return;
    setBusy(true);
    try {
      await logout();
    } finally {
      setBusy(false);
      setOpen(false);
      router.push("/");
    }
  }

  const name = profile.data?.fullName?.trim() || null;
  const email = profile.data?.email ?? null;

  return (
    <div className="acct" ref={root}>
      <button ref={button} type="button" className="acct-btn" aria-haspopup="menu" aria-expanded={open} aria-label="Conta e definições" onClick={toggle}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c1-4 4-6 8-6s7 2 8 6" />
        </svg>
      </button>
      {open && (
        <div className="acct-menu" role="menu" aria-label="Conta">
          <div className="acct-who" aria-live="polite">
            {profile.data ? (
              <>
                {name && <strong>{name}</strong>}
                <span className="small muted">{email}</span>
              </>
            ) : (
              <span className="small muted">{profile.error ? "Conta" : "A carregar…"}</span>
            )}
          </div>
          <Link role="menuitem" href="/conta" onClick={() => setOpen(false)}>
            A minha conta
          </Link>
          <Link role="menuitem" href="/videos" onClick={() => setOpen(false)}>
            Os meus vídeos
          </Link>
          <Link role="menuitem" href="/moedas" onClick={() => setOpen(false)}>
            Comprar moedas
          </Link>
          {features.data?.referral && (
            <Link role="menuitem" href="/conta/indique" onClick={() => setOpen(false)}>
              Indique e ganhe
            </Link>
          )}
          <button type="button" role="menuitem" className="out" onClick={leave} disabled={busy}>
            {busy ? "A sair…" : "Sair"}
          </button>
        </div>
      )}
    </div>
  );
}
