"use client";

import Link from "next/link";
import { COOKIE_PREFS_EVENT } from "@/lib/cookie-consent";
import { site } from "@/lib/site";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <nav className="foot-cols" aria-label="Rodapé">
          <div>
            <h2>Criar</h2>
            <Link href="/#trends">Trends</Link>
            <Link href="/videos">Os meus vídeos</Link>
            <Link href="/precos">Preços</Link>
          </div>
          <div>
            <h2>Apoio</h2>
            <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>
            <a href={site.complaintsUrl} target="_blank" rel="noopener noreferrer">
              Livro de Reclamações Eletrónico
            </a>
          </div>
          <div>
            <h2>Legal</h2>
            <Link href="/termos">Termos</Link>
            <Link href="/privacidade">Privacidade</Link>
            <Link href="/cookies">Cookies</Link>
            <button type="button" className="linklike" onClick={() => window.dispatchEvent(new Event(COOKIE_PREFS_EVENT))}>
              Preferências de cookies
            </button>
          </div>
        </nav>
        <p>
          © {new Date().getFullYear()} {site.name} · Preços em euros, IVA incluído. Os vídeos são gerados por inteligência artificial.
        </p>
        <p className="small">
          {site.legalName} · NIF {site.legalNif}
        </p>
      </div>
    </footer>
  );
}
