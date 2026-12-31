"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type MouseEvent } from "react";
import { PreviewVideo } from "@/components/PreviewVideo";
import { ResultVideo } from "@/components/ResultVideo";
import { useApp } from "@/context/app";
import { createShare, revokeShare } from "@/lib/api/endpoints";
import type { JobView, TemplateView } from "@/lib/api/types";
import { messageFor } from "@/lib/errors";
import { coinsLabel, daysUntil, formatDate } from "@/lib/format";
import { isHttpsUrl } from "@/lib/safe-redirect";
import { waitingNotice } from "@/lib/waiting";
import { REUSE_PHOTO_KEY, writeSession } from "@/lib/storage";
import { linkExpired, stableVideoUrl } from "@/lib/video-url";

const STEPS = ["Enviado", "Na fila", "A gerar", "Pronto"];

interface Props {
  job: JobView;
  template: TemplateView | undefined;
  cost: number | null;
  /** Volta a pedir a lista (links novos). Rejeita se não conseguir. */
  onRefresh: () => Promise<void>;
}

export function VideoCard({ job, template, cost, onRefresh }: Props) {
  const router = useRouter();
  const { toast } = useApp();
  // "A finalizar": pronto no fornecedor, a receber a marca. Ainda sem link, mas NAO expirado (e nao se oferece "Refazer").
  const finalizing = job.finalizing === true && job.status === "SUCCEEDED" && !job.expired;
  const expired = !finalizing && (job.expired || (job.status === "SUCCEEDED" && !job.resultUrl));
  const left = job.expiresAt ? daysUntil(job.expiresAt) : null;
  const soon = job.status === "SUCCEEDED" && !expired && left !== null && left <= 7;
  const faceSwap = job.type === "FACE_SWAP_VIDEO";
  const title = template?.title ?? (faceSwap ? "O seu vídeo com outro rosto" : "Vídeo");

  // O leitor mantém o endereço que já tem: a lista atualiza-se a cada 5 s com assinaturas novas e o vídeo recomeçava sempre.
  const [playing, setPlaying] = useState(job.resultUrl);
  const videoUrl = stableVideoUrl(playing, job.resultUrl);
  if (videoUrl !== playing) setPlaying(videoUrl);

  function redo() {
    // O vídeo e a foto deste modo passam sempre por nova declaração e verificação: começa-se do princípio.
    if (faceSwap) return router.push("/trocar-rosto");
    writeSession(REUSE_PHOTO_KEY, job.photoAssetId);
    router.push(template ? `/t/${encodeURIComponent(template.slug)}` : "/");
  }

  /** Página aberta há horas: em vez de abrir uma página de erro, pede o link novo. */
  function download(e: MouseEvent) {
    if (!linkExpired(job.resultUrl)) return;
    e.preventDefault();
    onRefresh().then(
      () => toast("O link foi renovado. Toque outra vez em Descarregar."),
      (err: unknown) => toast(messageFor(err), "bad"),
    );
  }

  const active = job.status === "PENDING" || job.status === "PROCESSING";
  const step = job.status === "PENDING" ? 1 : 2;

  return (
    <article className="card" aria-label={`${title}: ${finalizing ? "a finalizar" : statusText(job, expired)}`}>
      <div className={`thumb${expired ? " expired" : ""}${template?.landscapePreview ? " contain" : ""}`}>
        {job.status === "SUCCEEDED" && !expired && isHttpsUrl(videoUrl) ? (
          <ResultVideo src={videoUrl} label={`Vídeo gerado por IA: ${title}`} onRetry={onRefresh} />
        ) : (
          <PreviewVideo src={template?.previewUrl ?? ""} seed={template?.slug ?? job.id} />
        )}
        {job.status !== "SUCCEEDED" && <span className="big">{title}</span>}
      </div>

      <div className="state">
        {active && (
          <>
            <span className="badge gen">{job.delayed ? "Em espera" : job.status === "PENDING" ? "Na fila" : "A gerar"}</span>
            <div className="prog" aria-hidden="true">
              {STEPS.map((s, i) => (
                <i key={s} className={i < step ? "on" : i === step ? "cur" : ""} />
              ))}
            </div>
            {job.delayed ? (
              waitingNotice(job.emailWhenReady !== false).map((line) => (
                <span key={line} className="small">
                  {line}
                </span>
              ))
            ) : (
              <span className="small muted">{faceSwap ? "Demora alguns minutos." : "Costuma demorar 5 a 8 minutos."} Pode sair desta página: o vídeo fica em Vídeos quando estiver pronto.</span>
            )}
          </>
        )}

        {finalizing && (
          <>
            <span className="badge gen">A finalizar</span>
            <div className="prog" aria-hidden="true">
              {STEPS.map((s, i) => (
                <i key={s} className={i < 3 ? "on" : "cur"} />
              ))}
            </div>
            <span className="small muted">O vídeo já está gerado. Estamos a prepará-lo para descarregar. Costuma demorar menos de um minuto e aparece aqui sozinho.</span>
          </>
        )}

        {job.status === "SUCCEEDED" && !expired && !finalizing && (
          <>
            <span className="badge ok">Pronto</span>
            {job.expiresAt && <span className="small muted">Disponível até {formatDate(job.expiresAt)}</span>}
            {soon && left !== null && <span className="expiry-band">Expira {left <= 0 ? "hoje" : left === 1 ? "em 1 dia" : `em ${left} dias`} · Descarregar agora</span>}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {isHttpsUrl(job.resultUrl) && (
                <a className="btn cta sm" href={job.resultUrl} onClick={download} download target="_blank" rel="noopener noreferrer">
                  Descarregar
                </a>
              )}
              <ShareButton id={job.id} title={title} />
              <details className="more">
                <summary>Mais opções</summary>
                <div>
                  <Link className="btn sec sm" href={`/videos/${encodeURIComponent(job.id)}`}>
                    Preparar para publicar
                  </Link>
                  <button type="button" className="btn sec sm" onClick={redo}>
                    Refazer
                  </button>
                </div>
              </details>
            </div>
          </>
        )}

        {expired && job.status !== "FAILED" && (
          <>
            <span className="badge exp">Vídeo expirado</span>
            <button type="button" className="btn sec sm" onClick={redo}>
              Refazer{cost && !faceSwap ? ` · ${coinsLabel(cost)}` : ""}
            </button>
          </>
        )}

        {job.status === "FAILED" && (
          <>
            <span className="badge fail">Falhou</span>
            <span className="small">
              {job.coinsCharged === 0 ? "A prévia não correu bem. Não gastou nada e pode tentar de novo." : <>Não correu bem. Devolvemos {coinsLabel(job.coinsCharged)}.</>}
            </span>
            <button type="button" className="btn sec sm" onClick={redo}>
              Tentar de novo
            </button>
          </>
        )}
        {!template && !faceSwap && job.status !== "SUCCEEDED" && (
          <Link href="/" className="small">
            Ver trends
          </Link>
        )}
      </div>
    </article>
  );
}

/** Partilha por link: não é pública, só quem recebe o link vê o vídeo. Criar outro link desativa o anterior. */
function ShareButton({ id, title }: { id: string; title: string }) {
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<string | null>(null);

  async function share() {
    if (busy) return;
    setBusy(true);
    try {
      const { token } = await createShare(id);
      const url = `${window.location.origin}/v/${token}`;
      setLink(url);
      if (typeof navigator.share === "function") {
        try {
          await navigator.share({ title, url });
          return;
        } catch {
          /* cancelou a folha de partilha: cai para copiar o link */
        }
      }
      await navigator.clipboard.writeText(url);
      toast("Link copiado. Quem o tiver vê este vídeo.");
    } catch (e) {
      toast(messageFor(e), "bad");
    } finally {
      setBusy(false);
    }
  }

  async function stop() {
    setBusy(true);
    try {
      await revokeShare(id);
      setLink(null);
      toast("Link desativado.");
    } catch (e) {
      toast(messageFor(e), "bad");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="btn sec sm" onClick={() => void share()} disabled={busy}>
        {link ? "Copiar link" : "Partilhar"}
      </button>
      {link && (
        <button type="button" className="btn ghost sm" onClick={() => void stop()} disabled={busy}>
          Desativar link
        </button>
      )}
    </>
  );
}

function statusText(job: JobView, expired: boolean): string {
  if (job.status === "FAILED") return "falhou";
  if (expired) return "expirado";
  if (job.status === "SUCCEEDED") return "pronto";
  return job.delayed ? "em espera" : "a gerar";
}
