"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { Alert } from "@/components/Fields";
import { ResultVideo } from "@/components/ResultVideo";
import { LinesSkeleton } from "@/components/Skeletons";
import { useApp } from "@/context/app";
import { getExport } from "@/lib/api/endpoints";
import { GRID_RATIO, NETWORKS, safeZoneStyle } from "@/lib/export-guides";
import { messageFor } from "@/lib/errors";
import { isHttpsUrl } from "@/lib/safe-redirect";
import { useResource } from "@/lib/use-resource";

/** Em produção só https. Em desenvolvimento aceita o localhost (o storage local do Docker serve http). */
const DEV = process.env.NODE_ENV !== "production";
const okUrl = (u: string | null | undefined): u is string => isHttpsUrl(u) || (DEV && !!u && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(u));

const MAX_POLLS = 60; // ~6 min à espera dos ficheiros

export default function PublishPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { status, openLogin } = useApp();
  const exp = useResource((s) => getExport(id, s), [id, status], status === "authed");
  const [network, setNetwork] = useState(NETWORKS[0]?.id ?? "instagram");
  const [cover, setCover] = useState(0);
  const [polls, setPolls] = useState(0);
  const [guide, setGuide] = useState(true);

  const { reload } = exp;
  const waiting = exp.data !== null && !exp.data.ready;
  useEffect(() => {
    if (!waiting || polls >= MAX_POLLS) return;
    const t = setTimeout(() => {
      setPolls((n) => n + 1);
      reload();
    }, 6_000);
    return () => clearTimeout(t);
  }, [waiting, polls, reload]);

  if (status === "anon") {
    return (
      <div className="narrow">
        <div className="empty">
          <h3>Entre para publicar o seu vídeo</h3>
          <button type="button" className="btn cta" onClick={openLogin}>
            Entrar
          </button>
        </div>
      </div>
    );
  }

  const data = exp.data;
  const net = NETWORKS.find((n) => n.id === network) ?? NETWORKS[0];
  const ready = data?.ready === true && okUrl(data.masterUrl) && okUrl(data.feedUrl);
  const covers = (data?.coverUrls ?? []).filter(okUrl);
  const chosen = covers[Math.min(cover, covers.length - 1)];

  return (
    <div className="pub">
      <Link href="/videos" className="btn ghost">
        ← Os meus vídeos
      </Link>
      <h1>Pronto para publicar</h1>
      <p className="muted">Um só ficheiro 1080×1920 serve Instagram Reels, TikTok, Facebook e YouTube Shorts.</p>

      {exp.loading && <LinesSkeleton />}
      {!!exp.error && !data && <Alert kind="err">{messageFor(exp.error)}</Alert>}

      {waiting && (
        <Alert kind="info">
          {polls < MAX_POLLS
            ? "A preparar os ficheiros em máxima qualidade (formato vertical, feed e capas). Costuma demorar cerca de 1 minuto. Pode ficar nesta página."
            : "Está a demorar mais do que o normal. Volte a esta página daqui a pouco: o vídeo original continua disponível em Os meus vídeos."}
        </Alert>
      )}

      {data && !data.ready && !waiting && <Alert kind="warn">Estes ficheiros já não estão disponíveis.</Alert>}

      {ready && data && (
        <>
          <section className="pub-grid" aria-label="Vídeo vertical 9:16">
            <div>
              <div className="chips" role="group" aria-label="Rede social">
                {NETWORKS.map((n) => (
                  <button key={n.id} type="button" className="chip" aria-pressed={network === n.id} onClick={() => setNetwork(n.id)}>
                    {n.label}
                  </button>
                ))}
              </div>
              <div className="pub-stage">
                <ResultVideo src={data.masterUrl ?? ""} label="Vídeo final 1080 por 1920" onRetry={reload} />
                {guide && <div className="safe" style={safeZoneStyle()} aria-hidden="true"><span>zona segura</span></div>}
              </div>
              <label className="small muted pub-toggle">
                <input type="checkbox" checked={guide} onChange={(e) => setGuide(e.target.checked)} /> Mostrar zona segura
              </label>
            </div>
            <div className="pub-side">
              <h2>{net?.label}</h2>
              <p className="muted small">{net?.note}</p>
              <a className="btn cta block" href={data.masterUrl ?? undefined} download rel="noopener noreferrer">
                Descarregar vídeo 1080×1920
              </a>
              <p className="note">MP4 vertical, 9:16, o ficheiro principal para Reels, TikTok, Facebook e Shorts.</p>
              <a className="btn sec block mt" href={data.feedUrl ?? undefined} download rel="noopener noreferrer">
                Descarregar para o feed (4:5)
              </a>
              <p className="note">1080×1350 com o vídeo inteiro sobre fundo desfocado: nada é cortado.</p>
              <Alert kind="info">
                Ao publicar, marque o vídeo como <strong>conteúdo gerado ou alterado por IA</strong> na própria rede (as plataformas pedem-no
                para conteúdo realista).
              </Alert>
            </div>
          </section>

          {covers.length > 0 && (
            <section aria-label="Capa" className="mt2">
              <h2>Escolha a capa</h2>
              <p className="muted small">Escolhemos os quadros mais nítidos do vídeo. Toque para ver como fica na grelha do Instagram.</p>
              <div className="cover-row" role="group" aria-label="Capas candidatas">
                {covers.map((c, i) => (
                  <button key={c} type="button" className="cover" aria-pressed={cover === i} aria-label={`Capa ${i + 1}`} onClick={() => setCover(i)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={c} alt="" loading="lazy" />
                  </button>
                ))}
              </div>
              {chosen && (
                <div className="cover-preview">
                  <div className="grid-frame" style={{ aspectRatio: GRID_RATIO }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={chosen} alt="Capa escolhida na grelha do Instagram (3:4)" />
                  </div>
                  <div>
                    <p className="small muted">Assim aparece na grelha do perfil do Instagram (recorte 3:4 ao centro).</p>
                    <a className="btn sec sm" href={chosen} download rel="noopener noreferrer">
                      Descarregar capa
                    </a>
                  </div>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
