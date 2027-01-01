"use client";

import { useEffect, useRef, useState } from "react";
import { ownPreviewPath } from "@/lib/previews";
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
 *
 * Com `controls` (ecrã da trend) é um player a sério: play/pausa, barra para recuar, volume e ecrã inteiro (controlos
 * nativos, que no iPhone abrem o player do sistema). Arranca mudo porque os browsers só deixam arrancar sozinho
 * sem som; o botão "Ligar som" liga o som com um toque. Sem `controls` (grelha e cartões) é só ambiente, mudo.
 */
export function PreviewVideo({
  src,
  seed,
  autoPlayAlways = false,
  controls = false,
  label,
  poster,
}: {
  src: string;
  seed: string;
  autoPlayAlways?: boolean;
  controls?: boolean;
  label?: string;
  /** Imagem até o vídeo arrancar (ou se o telemóvel não o deixar arrancar sozinho). */
  poster?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const [silent, setSilent] = useState(true);
  // Producao: so https (CDN). Dev local: videos de teste em /dev-previews/<slug>.mp4 (pasta fora do deploy, ver .vercelignore).
  const dev = process.env.NODE_ENV !== "production" && DEV_PREVIEWS.has(seed);
  // As amostras do nosso site abrem sempre no domínio atual (o catálogo guarda o endereço de quando foram publicadas).
  const own = ownPreviewPath(src);
  const url = dev ? `/dev-previews/${seed}.mp4` : (own ?? src);
  const ok = dev || own !== null || isHttpsUrl(url);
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

  function turnSoundOn() {
    const v = ref.current;
    if (!v) return;
    v.muted = false;
    if (v.volume === 0) v.volume = 1;
    setSilent(false);
    void v.play().catch(() => undefined); // o toque conta como gesto: o browser deixa tocar com som
  }

  return (
    <>
      <div style={{ position: "absolute", inset: 0, background: gradientFor(seed) }} aria-hidden="true" />
      {playable && (
        <video
          ref={ref}
          src={url}
          poster={poster}
          muted
          loop
          playsInline
          preload="metadata"
          controls={controls}
          aria-hidden={controls ? undefined : true}
          aria-label={controls ? `Pré-visualização: ${label ?? "trend"}` : undefined}
          onVolumeChange={controls ? (e) => setSilent(e.currentTarget.muted || e.currentTarget.volume === 0) : undefined}
          onError={() => setFailed(true)}
        />
      )}
      {playable && controls && silent && (
        <button type="button" className="snd" onClick={turnSoundOn} aria-label="Ligar o som do vídeo">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M11 5 6 9H3v6h3l5 4V5z" />
            <path d="M16 9a4 4 0 0 1 0 6" />
            <path d="M19 6a8 8 0 0 1 0 12" />
          </svg>
          <span className="snd-long">Ligar som</span>
          <span className="snd-short">Som</span>
        </button>
      )}
    </>
  );
}
