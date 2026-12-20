"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { Alert } from "@/components/Fields";
import { PersonPicker } from "@/components/PersonPicker";
import { PreviewVideo } from "@/components/PreviewVideo";
import { LinesSkeleton } from "@/components/Skeletons";
import { useApp } from "@/context/app";
import { createGeneration, createPreview, getCoinPackages, getFeatures, getPreviewStatus, getPricing, getTemplates, uploadPhoto } from "@/lib/api/endpoints";
import { ApiError, messageFor } from "@/lib/errors";
import { categoryLabel } from "@/lib/categories";
import { coinsLabel, formatEur } from "@/lib/format";
import { entryPack, perVideoCents } from "@/lib/pricing";
import { cropToPortrait, MAX_PHOTO_BYTES, PhotoError, preparePhoto, type PreparedPhoto } from "@/lib/image";
import { clearDraft, loadDraft, saveDraft } from "@/lib/photo-store";
import { onRadioKeys } from "@/lib/radio-keys";
import { readSession, REUSE_PHOTO_KEY, writeSession } from "@/lib/storage";
import { useResource } from "@/lib/use-resource";

type Phase = "idle" | "uploading" | "creating";
const MODE_KEY = "mm_mode_";
const PERSON_KEY = "mm_person_";

export default function TrendPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const router = useRouter();
  const app = useApp();
  const { status, balance } = app;

  const templates = useResource((s) => getTemplates(s), []);
  const pricing = useResource(() => getPricing(), []);
  const packs = useResource(() => getCoinPackages(), []);
  const previewStatus = useResource((s) => getPreviewStatus(s), [status], status === "authed");
  // Só para o texto da marca de água ser verdadeiro (ALL/PREVIEW/OFF). Se falhar, não se promete nada sobre a marca.
  const features = useResource((s) => getFeatures(s), []);
  const tpl = templates.data?.find((t) => t.slug === slug) ?? null;

  const [photo, setPhoto] = useState<(PreparedPhoto & { url: string }) | null>(null);
  const [reuseAssetId, setReuseAssetId] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [scenery, setScenery] = useState("");
  const [script, setScript] = useState("");
  // "photo" = a dança entra na minha foto (cenário da foto). "video" = eu entro no vídeo do trend (cenário do vídeo).
  // Por defeito "video": é o que se vende (a minha pessoa dentro do vídeo da trend). Só tem efeito onde a trend suporta a troca (swapOn).
  const [mode, setMode] = useState<"photo" | "video">("video");
  // "max" = Kling Pro 1080p; "normal" = Std 720p, mais barato. O roteiro so existe em qualidade maxima.
  const [quality, setQuality] = useState<"max" | "normal">("max");
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  // Pessoa do vídeo escolhida (só quando o backend oferece a escolha). Sem escolha guardada, vale a primeira.
  const [personId, setPersonId] = useState<string | null>(null);
  const uploaded = useRef<{ blob: Blob; assetId: string; key: string } | null>(null);

  // Como o modo, a pessoa sobrevive ao login e à ida ao Stripe: voltar com outra pessoa em silêncio trocaria o resultado.
  function choosePerson(id: string) {
    setPersonId(id);
    writeSession(PERSON_KEY + slug, id);
  }

  // O modo escolhido sobrevive ao login e à ida ao Stripe: voltar com o modo trocado em silêncio mudaria preço e resultado.
  function pickMode(m: "photo" | "video") {
    setMode(m);
    writeSession(MODE_KEY + slug, m);
  }

  function adopt(p: PreparedPhoto) {
    setPhoto({ ...p, url: URL.createObjectURL(p.blob) });
    setReuseAssetId(null);
  }

  // Foto guardada antes de ir ao Stripe, ou foto reutilizada de um vídeo anterior ("Refazer").
  useEffect(() => {
    let live = true;
    (async () => {
      if (live && readSession(MODE_KEY + slug) === "photo") setMode("photo");
      const savedPerson = readSession(PERSON_KEY + slug);
      if (live && savedPerson) setPersonId(savedPerson);
      const reuse = readSession(REUSE_PHOTO_KEY);
      if (reuse) {
        writeSession(REUSE_PHOTO_KEY, null);
        if (live) setReuseAssetId(reuse);
        return;
      }
      const draft = await loadDraft(slug);
      if (draft && live) {
        setPhoto({ blob: draft.blob, name: draft.name, url: URL.createObjectURL(draft.blob) });
        setScenery(draft.scenery);
        setScript(draft.script);
      }
    })();
    return () => {
      live = false;
    };
  }, [slug]);

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.url);
  }, [photo]);

  // Rascunho persistido (foto já reduzida + opções): sobrevive a recarregamentos, ao login e à ida ao Stripe.
  useEffect(() => {
    if (!photo) return;
    const id = setTimeout(() => void saveDraft({ blob: photo.blob, name: photo.name, slug, scenery, script }), 400);
    return () => clearTimeout(id);
  }, [photo, scenery, script, slug]);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setPhotoError(null);
    setError(null);
    try {
      adopt(await preparePhoto(file));
    } catch (e) {
      setPhotoError(e instanceof PhotoError ? e.message : "Não conseguimos ler esta foto. Use JPEG ou PNG.");
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setOver(false);
    void onFile(e.dataTransfer.files[0]);
  }

  const prices = useMemo(() => Object.fromEntries((pricing.data ?? []).map((l) => [l.jobType, l.coins])), [pricing.data]);
  // "No vídeo do trend" existe quando a trend suporta a troca OU quando o backend lista as pessoas dela (escolha de pessoa ligada).
  const people = tpl?.people ?? [];
  const canVideo = tpl?.supportsSwap === true || people.length > 0;
  const swapOn = mode === "video" && canVideo;
  const pickOn = swapOn && people.length > 0;
  const person = pickOn ? (people.find((p) => p.id === personId) ?? people[0] ?? null) : null;
  const jobType = pickOn ? "CHARACTER_REPLACE" : swapOn ? "PERSON_SWAP" : script.trim() ? "MOTION_TRANSFER_SCRIPT" : quality === "normal" ? "MOTION_TRANSFER_STD" : "MOTION_TRANSFER";
  const videoPrice = pickOn ? prices.CHARACTER_REPLACE : prices.PERSON_SWAP;
  const watermark = features.data?.watermark ?? null;
  const withScenery = !swapOn && scenery.trim().length > 0;
  const cost = costOf(prices, jobType, withScenery);
  const hasPhoto = photo !== null || reuseAssetId !== null;
  const busy = phase !== "idle";

  async function savePhoto() {
    if (photo) await saveDraft({ blob: photo.blob, name: photo.name, slug, scenery, script });
  }

  async function generate() {
    if (!tpl || busy) return;
    setError(null);
    await savePhoto();
    if (!(await app.requireAuth("Entre ou crie conta para gerar o seu vídeo. A foto e a trend ficam como estão."))) return;

    // Dados frescos: o login acabou de acontecer e o saldo/preços podem ainda não estar carregados.
    let fresh: Record<string, number> = {};
    try {
      const [bal, lines] = await Promise.all([app.refreshBalance(), getPricing()]);
      fresh = Object.fromEntries(lines.map((l) => [l.jobType, l.coins]));
      const need = costOf(fresh, jobType, withScenery);
      if (need !== null && bal !== null && bal < need) {
        app.openPurchase({ missing: need - bal, beforeRedirect: savePhoto });
        return;
      }
    } catch (e) {
      setError(messageFor(e, "generate"));
      return;
    }

    if (!(await app.ensureConsent())) return;

    try {
      let assetId = reuseAssetId;
      if (!assetId && photo) {
        // "Na minha foto": o cenario da foto vira o do video, que e vertical 9:16 (Reels/TikTok). Na troca de pessoa a foto so da o rosto: nao se recorta.
        const toSend = swapOn ? photo.blob : await cropToPortrait(photo.blob).catch(() => photo.blob);
        const key = swapOn ? "swap" : "portrait";
        if (uploaded.current?.blob === photo.blob && uploaded.current.key === key) {
          assetId = uploaded.current.assetId;
        } else {
          setPhase("uploading");
          const asset = await uploadPhoto(toSend, photo.name);
          uploaded.current = { blob: photo.blob, assetId: asset.id, key };
          assetId = asset.id;
        }
      }
      if (!assetId) return;
      setPhase("creating");
      await createGeneration({
        type: jobType,
        photoAssetId: assetId,
        templateId: tpl.id,
        sceneryPrompt: swapOn ? undefined : scenery.trim() || undefined,
        script: swapOn ? undefined : script.trim() || undefined,
        targetPersonId: pickOn && person ? person.id : undefined,
      });
      void clearDraft();
      void app.refreshBalance();
      app.toast("Vídeo na fila. Veja o estado em Os meus vídeos.");
      router.push("/videos");
    } catch (e) {
      setPhase("idle");
      if (e instanceof ApiError && e.code === "INSUFFICIENT_COINS") {
        const bal = await app.refreshBalance();
        const need = costOf(fresh, jobType, withScenery) ?? 0;
        app.openPurchase({ missing: bal !== null ? Math.max(need - bal, 0) : undefined, beforeRedirect: savePhoto });
        return;
      }
      if (e instanceof ApiError && e.code === "CONSENT_REQUIRED") void app.ensureConsent();
      setError(messageFor(e, "generate"));
    }
  }

  const inFlight = useRef(false);
  function onCta() {
    if (!hasPhoto || busy || inFlight.current) return; // trava síncrona: o duplo clique não cria 2 jobs / 2 débitos
    if (status === "authed" && cost !== null && balance !== null && balance < cost) {
      app.openPurchase({ missing: cost - balance, beforeRedirect: savePhoto });
      return;
    }
    inFlight.current = true;
    void generate().finally(() => {
      inFlight.current = false;
    });
  }

  // Prévia grátis: só na troca de pessoa (modelo mais barato), 1 por conta, com teto diário. O backend decide; aqui só se oferece.
  // A prévia troca "a" pessoa do vídeo sem escolha: com várias pessoas para escolher não serviria a escolha feita, por isso só se oferece com uma.
  const previewOn =
    swapOn && tpl?.supportsSwap === true && (!pickOn || people.length === 1) && status === "authed" && previewStatus.data?.available === true && hasPhoto;
  async function tryPreview() {
    if (!tpl || busy || inFlight.current) return;
    inFlight.current = true;
    setError(null);
    try {
      if (!(await app.ensureConsent())) return;
      let assetId = reuseAssetId;
      if (!assetId && photo) {
        setPhase("uploading");
        assetId = (await uploadPhoto(photo.blob, photo.name)).id;
      }
      if (!assetId) return;
      setPhase("creating");
      await createPreview(assetId, tpl.id);
      void clearDraft();
      app.toast("Prévia na fila. Veja o estado em Os meus vídeos.");
      router.push("/videos");
    } catch (e) {
      setPhase("idle");
      if (e instanceof ApiError && e.code === "CONSENT_REQUIRED") void app.ensureConsent();
      setError(previewMessage(e));
    } finally {
      inFlight.current = false;
    }
  }

  const entry = entryPack(packs.data);
  /** Euros primeiro (é assim que o utilizador pensa); moedas a seguir. */
  const priceTag = (coins: number | undefined | null): string => (coins == null ? "" : entry ? `≈ ${formatEur(perVideoCents(entry, coins))} · ${coinsLabel(coins)}` : coinsLabel(coins));
  const enough = status === "authed" && cost !== null && balance !== null && balance >= cost;
  let label: string;
  if (busy) label = phase === "uploading" ? "A enviar a foto…" : "A criar o vídeo…";
  else if (enough && cost !== null) label = `Gerar vídeo · ${coinsLabel(cost)}`;
  else if (cost !== null && entry) label = `Gerar vídeo · ≈ ${formatEur(perVideoCents(entry, cost))}`;
  else label = "Gerar vídeo";

  if (templates.loading) {
    return (
      <div className="wrap gen" aria-busy="true">
        <FlowMarker />
        <div className="skel card9" style={{ width: 90, margin: "0 auto" }} />
        <LinesSkeleton lines={5} />
      </div>
    );
  }
  if (templates.error != null || !tpl) {
    return (
      <div className="narrow">
        <FlowMarker />
        <div className="empty">
          <h3>{templates.error != null ? "Não conseguimos carregar esta trend" : "Esta trend já não está disponível"}</h3>
          <p className="muted small">{templates.error != null ? messageFor(templates.error) : "Escolha outra na lista."}</p>
          {templates.error != null ? (
            <button type="button" className="btn sec" onClick={templates.reload}>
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
    <div className="wrap">
      <FlowMarker />
      <div className="gen">
        <div className={`stage-col${tpl.landscapePreview ? " wide" : ""}`}>
          <div className={`stage${tpl.landscapePreview ? " wide" : ""}`}>
            <PreviewVideo src={tpl.previewUrl} seed={tpl.slug} autoPlayAlways controls label={tpl.title} />
            <span className="ai">IA</span>
          </div>
          <div className="stage-info">
            <h1>{tpl.title}</h1>
            <p className="small muted">
              {categoryLabel(tpl.category)} · {tpl.durationSeconds} s · Gerado por IA
              <br />
              <Link href="/" className="link-btn">
                Trocar de trend
              </Link>
            </p>
            {canVideo ? (
              <p className="note">Esta é a pré-visualização original do trend. O seu vídeo será diferente: com a sua cara e o resultado do modo escolhido.</p>
            ) : (
              <p className="note">
                Esta é a pré-visualização original do trend. No seu vídeo, <b>a sua foto ganha os movimentos deste vídeo, no cenário da sua foto</b>. O vídeo original e as pessoas dele não
                aparecem.
              </p>
            )}
          </div>
        </div>

        <div className="steps">
          {canVideo && (
            <section aria-labelledby="passo-modo">
              <h3 id="passo-modo">Como quer o vídeo?</h3>
              <div className="mode-grid" role="radiogroup" aria-labelledby="passo-modo" onKeyDown={onRadioKeys}>
                <button type="button" role="radio" aria-checked={mode === "video"} tabIndex={mode === "video" ? 0 : -1} className={`mode-card${mode === "video" ? " on" : ""}`} onClick={() => pickMode("video")}>
                  <strong>No vídeo do trend <span className="small tert">· Recomendado</span></strong>
                  {pickOn ? (
                    // Com a escolha de pessoa o resultado é uma troca de personagem: nao se promete a roupa (ainda nao medida).
                    <span className="small">A sua cara entra <b>no vídeo original</b>, no lugar da pessoa que escolher. O cenário e os movimentos ficam iguais.</span>
                  ) : (
                    <span className="small">A pessoa da sua foto entra <b>no vídeo original</b>, no lugar de quem aparece. O cenário e os movimentos ficam iguais; a roupa é a da sua foto.</span>
                  )}
                  <span className="small tert">Melhor com uma foto de corpo inteiro, de frente e com boa luz. Uma selfie só do rosto pode dar um resultado diferente.{videoPrice != null ? ` · ${priceTag(videoPrice)}` : ""}</span>
                </button>
                <button type="button" role="radio" aria-checked={mode === "photo"} tabIndex={mode === "photo" ? 0 : -1} className={`mode-card${mode === "photo" ? " on" : ""}`} onClick={() => pickMode("photo")}>
                  <strong>Na minha foto</strong>
                  <span className="small">A dança passa para si, <b>no cenário da sua foto</b>. O vídeo do trend não aparece.</span>
                  <span className="small tert">Melhor com uma foto de corpo inteiro ou meio corpo.{prices.MOTION_TRANSFER_STD != null ? ` · desde ${priceTag(prices.MOTION_TRANSFER_STD)}` : ""}</span>
                </button>
              </div>
            </section>
          )}
          {!canVideo && (
            <div className="alert warn" role="note">
              <strong>Nesta trend, a sua cara ainda não entra no vídeo.</strong> A troca de pessoa não está disponível aqui: o vídeo sai com <b>a sua foto a fazer os movimentos</b>, no cenário da sua foto, e o vídeo original
              não aparece. Se quer a sua cara <b>dentro do vídeo do trend</b>, escolha outra trend.{" "}
              <Link href="/" className="link-btn">
                Ver outras trends
              </Link>
            </div>
          )}
          {!swapOn && !script.trim() && prices.MOTION_TRANSFER_STD != null && prices.MOTION_TRANSFER != null && (
            <section aria-labelledby="passo-qualidade">
              <h3 id="passo-qualidade">Qualidade</h3>
              <div className="mode-grid" role="radiogroup" aria-labelledby="passo-qualidade" onKeyDown={onRadioKeys}>
                {([
                  ["max", "Máxima qualidade", "1080p. Mais nitidez no rosto e na pele. Recomendado para publicar.", prices.MOTION_TRANSFER],
                  ["normal", "Normal", "720p. Bom para experimentar uma trend.", prices.MOTION_TRANSFER_STD],
                ] as const).map(([id, title, desc, coins]) => (
                  <button key={id} type="button" role="radio" aria-checked={quality === id} tabIndex={quality === id ? 0 : -1} className={`mode-card${quality === id ? " on" : ""}`} onClick={() => setQuality(id)}>
                    <strong>{title}</strong>
                    <span className="small">{desc}</span>
                    <span className="small tert">{priceTag(coins)}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
          <section aria-label="A sua foto">
            {(() => {
              const slot =
                reuseAssetId && !photo ? (
                  <div className="alert info">
                    A usar a foto do vídeo anterior.{" "}
                    <button type="button" className="link-btn" onClick={() => setReuseAssetId(null)}>
                      Escolher outra
                    </button>
                  </div>
                ) : (
                  <label
                    className={`drop${pickOn ? " slot" : ""}${over ? " over" : ""}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setOver(true);
                    }}
                    onDragLeave={() => setOver(false)}
                    onDrop={onDrop}
                  >
                    <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" onChange={(e) => void onFile(e.target.files?.[0])} aria-label={pickOn && person ? `Escolher a sua foto para ${person.label}` : "Escolher foto"} />
                    {photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photo.url} alt="Pré-visualização da foto escolhida" className={swapOn ? undefined : "portrait"} />
                    ) : (
                      <span className="drop-empty">
                        <span className="btn cta">{pickOn ? "+ A sua foto" : "Escolher foto"}</span>
                        {!pickOn && (
                          <span className="muted small">{swapOn ? "Toque para escolher uma foto. Rosto de frente, boa luz, só uma pessoa, sem óculos de sol nem nada a tapar a cara." : "Toque para escolher uma foto. Só uma pessoa, boa luz, sem nada a tapar o corpo."}</span>
                        )}
                      </span>
                    )}
                  </label>
                );
              return pickOn && person ? (
                <PersonPicker people={people} selectedId={person.id} onSelect={choosePerson} disabled={busy}>
                  {slot}
                </PersonPicker>
              ) : (
                slot
              );
            })()}
            {pickOn && !photo && !reuseAssetId && <p className="note">Toque no quadrado para escolher a sua foto. Rosto de frente, boa luz, só uma pessoa, sem óculos de sol nem nada a tapar a cara.</p>}
            {photoError && (
              <p className="err" role="alert">
                {photoError}
              </p>
            )}
            {!photo && (
              <details className="guide">
                <summary>Que foto serve?</summary>
                <ul>
                  <li>
                    <b>Serve:</b> uma só pessoa, rosto de frente e bem iluminado, nitidez, {swapOn ? "sem óculos de sol nem nada a tapar a cara" : "corpo inteiro ou meio corpo à vista"}.
                  </li>
                  <li>
                    <b>Não serve:</b> grupos, fotos desfocadas ou escuras, rosto de lado ou cortado, filtros pesados.
                  </li>
                </ul>
              </details>
            )}
            <p className="note">{photo ? "Toque na foto para a trocar. " : ""}JPEG ou PNG, até {MAX_PHOTO_BYTES / (1024 * 1024)} MB. O vídeo sai na vertical (9:16), pronto para Reels, TikTok e Facebook.{swapOn ? "" : " A foto é cortada ao centro nesse formato, como na pré-visualização."} Reduzimos a foto no seu telemóvel e removemos a localização. A sua foto só serve para gerar este vídeo.</p>
          </section>

          {!swapOn && (<section className="box" aria-labelledby="passo-opcoes">
            <h3 id="passo-opcoes">
              Opções <span className="opt-tag small">(opcional)</span>
            </h3>
            <details style={{ margin: 0, background: "none", border: 0, padding: 0 }}>
              <summary>
                Mudar o cenário
                {prices.SCENERY_ADDON != null && <span className="small tert" style={{ marginLeft: 8 }}>+{coinsLabel(prices.SCENERY_ADDON)}</span>}
              </summary>
              <label className="lbl" htmlFor="scenery">
                Descreva o cenário
              </label>
              <textarea id="scenery" className="field" value={scenery} maxLength={500} onChange={(e) => setScenery(e.target.value)} placeholder="Ex.: uma praça de Lisboa ao pôr do sol" />
            </details>
            <details style={{ marginTop: 8, background: "none", border: 0, padding: 0 }}>
              <summary>Adicionar roteiro</summary>
              <label className="lbl" htmlFor="script">
                Texto falado no vídeo
              </label>
              <textarea id="script" className="field" value={script} maxLength={2000} onChange={(e) => setScript(e.target.value)} />
            </details>
          </section>)}
          {watermark === "ALL" && <p className="note">Os vídeos levam a marca MotionMe no canto. Ao descarregar, o ficheiro mantém a marca.</p>}
          {error && <Alert kind="err">{error}</Alert>}
        </div>
      </div>

      {hasPhoto && (
        <div className="cta-bar">
          {status === "authed" && (
            <div className="row">
              <span>{balance !== null ? `Saldo: ${coinsLabel(balance)}` : "A carregar saldo…"}</span>
              <button type="button" className="link-btn" onClick={() => app.openPurchase({ beforeRedirect: savePhoto })}>
                Comprar moedas
              </button>
            </div>
          )}
          <button type="button" className="btn cta block" disabled={busy} onClick={onCta}>
            {label}
          </button>
          {previewOn && (
            <button type="button" className="link-btn block-link" disabled={busy} onClick={() => void tryPreview()}>
              Experimentar grátis · 1 por conta{watermark === "ALL" || watermark === "PREVIEW" ? " · com marca MotionMe" : ""}
            </button>
          )}
          <p className="trust">Se falhar, não paga · IVA incluído · As suas fotos e vídeos são privados.</p>
        </div>
      )}
    </div>
  );
}

/** Marca ecrã de tarefa: esconde a barra de separadores (ver globals.css). */
function FlowMarker() {
  return <i className="flow-screen" hidden />;
}

/** Mensagens da prévia grátis. O backend não diz qual regra de abuso falhou: o texto também não. */
function previewMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.code === "PREVIEW_ALREADY_USED") return "Já usou a sua prévia grátis. Pode gerar o vídeo completo com moedas.";
    if (e.code === "PREVIEW_CAP_REACHED") return "As prévias grátis de hoje esgotaram. Volte amanhã ou gere o vídeo completo com moedas.";
    if (e.code === "PREVIEW_NOT_AVAILABLE") return "A prévia grátis não está disponível neste momento.";
  }
  return messageFor(e, "generate");
}

function costOf(prices: Record<string, number>, type: string, withScenery: boolean): number | null {
  const base = prices[type];
  if (base == null) return null;
  if (!withScenery) return base;
  const addon = prices.SCENERY_ADDON;
  return addon == null ? null : base + addon;
}
