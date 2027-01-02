"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { proofs, type Proof } from "@/lib/examples";

/** A abertura da página inicial: vídeos feitos na app, com a fotografia de onde saíram pousada em cima. */
export function ProofTiles() {
  return (
    <ul className="proof-rail" aria-label="Vídeos feitos na app com uma foto">
      {proofs().map((p) => (
        <li key={p.slug}>
          <ProofTile p={p} />
        </li>
      ))}
    </ul>
  );
}

function ProofTile({ p }: { p: Proof }) {
  const ref = useRef<HTMLVideoElement>(null);

  // Só toca o que está à vista; quem pediu menos movimento fica com a imagem parada.
  useEffect(() => {
    const v = ref.current;
    if (!v || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([e]) => (e?.isIntersecting ? void v.play().catch(() => undefined) : v.pause()), { threshold: 0.4 });
    io.observe(v);
    return () => io.disconnect();
  }, []);

  return (
    <Link className="proof" href={p.href} aria-label={`${p.title}: fazer o meu`}>
      <span className="proof-stage">
        <video ref={ref} src={p.video} poster={p.poster} muted loop playsInline preload="metadata" aria-hidden="true" />
        {p.photo && (
          <span className="proof-photo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.photo} alt="" width={96} height={120} />
            <span>A foto</span>
          </span>
        )}
      </span>
      <span className="proof-line">
        <strong>{p.title}</strong>
        <span className="proof-go">Fazer o meu</span>
      </span>
    </Link>
  );
}
