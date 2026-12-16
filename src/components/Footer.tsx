"use client";

import Link from "next/link";
import { COOKIE_PREFS_EVENT } from "@/lib/cookie-consent";
import { site } from "@/lib/site";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <nav className="links" aria-label="Legal">
          <Link href="/termos">Termos</Link>
          <Link href="/privacidade">Privacidade</Link>
          <Link href="/cookies">Cookies</Link>
          <button type="button" className="linklike" onClick={() => window.dispatchEvent(new Event(COOKIE_PREFS_EVENT))}>
            Preferências de cookies
          </button>
          <a href={site.complaintsUrl} target="_blank" rel="noopener noreferrer">
            Livro de Reclamações Eletrónico
          </a>
          <Link href="/precos">Preços</Link>
        </nav>
        <p>
          © {new Date().getFullYear()} {site.name} · Preços em euros, IVA incluído. Os vídeos são gerados por inteligência artificial.
        </p>
        <p className="small">
          {site.legalName} · NIF {site.legalNif} · {site.contactEmail}
        </p>
      </div>
    </footer>
  );
}
