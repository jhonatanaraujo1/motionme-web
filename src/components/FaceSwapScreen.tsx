"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useFaceSwapOffer } from "@/components/FaceSwapEntry";
import { Alert, Check } from "@/components/Fields";
import { LinesSkeleton } from "@/components/Skeletons";
import { useApp } from "@/context/app";
import { completeVideoUpload, createFaceCheck, createFaceSwap, getCoinPackages, getFaceCheck, sendVideoPart, startVideoUpload, uploadPhoto } from "@/lib/api/endpoints";
import type { FaceCheck, FaceSwapOffer } from "@/lib/api/types";
import { ApiError, messageFor, type ErrorContext } from "@/lib/errors";
import { durationProblem, FACE_CHECK_KEY, megabytes, OWN_VIDEO_KEY, refusalText, uploadInParts, videoProblem, waitForCheck } from "@/lib/face-swap";
import { coinsLabel } from "@/lib/format";
import { MAX_PHOTO_BYTES, PhotoError, preparePhoto, type PreparedPhoto } from "@/lib/image";
import { clearOwnDraft, loadOwnDraft, saveOwnDraft } from "@/lib/photo-store";
import { priceTag } from "@/lib/pricing";
import { readSession, writeSession } from "@/lib/storage";
import { useResource } from "@/lib/use-resource";

type Step = "idle" | "video" | "photo" | "checking" | "creating";

/** "Trocar o rosto no seu vídeo": vídeo + foto + declaração, verificação grátis, e só depois se paga. */
export function FaceSwapScreen() {
  const features = useFaceSwapOffer();
  const { offer } = features;

  if (features.loading && !offer) {
    return (
      <div className="narrow" aria-busy="true">
        <LinesSkeleton lines={6} />
      </div>
    );
  }
  if (!offer) {
    return (
      <div className="narrow">
        <div className="empty">
          <h1 style={{ fontSize: 22 }}>{features.error != null ? "Não conseguimos abrir esta página" : "Esta opção não está disponível neste momento"}</h1>
          <p className="muted small">{features.error != null ? messageFor(features.error) : "Veja as trends que pode fazer já."}</p>
          {features.error != null ? (
            <button type="button" className="btn sec" onClick={features.reload}>
              Tentar de novo
            </button>
          ) : (
            <Link className="btn cta" href="/">
              Ver trends
            </Link>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="narrow">
      <i className="flow-screen" hidden />
      <h1>Trocar o rosto no seu vídeo</h1>
      <p className="muted mt">Envie um vídeo seu e uma foto. O cenário, o corpo, a roupa, os movimentos e o som ficam os do seu vídeo. O rosto e o cabelo passam a ser os da foto.</p>
      <FaceSwapFlow offer={offer} />
    </div>
  );
}

/**
 * Os passos do vídeo próprio, na página própria ou dentro da página de uma trend (`slug`). Escolhe-se primeiro e só se entra na
 * conta ao continuar: por isso o que foi escolhido fica guardado no dispositivo.
 */
export function FaceSwapFlow({
  offer,
  slug = "",
  startPhoto,
  onPhotoChange,
}: {
  offer: FaceSwapOffer;
  slug?: string;
  /** A foto que a pessoa já tinha escolhido na trend. */
  startPhoto?: PreparedPhoto | null;
  onPhotoChange?: (p: PreparedPhoto) => void;
}) {
  const app = useApp();
  const router = useRouter();
  const packs = useResource(() => getCoinPackages(), []);
  const [video, setVideo] = useState<{ file: File; url: string } | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState<number | null>(null);
  const [photo, setPhoto] = useState<(PreparedPhoto & { url: string }) | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [own, setOwn] = useState(false);
  const [adults, setAdults] = useState(false);
  const [step, setStep] = useState<Step>("idle");
  const [progress, setProgress] = useState(0);
  const [check, setCheck] = useState<FaceCheck | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Já enviados: trocar só a foto não obriga a enviar o vídeo outra vez.
  const sentVideo = useRef<{ file: File; id: string } | null>(null);
  const sentPhoto = useRef<{ blob: Blob; id: string } | null>(null);
  const running = useRef(false);
  const alive = useRef(true);
  const firstPhoto = useRef(startPhoto ?? null);
  /** Só depois de ler o que estava guardado é que se volta a guardar. */
  const restored = useRef(false);

  useEffect(() => {
    let live = true;
    void loadOwnDraft(slug).then((d) => {
      if (!live) return;
      restored.current = true;
      const file = d?.video;
      if (file) setVideo((cur) => cur ?? { file, url: URL.createObjectURL(file) });
      const p = d?.photo ?? firstPhoto.current;
      if (p) setPhoto((cur) => cur ?? { ...p, url: URL.createObjectURL(p.blob) });
    });
    return () => {
      live = false;
    };
  }, [slug]);
  useEffect(() => {
    if (!restored.current || (!video && !photo)) return;
    void saveOwnDraft({ slug, video: video?.file ?? null, photo: photo && { blob: photo.blob, name: photo.name } });
  }, [slug, video, photo]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => () => void (video && URL.revokeObjectURL(video.url)), [video]);
  useEffect(() => () => void (photo && URL.revokeObjectURL(photo.url)), [photo]);

  const settle = useCallback((result: FaceCheck | null) => {
    if (!alive.current) return;
    setStep("idle");
    if (!result) return setError("A verificação está a demorar mais do que o normal. Recarregue a página daqui a pouco: continua onde ficou.");
    setCheck(result);
    if (result.status === "PASSED") return;
    writeSession(FACE_CHECK_KEY, null);
    if (result.status === "ERROR") return setError("Não conseguimos verificar o vídeo e a foto. Não foi cobrado nada. Tente de novo dentro de instantes.");
    const { change } = refusalText(result.reason);
    // Nas recusas graves o servidor apaga os dois ficheiros: os que tínhamos enviado já não servem.
    if (change !== "photo") sentVideo.current = null;
    if (change !== "video") sentPhoto.current = null;
    if (change === "both") {
      void clearOwnDraft();
      setVideo(null);
      setPhoto(null);
      setOwn(false);
      setAdults(false);
    }
  }, []);

  // De volta do Stripe (ou depois de recarregar): a verificação já feita continua a valer.
  useEffect(() => {
    const id = readSession(FACE_CHECK_KEY);
    if (!id || running.current) return;
    running.current = true;
    void (async () => {
      try {
        const first = await getFaceCheck(id);
        if (first.status === "PENDING" && alive.current) setStep("checking");
        settle(first.status === "PENDING" ? await waitForCheck(id, getFaceCheck, { live: () => alive.current }) : first);
      } catch {
        writeSession(FACE_CHECK_KEY, null); // já não existe ou é de outra conta: começa do princípio
        if (alive.current) setStep("idle");
      } finally {
        running.current = false;
      }
    })();
  }, [settle]);

  function reset() {
    setCheck(null);
    setError(null);
    writeSession(FACE_CHECK_KEY, null);
  }

  async function onVideo(file: File | undefined) {
    if (!file) return;
    reset();
    setSeconds(null);
    const problem = await videoProblem(file, offer);
    setVideoError(problem);
    setVideo(problem ? null : { file, url: URL.createObjectURL(file) });
  }

  function onDuration(d: number) {
    setSeconds(d);
    setVideoError(durationProblem(d, offer));
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    reset();
    setPhotoError(null);
    try {
      const p = await preparePhoto(file);
      setPhoto({ ...p, url: URL.createObjectURL(p.blob) });
      onPhotoChange?.(p);
    } catch (e) {
      setPhotoError(e instanceof PhotoError ? e.message : "Não conseguimos ler esta foto. Use JPEG ou PNG.");
    }
  }

  /** Um pedido de cada vez, mesmo com dois toques seguidos. */
  async function run(ctx: () => ErrorContext, work: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setError(null);
    try {
      await work();
    } catch (e) {
      if (!alive.current) return;
      setStep("idle");
      if (e instanceof ApiError && (e.code === "FACE_CHECK_REQUIRED" || e.code === "FACE_CHECK_USED")) reset();
      if (e instanceof ApiError && e.code === "NOT_FOUND") {
        sentVideo.current = null;
        sentPhoto.current = null;
        return setError("Os ficheiros enviados já não estão disponíveis. Carregue outra vez em Continuar.");
      }
      setError(e instanceof ApiError && e.status === 429 ? "Fez muitos pedidos seguidos. Aguarde um pouco; se continuar a aparecer, tente amanhã." : messageFor(e, ctx()));
    } finally {
      running.current = false;
    }
  }

  function verify() {
    if (!video || !photo || !own || !adults) return;
    let ctx: ErrorContext = "video";
    void run(() => ctx, async () => {
      if (!(await app.requireAuth("Enviamos-lhe um código de 6 dígitos. O vídeo e a foto ficam guardados neste aparelho.")) || !(await app.ensureConsent())) return;
      if (sentVideo.current?.file !== video.file) {
        setStep("video");
        setProgress(0);
        const sent = await uploadInParts(video.file, { start: startVideoUpload, part: sendVideoPart, complete: completeVideoUpload }, (p) => alive.current && setProgress(p));
        sentVideo.current = { file: video.file, id: sent.id };
      }
      ctx = "upload";
      if (sentPhoto.current?.blob !== photo.blob) {
        setStep("photo");
        sentPhoto.current = { blob: photo.blob, id: (await uploadPhoto(photo.blob, photo.name)).id };
      }
      setStep("checking");
      const created = await createFaceCheck({
        photoAssetId: sentPhoto.current.id,
        videoAssetId: sentVideo.current!.id,
        declarationVersion: offer.declaration.version,
        ownVideoAndConsent: own,
        adultsAndFairUse: adults,
      });
      writeSession(FACE_CHECK_KEY, created.id);
      settle(await waitForCheck(created.id, getFaceCheck, { live: () => alive.current }));
    });
  }

  function buy(balance: number | null) {
    app.openPurchase({ missing: balance !== null ? Math.max(offer.coins - balance, 0) : undefined, cost: offer.coins });
  }

  function generate() {
    if (check?.status !== "PASSED") return;
    void run(() => "generate", async () => {
      const balance = await app.refreshBalance();
      if (balance !== null && balance < offer.coins) return buy(balance);
      setStep("creating");
      try {
        await createFaceSwap(check);
      } catch (e) {
        if (!(e instanceof ApiError && e.code === "INSUFFICIENT_COINS")) throw e;
        setStep("idle");
        return buy(await app.refreshBalance());
      }
      writeSession(FACE_CHECK_KEY, null);
      writeSession(OWN_VIDEO_KEY, null);
      void clearOwnDraft();
      void app.refreshBalance();
      app.toast("Vídeo na fila. Veja o estado em Os meus vídeos.");
      router.push("/videos");
    });
  }

  const busy = step !== "idle";
  const passed = check?.status === "PASSED";
  const enough = app.balance !== null && app.balance >= offer.coins;

  if (passed) {
    return (
      <>
        <Alert kind="ok">
          <strong>Vídeo e foto aprovados.</strong> Já pode gerar. O vídeo sai com «Gerado por IA» à vista na imagem.
        </Alert>
        {error && <Alert kind="err">{error}</Alert>}
        <div className="cta-bar">
          <button type="button" className="btn cta block" disabled={busy} onClick={generate}>
            {step === "creating" ? "A criar o vídeo…" : `Gerar vídeo · ${enough ? coinsLabel(offer.coins) : priceTag(offer.coins, packs.data)}`}
          </button>
          <button type="button" className="link-btn block-link" disabled={busy} onClick={reset}>
            Usar outro vídeo ou outra foto
          </button>
          <p className="trust">Se falhar, não paga · IVA incluído</p>
        </div>
      </>
    );
  }

  const refusal = check?.status === "REFUSED" ? refusalText(check.reason) : null;
  const ready = video !== null && !videoError && photo !== null && own && adults;
  const missing = videoError ? "Escolha outro vídeo." : !video ? "Falta escolher o vídeo." : !photo ? "Falta escolher a foto." : !own || !adults ? "Falta marcar as duas declarações." : null;

  return (
    <div className={slug ? "steps" : "steps mt2"}>
      <section aria-label="O vídeo e a foto">
        <div className={`person own${video && photo ? " on" : ""}`}>
          <div className="person-slot">
            <label className="drop slot">
              <input type="file" accept="video/mp4,video/quicktime,.mp4,.mov" disabled={busy} onChange={(e) => void onVideo(e.target.files?.[0])} aria-label={video ? "Trocar de vídeo" : "Escolher vídeo"} />
              {video ? (
                // #t: no iPhone, sem isto, o quadro do vídeo fica vazio até tocar
                <video src={`${video.url}#t=0.1`} muted playsInline preload="metadata" aria-label="Pré-visualização do vídeo escolhido" onLoadedMetadata={(e) => onDuration(e.currentTarget.duration)} />
              ) : (
                <span className="drop-empty">
                  <span className="btn cta">+ Vídeo</span>
                </span>
              )}
            </label>
            <span className="small">{video ? "Toque para trocar" : "O seu vídeo"}</span>
          </div>
          <span className="person-arrow" aria-hidden="true">
            →
          </span>
          <div className="person-slot">
            <label className="drop slot">
              <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" disabled={busy} onChange={(e) => void onPhoto(e.target.files?.[0])} aria-label={photo ? "Trocar de foto" : "Escolher foto"} />
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo.url} alt="Pré-visualização da foto escolhida" />
              ) : (
                <span className="drop-empty">
                  <span className="btn cta">+ Foto</span>
                </span>
              )}
            </label>
            <span className="small">{photo ? "Toque para trocar" : "O rosto que entra"}</span>
          </div>
        </div>
        {(videoError || photoError) && (
          <p className="err" role="alert">
            {[videoError, photoError].filter(Boolean).join(" ")}
          </p>
        )}
        {slug && <p className="note">O seu vídeo fica igual. O rosto e o cabelo passam a ser os da foto.</p>}
        {seconds !== null && seconds > offer.maxSeconds + 0.5 && (
          <p className="note">
            <strong>O seu vídeo tem {Math.round(seconds)} segundos: usamos só os primeiros {offer.maxSeconds}.</strong>
          </p>
        )}
        <details className="guide">
          <summary>Que vídeo e que foto servem?</summary>
          <ul>
            <li>
              <b>Vídeo:</b> uma só pessoa, com o rosto à vista e boa luz. MP4 ou MOV, com {offer.minSeconds} segundos ou mais, até {megabytes(offer.maxVideoBytes)} MB. Usamos só os primeiros {offer.maxSeconds} segundos.
            </li>
            <li>
              <b>Foto:</b> uma só pessoa, rosto de frente, sem óculos de sol. JPEG ou PNG, até {megabytes(MAX_PHOTO_BYTES)} MB.
            </li>
          </ul>
        </details>
      </section>

      <section aria-label="A sua declaração">
        <Check checked={own} onChange={(v) => !busy && setOwn(v)}>
          O vídeo é meu, com o som, e tenho autorização de quem aparece no vídeo e na foto.
        </Check>
        <Check checked={adults} onChange={(v) => !busy && setAdults(v)}>
          Todos têm 18 anos ou mais, ninguém é figura pública, não há nudez, e não vou usar o vídeo para enganar ou humilhar alguém.
        </Check>
        <details className="guide">
          <summary>Ler a declaração completa</summary>
          <div className="consent-text" tabIndex={0} aria-label="Texto completo da declaração">
            {offer.declaration.text.split("\n").filter((l) => l.trim()).map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
        </details>
        <p className="note">
          Ao continuar, aceita a declaração completa. Ver a <a href="/privacidade" target="_blank" rel="noopener">Política de Privacidade</a> e os <a href="/termos" target="_blank" rel="noopener">Termos</a>.
        </p>
      </section>

      {refusal && (
        <Alert kind="err">
          <strong>Não podemos fazer este vídeo.</strong> {refusal.text} Não foi cobrado nada.
        </Alert>
      )}
      {error && <Alert kind="err">{error}</Alert>}

      <div className="cta-bar">
        {busy && (
          <div role="status">
            <span className="small">{stepText(step, progress)}</span>
            {step === "video" && <progress className="fs-progress" max={1} value={progress} aria-label="Envio do vídeo" />}
          </div>
        )}
        <button type="button" className="btn cta block" disabled={!ready || busy} onClick={verify}>
          {busy ? "Aguarde…" : `Continuar · ${priceTag(offer.coins, packs.data)}`}
        </button>
        <p className="trust">{!busy && missing ? `${missing} ` : ""}A verificação é grátis: só paga depois.</p>
      </div>
    </div>
  );
}

function stepText(step: Step, progress: number): string {
  if (step === "video") return progress >= 1 ? "A preparar o vídeo…" : `A enviar o vídeo… ${Math.round(progress * 100)}%. Não feche esta página.`;
  if (step === "photo") return "A enviar a foto…";
  return "A verificar o vídeo e a foto. Aguarde nesta página.";
}
