"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { PreviewVideo } from "@/components/PreviewVideo";
import type { JobView, TemplateView } from "@/lib/api/types";
import { coinsLabel, daysUntil, formatDate } from "@/lib/format";
import { isHttpsUrl } from "@/lib/safe-redirect";
import { REUSE_PHOTO_KEY, writeSession } from "@/lib/storage";

const STEPS = ["Enviado", "Na fila", "A gerar", "Pronto"];

export function VideoCard({ job, template, cost }: { job: JobView; template: TemplateView | undefined; cost: number | null }) {
  const router = useRouter();
  const expired = job.expired || (job.status === "SUCCEEDED" && !job.resultUrl);
  const left = job.expiresAt ? daysUntil(job.expiresAt) : null;
  const soon = job.status === "SUCCEEDED" && !expired && left !== null && left <= 7;
  const title = template?.title ?? "Vídeo";

  function redo() {
    writeSession(REUSE_PHOTO_KEY, job.photoAssetId);
    router.push(template ? `/t/${encodeURIComponent(template.slug)}` : "/");
  }

  const active = job.status === "PENDING" || job.status === "PROCESSING";
  const step = job.status === "PENDING" ? 1 : 2;

  return (
    <article className="card" aria-label={`${title}: ${statusText(job, expired)}`}>
      <div className={`thumb${expired ? " expired" : ""}`}>
        {job.status === "SUCCEEDED" && !expired && isHttpsUrl(job.resultUrl) ? (
          <video src={job.resultUrl} controls playsInline preload="metadata" aria-label={`Vídeo gerado por IA: ${title}`} />
        ) : (
          <PreviewVideo src={template?.previewUrl ?? ""} seed={template?.slug ?? job.id} />
        )}
        <span className="ai">Gerado por IA</span>
        {job.status !== "SUCCEEDED" && <span className="big">{title}</span>}
      </div>

      <div className="state">
        {active && (
          <>
            <span className="badge gen">{job.status === "PENDING" ? "Na fila" : "A gerar"}</span>
            <div className="prog" aria-hidden="true">
              {STEPS.map((s, i) => (
                <i key={s} className={i < step ? "on" : i === step ? "cur" : ""} />
              ))}
            </div>
            <span className="small muted">Costuma demorar 5 a 8 minutos. Pode sair desta página: o vídeo fica em Vídeos quando estiver pronto.</span>
          </>
        )}

        {job.status === "SUCCEEDED" && !expired && (
          <>
            <span className="badge ok">Pronto</span>
            {job.expiresAt && <span className="small muted">Disponível até {formatDate(job.expiresAt)}</span>}
            {soon && left !== null && <span className="expiry-band">Expira {left <= 0 ? "hoje" : left === 1 ? "em 1 dia" : `em ${left} dias`} · Descarregar agora</span>}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {isHttpsUrl(job.resultUrl) && (
                <a className="btn cta sm" href={job.resultUrl} download target="_blank" rel="noopener noreferrer">
                  Descarregar
                </a>
              )}
              <Link className="btn sec sm" href={`/videos/${encodeURIComponent(job.id)}`}>
                Preparar para publicar
              </Link>
              <button type="button" className="btn sec sm" onClick={redo}>
                Refazer
              </button>
            </div>
          </>
        )}

        {expired && job.status !== "FAILED" && (
          <>
            <span className="badge exp">Vídeo expirado</span>
            <button type="button" className="btn sec sm" onClick={redo}>
              Refazer{cost ? ` · ${coinsLabel(cost)}` : ""}
            </button>
          </>
        )}

        {job.status === "FAILED" && (
          <>
            <span className="badge fail">Falhou</span>
            <span className="small">
              Não correu bem. Devolvemos {coinsLabel(job.coinsCharged)}.
            </span>
            <button type="button" className="btn sec sm" onClick={redo}>
              Tentar de novo
            </button>
          </>
        )}
        {!template && job.status !== "SUCCEEDED" && (
          <Link href="/" className="small">
            Ver trends
          </Link>
        )}
      </div>
    </article>
  );
}

function statusText(job: JobView, expired: boolean): string {
  if (job.status === "FAILED") return "falhou";
  if (expired) return "expirado";
  if (job.status === "SUCCEEDED") return "pronto";
  return "a gerar";
}
