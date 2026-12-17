"use client";

import { useEffect, useRef, useState } from "react";
import { isHttpsUrl } from "@/lib/safe-redirect";

const DEV_PREVIEWS = new Set(["danca-viral", "noite-de-gala"]);

/** Fundo de reserva dentro da paleta da marca (violeta a magenta), nunca matizes aleatórias. */
const BRAND_HUES = [262, 276, 290, 304, 248];

export function gradientFor(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const a = BRAND_HUES[h % BRAND_HUES.length] ?? 262;
  return `linear-gradient(160deg, hsl(${a} 52% 38%), hsl(${a} 56% 16%))`;
}

/**
 * Pré-visualização da trend: vídeo mudo em loop só quando visível; respeita prefers-reduced-motion
 * (sem autoplay, mostra o fundo). Se o vídeo falhar, o fundo em gradiente fica como cartão.
 */
export function PreviewVideo({ src, seed, autoPlayAlways = false }: { src: string; seed: string; autoPlayAlways?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  // Producao: so https (CDN). Dev local: videos de teste em /dev-previews/<slug>.mp4 (pasta fora do deploy, ver .vercelignore).
  const dev = process.env.NODE_ENV !== "production" && DEV_PREVIEWS.has(seed);
  const url = dev ? `/dev-previews/${seed}.mp4` : src;
  const ok = isHttpsUrl(url) || dev;
  const playable = ok && !failed;

  useEffect(() => {
    const v = ref.current;
    if (!v || !playable) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (autoPlayAlways) {
      void v.play().catch(() => undefined);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) void v.play().catch(() => undefined);
        else v.pause();
      },
      { threshold: 0.5 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, [playable, autoPlayAlways]);

  return (
    <>
      <div style={{ position: "absolute", inset: 0, background: gradientFor(seed) }} aria-hidden="true" />
      {playable && (
        <video
          ref={ref}
          src={url}
          muted
          loop
          playsInline
          preload="metadata"
          aria-hidden="true"
          onError={() => setFailed(true)}
        />
      )}
    </>
  );
}
