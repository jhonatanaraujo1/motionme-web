"use client";

import Link from "next/link";
import { use } from "react";
import { Alert } from "@/components/Fields";
import { LinesSkeleton } from "@/components/Skeletons";
import { getShared } from "@/lib/api/endpoints";
import { isHttpsUrl } from "@/lib/safe-redirect";
import { useResource } from "@/lib/use-resource";

/** Em produção só https. Em desenvolvimento aceita o localhost (o storage local do Docker serve http). */
const DEV = process.env.NODE_ENV !== "production";
const okUrl = (u: string | null | undefined): u is string => isHttpsUrl(u) || (DEV && !!u && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(u));

/** Vídeo partilhado por link: público para quem tem o link, sem conta, sem dados pessoais. */
export default function SharedVideoPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const video = useResource((s) => getShared(token, s), [token]);
  const url = video.data?.videoUrl;

  return (
    <div className="narrow">
      <h1>Vídeo partilhado</h1>
      {video.loading && <LinesSkeleton />}
      {!video.loading && !okUrl(url) && (
        <div className="empty">
          <h3>Este vídeo já não está disponível</h3>
          <p className="muted small">O link foi desativado ou o vídeo expirou.</p>
        </div>
      )}
      {okUrl(url) && (
        <>
          <div className="pub-stage">
            <video src={url} controls playsInline preload="metadata" aria-label="Vídeo gerado por IA" />
            {!video.data?.aiLabel && <span className="ai">Gerado por IA</span>}
          </div>
          <Alert kind="info">Este vídeo foi gerado por inteligência artificial.</Alert>
        </>
      )}
      <Link href="/" className="btn cta block mt">
        Criar o meu vídeo
      </Link>
    </div>
  );
}
