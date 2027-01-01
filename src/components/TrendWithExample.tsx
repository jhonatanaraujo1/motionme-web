"use client";

import { type CSSProperties, useEffect, useRef } from "react";
import { PreviewVideo } from "@/components/PreviewVideo";
import type { TrendExample } from "@/lib/examples";

/** Diferença a partir da qual se acerta o exemplo pela trend, e intervalo mínimo entre acertos (saltar custa nos telemóveis lentos). */
const DRIFT_S = 0.25;
const FIX_EVERY_MS = 2_000;

/** A trend e, ao lado, o mesmo momento num vídeo feito com uma foto. O exemplo é mudo e segue a trend: toca, para e recua com ela. */
export function TrendWithExample({ src, seed, title, example }: { src: string; seed: string; title: string; example: TrendExample }) {
  const trendBox = useRef<HTMLDivElement>(null);
  const exampleRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const made = exampleRef.current;
    if (!made) return;
    const play = () => void made.play().catch(() => undefined); // sem arranque automático fica a imagem parada do resultado
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) play();

    const trend = trendBox.current?.querySelector("video");
    if (!trend) return;
    let fixedAt = 0;
    const align = () => {
      made.currentTime = Math.min(trend.currentTime, made.duration || trend.currentTime);
    };
    const pause = () => made.pause();
    const follow = () => {
      const now = performance.now();
      if (now - fixedAt < FIX_EVERY_MS || Math.abs(made.currentTime - trend.currentTime) < DRIFT_S) return;
      fixedAt = now;
      align();
    };
    trend.addEventListener("play", play);
    trend.addEventListener("pause", pause);
    trend.addEventListener("seeked", follow);
    trend.addEventListener("timeupdate", follow);
    return () => {
      trend.removeEventListener("play", play);
      trend.removeEventListener("pause", pause);
      trend.removeEventListener("seeked", follow);
      trend.removeEventListener("timeupdate", follow);
    };
  }, []);

  return (
    <div className="pair" style={{ "--focus": example.focus } as CSSProperties}>
      <div className="stage" ref={trendBox}>
        <PreviewVideo src={src} seed={seed} autoPlayAlways controls label={title} poster={example.trendPoster} />
        <span className="pair-tag">A trend</span>
      </div>
      <div className="stage">
        <video ref={exampleRef} src={example.video} poster={example.poster} muted loop playsInline preload="metadata" aria-label={`Exemplo: ${title}, feito com uma foto`} />
        <span className="pair-tag on">Com uma foto</span>
      </div>
    </div>
  );
}
