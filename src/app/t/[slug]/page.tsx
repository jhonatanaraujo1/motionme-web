"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { useFaceSwapOffer } from "@/components/FaceSwapEntry";
import { FaceSwapFlow } from "@/components/FaceSwapScreen";
import { Alert } from "@/components/Fields";
import { PersonPicker, type SlotView } from "@/components/PersonPicker";
import { PreviewVideo } from "@/components/PreviewVideo";
import { LinesSkeleton } from "@/components/Skeletons";
import { TrendWithExample } from "@/components/TrendWithExample";
import { useApp } from "@/context/app";
import { createGeneration, createPreview, type CreateGenerationInput, getCoinPackages, getFeatures, getPreviewStatus, getPricing, getTemplates, uploadPhoto } from "@/lib/api/endpoints";
import { ApiError, messageFor } from "@/lib/errors";
import { categoryLabel } from "@/lib/categories";
import { exampleFor } from "@/lib/examples";
import { FACE_CHECK_KEY, OWN_VIDEO_KEY } from "@/lib/face-swap";
import { coinsLabel } from "@/lib/format";
import { normalIsCheaper, priceParts, priceTag, trendModeCost } from "@/lib/pricing";
import { cropToPortrait, MAX_PHOTO_BYTES, PhotoError, preparePhoto, type PreparedPhoto } from "@/lib/image";
import { clearDraft, clearOwnDraft, loadDraft, loadOwnDraft, saveDraft } from "@/lib/photo-store";
import { onRadioKeys } from "@/lib/radio-keys";
import { site } from "@/lib/site";
import { countStep } from "@/lib/steps";
import { readSession, REUSE_PHOTO_KEY, writeSession } from "@/lib/storage";
import { choiceFromLink, DEFAULT_CHOICE, readChoice, type TrendChoice, writeChoice } from "@/lib/trend-choice";
import { useResource } from "@/lib/use-resource";

type Phase = "idle" | "uploading" | "creating";
/** Escolha de pessoa: o que está no espaço de foto de uma pessoa do vídeo (foto nova, ou a de um vídeo anterior). */
type Slot = { photo: PreparedPhoto & { url: string } } | { reuse: string };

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
  // "Usar um vídeo meu": o mesmo passo de /trocar-rosto, aqui dentro. Só existe se o servidor o oferecer.
  const { offer: ownOffer } = useFaceSwapOffer();
  const [ownVideo, setOwnVideo] = useState(false);
  const stepsRef = useRef<HTMLDivElement>(null);

  const [photo, setPhoto] = useState<(PreparedPhoto & { url: string }) | null>(null);
  const [reuseAssetId, setReuseAssetId] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [scenery, setScenery] = useState("");
  // "photo" = a dança entra na minha foto (cenário da foto). "video" = eu entro no vídeo do trend (cenário do vídeo).
  // Por defeito "video": é o que se vende (a minha pessoa dentro do vídeo da trend). Só tem efeito onde a trend suporta a troca (swapOn).
  // "max" = Kling Pro 1080p; "normal" = Std 720p, mais barato. Quem vem de um anúncio começa no que o anúncio prometeu (choiceFromLink).
  const [choice, setChoice] = useState<TrendChoice>(DEFAULT_CHOICE);
  const { mode, quality } = choice;
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  // Escolha de pessoa (só quando o backend a oferece): uma foto por pessoa do vídeo, por id. Sem foto = fica como no original.
  const [slots, setSlots] = useState<Record<string, Slot>>({});
  const slotsRef = useRef(slots);
  const slotUploads = useRef<Record<string, { blob: Blob; assetId: string }>>({});
  // Depois de o utilizador mexer nos espaços, a foto do modo "Na minha foto" já não se copia para o primeiro.
  const slotsTouched = useRef(false);
  const uploaded = useRef<{ blob: Blob; assetId: string; key: string } | null>(null);

  useEffect(() => {
    slotsRef.current = slots;
  }, [slots]);
  // Ao sair do ecrã, liberta as pré-visualizações que ainda estiverem abertas.
  useEffect(
    () => () => {
      for (const s of Object.values(slotsRef.current)) if ("photo" in s) URL.revokeObjectURL(s.photo.url);
    },
    [],
  );

  function pick(change: Partial<TrendChoice>) {
    const next = { ...choice, ...change };
    setChoice(next);
    writeChoice(slug, next);
  }

  function adopt(p: PreparedPhoto) {
    countStep("PHOTO");
    setPhoto({ ...p, url: URL.createObjectURL(p.blob) });
    setReuseAssetId(null);
  }

  // Foto guardada antes de ir ao Stripe, ou foto reutilizada de um vídeo anterior ("Refazer").
  useEffect(() => {
    let live = true;
    (async () => {
      // Primeiro o que a pessoa já escolheu neste separador; senão, o que o anúncio prometeu. O regresso do Stripe vem sem o link do anúncio, por isso guarda-se.
      const start = readChoice(slug) ?? choiceFromLink(window.location.search);
      if (start && live) {
        setChoice(start);
        writeChoice(slug, start);
      }
      const reuse = readSession(REUSE_PHOTO_KEY);
      if (reuse) {
        writeSession(REUSE_PHOTO_KEY, null);
        if (live) setReuseAssetId(reuse);
        return;
      }
      if (((await loadOwnDraft(slug)) || readSession(OWN_VIDEO_KEY) === slug) && live) setOwnVideo(true);
      const draft = await loadDraft(slug);
      if (draft && live) {
        if (draft.slots?.length) {
          slotsTouched.current = true;
          setSlots(Object.fromEntries(draft.slots.map((s) => [s.personId, { photo: { blob: s.blob, name: s.name, url: URL.createObjectURL(s.blob) } } as Slot])));
        } else {
          setPhoto({ blob: draft.blob, name: draft.name, url: URL.createObjectURL(draft.blob) });
        }
        setScenery(draft.scenery);
        if (!start && draft.choice) {
          setChoice(draft.choice);
          writeChoice(slug, draft.choice);
        }
      }
    })();
    return () => {
      live = false;
    };
  }, [slug]);

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.url);
  }, [photo]);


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
  // Pessoas com foto (por ordem do vídeo) e o que mostrar em cada espaço.
  const filled = pickOn ? people.filter((p) => slots[p.id] !== undefined) : [];
  const slotViews: Record<string, SlotView> = {};
  for (const p of people) {
    const s = slots[p.id];
    if (s) slotViews[p.id] = "photo" in s ? { kind: "photo", url: s.photo.url } : { kind: "reuse" };
  }
  // O roteiro (MOTION_TRANSFER_SCRIPT) está escondido: cobrava mais moedas e o texto não chega ao fornecedor (memory/decisions.md, ADR-040).
  const normalOn = normalIsCheaper(prices, packs.data);
  const qualityOn = !swapOn && normalOn;
  const jobType = pickOn ? "CHARACTER_REPLACE" : swapOn ? "PERSON_SWAP" : qualityOn && quality === "normal" ? "MOTION_TRANSFER_STD" : "MOTION_TRANSFER";
  const videoPrice = trendModeCost(prices, tpl);
  const watermark = features.data?.watermark ?? null;
  // O servidor vê sozinho se a foto é só do rosto ou de corpo inteiro: aqui não se pede nem se explica nada.
  const anyPhoto = pickOn && features.data?.anyTrendPhoto === true;
  const withScenery = !swapOn && scenery.trim().length > 0;
  /** O que o backend cobra: na escolha de pessoa depende da trend (duração), no resto só do tipo de vídeo. */
  const chargeOf = (p: Record<string, number>) => (pickOn ? trendModeCost(p, tpl) : costOf(p, jobType, withScenery));
  const cost = chargeOf(prices);
  const hasPhoto = pickOn ? filled.length > 0 : photo !== null || reuseAssetId !== null;
  const busy = phase !== "idle";

  /** O rascunho a guardar: as fotos por pessoa (escolha de pessoa) ou a foto única, mais as opções. Nada a guardar = null. */
  function draftToSave(): Parameters<typeof saveDraft>[0] | null {
    const fromSlots = Object.entries(slots).flatMap(([personId, s]) => ("photo" in s ? [{ personId, blob: s.photo.blob, name: s.photo.name }] : []));
    const first = fromSlots[0];
    if (pickOn && first) return { blob: first.blob, name: first.name, slug, scenery, choice, slots: fromSlots };
    if (photo) return { blob: photo.blob, name: photo.name, slug, scenery, choice };
    return null;
  }

  // Rascunho persistido (fotos já reduzidas + opções): sobrevive a recarregamentos, ao login e à ida ao Stripe.
  useEffect(() => {
    const d = draftToSave();
    if (!d) return;
    const id = setTimeout(() => void saveDraft(d), 400);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photo, slots, pickOn, scenery, slug, choice]);

  // Quem já tinha escolhido uma foto antes de ligar a escolha de pessoa (ou vem de "Refazer") não a perde: vai para a primeira pessoa.
  const firstPersonId = people[0]?.id ?? null;
  useEffect(() => {
    if (!pickOn || !firstPersonId || slotsTouched.current || Object.keys(slots).length > 0) return;
    if (photo) setSlots({ [firstPersonId]: { photo: { ...photo, url: URL.createObjectURL(photo.blob) } } });
    else if (reuseAssetId) setSlots({ [firstPersonId]: { reuse: reuseAssetId } });
  }, [pickOn, firstPersonId, photo, reuseAssetId, slots]);

  function putSlot(personId: string, prepared: PreparedPhoto) {
    countStep("PHOTO");
    slotsTouched.current = true;
    setSlots((cur) => {
      const old = cur[personId];
      if (old && "photo" in old) URL.revokeObjectURL(old.photo.url);
      return { ...cur, [personId]: { photo: { ...prepared, url: URL.createObjectURL(prepared.blob) } } };
    });
  }

  function openOwnVideo() {
    setError(null);
    setOwnVideo(true);
    writeSession(OWN_VIDEO_KEY, slug);
  }

  function closeOwnVideo() {
    setOwnVideo(false);
    writeSession(OWN_VIDEO_KEY, null);
    writeSession(FACE_CHECK_KEY, null);
    void clearOwnDraft();
  }

  async function onSlotFile(personId: string, file: File | undefined) {
    if (!file) return;
    setPhotoError(null);
    setError(null);
    try {
      putSlot(personId, await preparePhoto(file));
    } catch (e) {
      setPhotoError(e instanceof PhotoError ? e.message : "Não conseguimos ler esta foto. Use JPEG ou PNG.");
    }
  }

  function clearSlot(personId: string) {
    slotsTouched.current = true;
    setSlots((cur) => {
      const old = cur[personId];
      if (old && "photo" in old) URL.revokeObjectURL(old.photo.url);
      const { [personId]: _gone, ...rest } = cur;
      void _gone;
      return rest;
    });
  }

  async function savePhoto() {
    const d = draftToSave();
    if (d) await saveDraft(d);
  }

  async function generate() {
    if (!tpl || busy) return;
    setError(null);
    countStep("GENERATE");
    await savePhoto();
    if (!(await app.requireAuth("Enviamos-lhe um código de 6 dígitos. A sua foto fica como está."))) return;

    // Dados frescos: o login acabou de acontecer e o saldo/preços podem ainda não estar carregados.
    let fresh: Record<string, number> = {};
    try {
      const [bal, lines] = await Promise.all([app.refreshBalance(), getPricing()]);
      fresh = Object.fromEntries(lines.map((l) => [l.jobType, l.coins]));
      const need = chargeOf(fresh);
      if (need !== null && bal !== null && bal < need) {
        app.openPurchase({ missing: need - bal, cost: need, beforeRedirect: savePhoto });
        return;
      }
    } catch (e) {
      setError(messageFor(e, "generate"));
      return;
    }

    if (!(await app.ensureConsent())) return;

    try {
      let payload: CreateGenerationInput;
      if (pickOn) {
        // Uma foto por pessoa: sobe cada uma (so uma vez, mesmo que a criacao falhe e se repita) e manda os pares por ordem do video.
        const pairs: { personId: string; assetId: string }[] = [];
        for (const p of filled) {
          const s = slots[p.id];
          if (!s) continue;
          if ("reuse" in s) {
            pairs.push({ personId: p.id, assetId: s.reuse });
            continue;
          }
          const cached = slotUploads.current[p.id];
          if (cached && cached.blob === s.photo.blob) {
            pairs.push({ personId: p.id, assetId: cached.assetId });
            continue;
          }
          setPhase("uploading");
          const asset = await uploadPhoto(s.photo.blob, s.photo.name);
          slotUploads.current[p.id] = { blob: s.photo.blob, assetId: asset.id };
          pairs.push({ personId: p.id, assetId: asset.id });
        }
        const [head, ...rest] = pairs;
        if (!head) return;
        payload = {
          type: jobType,
          photoAssetId: head.assetId,
          templateId: tpl.id,
          targetPersonId: head.personId,
          morePeople: rest.length > 0 ? rest.map((q) => ({ personId: q.personId, photoAssetId: q.assetId })) : undefined,
        };
      } else {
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
        payload = {
          type: jobType,
          photoAssetId: assetId,
          templateId: tpl.id,
          sceneryPrompt: swapOn ? undefined : scenery.trim() || undefined,
        };
      }
      setPhase("creating");
      await createGeneration(payload);
      void clearDraft();
      void app.refreshBalance();
      app.toast("Vídeo na fila. Veja o estado em Os meus vídeos.");
      router.push("/videos");
    } catch (e) {
      setPhase("idle");
      if (e instanceof ApiError && e.code === "INSUFFICIENT_COINS") {
        const bal = await app.refreshBalance();
        const need = chargeOf(fresh) ?? 0;
        app.openPurchase({ missing: bal !== null ? Math.max(need - bal, 0) : undefined, cost: need || undefined, beforeRedirect: savePhoto });
        return;
      }
      if (e instanceof ApiError && e.code === "CONSENT_REQUIRED") void app.ensureConsent();
      setError(messageFor(e, "generate"));
    }
  }

  const inFlight = useRef(false);
  function onCta() {
    // O preço está sempre à vista; sem foto, o botão abre a escolha da foto em vez de ficar morto.
    if (!hasPhoto) return stepsRef.current?.querySelector<HTMLInputElement>("input[type=file]:not(:disabled)")?.click();
    if (busy || inFlight.current) return; // trava síncrona: o duplo clique não cria 2 jobs / 2 débitos
    if (status === "authed" && cost !== null && balance !== null && balance < cost) {
      app.openPurchase({ missing: cost - balance, cost, beforeRedirect: savePhoto });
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
      // Com a escolha de pessoa ligada (e so uma pessoa) a foto esta no unico espaco; sem ela, e a foto do ecra.
      const only = pickOn && firstPersonId ? slots[firstPersonId] : undefined;
      let assetId = only ? ("reuse" in only ? only.reuse : null) : reuseAssetId;
      const src = only ? ("photo" in only ? only.photo : null) : photo;
      if (!assetId && src) {
        setPhase("uploading");
        assetId = (await uploadPhoto(src.blob, src.name)).id;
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

  const enough = status === "authed" && cost !== null && balance !== null && balance >= cost;
  let label: string;
  if (busy) label = phase === "uploading" ? "A enviar a foto…" : "A criar o vídeo…";
  else if (enough && cost !== null) label = `Gerar vídeo · ${coinsLabel(cost)}`;
  else if (cost !== null && packs.data) label = `Gerar vídeo · ${priceTag(cost, packs.data)}`;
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

  const example = tpl.landscapePreview ? null : exampleFor(tpl.slug, swapOn ? "video" : "photo");
  const showOwn = ownVideo && ownOffer !== null;
  const firstFilled = filled[0] ? slots[filled[0].id] : undefined;
  const chosenPhoto = firstFilled && "photo" in firstFilled ? firstFilled.photo : photo;
  // O outro modo, numa linha: quem toca em "desde 1,99 €" fica mesmo no que custa 1,99 €.
  const other: { change: Partial<TrendChoice>; label: string; coins: number | null } = swapOn
    ? { change: { mode: "photo", quality: normalOn ? "normal" : "max" }, label: "Mais barato: na minha foto", coins: (normalOn ? prices.MOTION_TRANSFER_STD : prices.MOTION_TRANSFER) ?? null }
    : { change: { mode: "video" }, label: "Entrar na cena original do trend", coins: videoPrice };
  const [otherPrice] = priceParts(other.coins, packs.data);
  const photoPicked = pickOn ? filled.length > 0 : photo !== null;
  const qualities = [
    ["max", "Máxima qualidade", "1080p. Mais nitidez no rosto e na pele. Recomendado para publicar.", prices.MOTION_TRANSFER ?? null],
    ["normal", "Normal", "720p. Bom para experimentar uma trend.", prices.MOTION_TRANSFER_STD ?? null],
  ] as const;

  return (
    <div className="wrap">
      <FlowMarker />
      <div className="gen">
        {example ? (
          <div className="stage-col with-example">
            <TrendWithExample key={tpl.slug} src={tpl.previewUrl} seed={tpl.slug} title={tpl.title} example={example} />
            <div className="stage-info">
              <h1>{tpl.title}</h1>
              <Link href="/" className="link-btn">
                Trocar de trend
              </Link>
              <p className="small muted">O da direita foi feito na app com uma foto. Vídeos gerados por IA.</p>
            </div>
          </div>
        ) : (
        <div className={`stage-col${tpl.landscapePreview ? " wide" : ""}`}>
          <div className={`stage${tpl.landscapePreview ? " wide" : ""}`}>
            <PreviewVideo src={tpl.previewUrl} seed={tpl.slug} autoPlayAlways controls label={tpl.title} />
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
        )}

        {showOwn && (
          <div className="steps-own">
            <button type="button" className="link-btn" onClick={closeOwnVideo}>
              ← Voltar à trend
            </button>
            <FaceSwapFlow offer={ownOffer} slug={slug} startPhoto={chosenPhoto} onPhotoChange={(p) => (people.length === 1 && firstPersonId ? putSlot(firstPersonId, p) : people.length === 0 && adopt(p))} />
          </div>
        )}
        {!showOwn && (
        <div className="steps" ref={stepsRef}>
          {!canVideo && (
            <div className="alert warn" role="note">
              <strong>Nesta trend, a sua cara ainda não entra no vídeo.</strong> A troca de pessoa não está disponível aqui: o vídeo sai com <b>a sua foto a fazer os movimentos</b>, no cenário da sua foto, e o vídeo original
              não aparece. Se quer a sua cara <b>dentro do vídeo do trend</b>, escolha outra trend.{" "}
              <Link href="/" className="link-btn">
                Ver outras trends
              </Link>
            </div>
          )}
          <section aria-label={pickOn ? "As suas fotos" : "A sua foto"}>
            {pickOn ? (
              <PersonPicker people={people} max={Math.max(1, tpl?.maxPeople ?? 1)} slots={slotViews} onFile={(id, f) => void onSlotFile(id, f)} onClear={clearSlot} disabled={busy} />
            ) : reuseAssetId && !photo ? (
              <div className="alert info">
                A usar a foto do vídeo anterior.{" "}
                <button type="button" className="link-btn" onClick={() => setReuseAssetId(null)}>
                  Escolher outra
                </button>
              </div>
            ) : (
              <label
                className={`drop${over ? " over" : ""}${photo ? "" : " empty-top"}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOver(true);
                }}
                onDragLeave={() => setOver(false)}
                onDrop={onDrop}
              >
                <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" onChange={(e) => void onFile(e.target.files?.[0])} aria-label="Escolher foto" />
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photo.url} alt="Pré-visualização da foto escolhida" className={swapOn ? undefined : "portrait"} />
                ) : (
                  <span className="drop-empty">
                    <span className="btn cta">Escolher foto</span>
                    <span className="muted small">{swapOn ? "Toque para escolher uma foto. Rosto de frente, boa luz, só uma pessoa, sem óculos de sol nem nada a tapar a cara." : "Toque para escolher uma foto. Só uma pessoa, boa luz, sem nada a tapar o corpo."}</span>
                  </span>
                )}
              </label>
            )}
            {pickOn && filled.length === 0 && anyPhoto && <p className="note">Uma selfie chega: uma só pessoa, com a cara bem visível.</p>}
            {pickOn && filled.length === 0 && !anyPhoto && <p className="note">Toque num quadrado para escolher a foto. Rosto de frente, boa luz, só uma pessoa em cada foto, sem óculos de sol nem nada a tapar a cara.</p>}
            {canVideo && !(anyPhoto && people.length === 1) && <ModeNote mode={mode} people={people.length} maxOnly={!normalOn} anyPhoto={anyPhoto} />}
            {photoError && (
              <p className="err" role="alert">
                {photoError}
              </p>
            )}
            {ownOffer && mode === "video" && (
              <button type="button" className="link-btn" disabled={busy} onClick={openOwnVideo}>
                Usar um vídeo meu em vez deste
              </button>
            )}
            {!photoPicked && (
              <details className="guide">
                <summary>Que foto serve?</summary>
                <ul>
                  <li>
                    <b>Serve:</b> uma só pessoa, rosto de frente e bem iluminado, nitidez, {swapOn ? "sem óculos de sol nem nada a tapar a cara" : "corpo inteiro ou meio corpo à vista"}.
                  </li>
                  <li>
                    <b>Não serve:</b> grupos, fotos desfocadas ou escuras, rosto de lado ou cortado, filtros pesados.
                  </li>
                  <li>
                    JPEG ou PNG, até {MAX_PHOTO_BYTES / (1024 * 1024)} MB. O vídeo sai na vertical (9:16), pronto para Reels, TikTok e Facebook.
                  </li>
                  <li>Reduzimos a foto no seu telemóvel e removemos a localização. A sua foto só serve para gerar este vídeo.</li>
                </ul>
              </details>
            )}
            {photoPicked && !pickOn && <p className="note">Toque na foto para a trocar.{swapOn ? "" : " É cortada ao centro na vertical, como aqui."}</p>}
          </section>

          {qualityOn && (
            <section aria-labelledby="passo-qualidade">
              <h3 id="passo-qualidade">Qualidade</h3>
              <div className="mode-grid" role="radiogroup" aria-labelledby="passo-qualidade" onKeyDown={onRadioKeys}>
                {qualities.map(([id, title, desc, coins]) => (
                  <button key={id} type="button" role="radio" aria-checked={quality === id} tabIndex={quality === id ? 0 : -1} className={`mode-card${quality === id ? " on" : ""}`} onClick={() => pick({ quality: id })}>
                    <strong>{title}</strong>
                    <span className="small">{desc}</span>
                    <span className="mode-price">{priceTag(coins, packs.data)}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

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
          </section>)}
          {watermark === "ALL" && <p className="note">Os vídeos levam a marca {site.name} no canto. Ao descarregar, o ficheiro mantém a marca.</p>}
          {canVideo && (
            <button type="button" className="link-btn block-link alt-mode" disabled={busy} onClick={() => pick(other.change)}>
              {other.label}
              {otherPrice && <span className="alt-price">{swapOn && normalOn ? "desde " : ""}{otherPrice}</span>}
            </button>
          )}
          {error && <Alert kind="err">{error}</Alert>}
          <div className="cta-bar">
            {status === "authed" && hasPhoto && (
              <div className="row">
                <span>{balance !== null ? `Saldo: ${coinsLabel(balance)}` : "A carregar saldo…"}</span>
                <button type="button" className="link-btn" onClick={() => app.openPurchase({ missing: cost !== null && balance !== null ? Math.max(cost - balance, 0) : undefined, cost: cost ?? undefined, beforeRedirect: savePhoto })}>
                  Comprar moedas
                </button>
              </div>
            )}
            <button type="button" className="btn cta block" disabled={busy} onClick={onCta}>
              {label}
            </button>
            {previewOn && (
              <button type="button" className="link-btn block-link" disabled={busy} onClick={() => void tryPreview()}>
                Experimentar grátis · 1 por conta{watermark === "ALL" || watermark === "PREVIEW" ? ` · com marca ${site.name}` : ""}
              </button>
            )}
            <p className="trust">Se falhar, não paga · IVA incluído · As suas fotos e vídeos são privados.</p>
          </div>
        </div>
        )}
      </div>

    </div>
  );
}

/** O que sai de cada modo, dito por inteiro antes de pagar. */
function ModeNote({ mode, people, maxOnly, anyPhoto }: { mode: "photo" | "video"; people: number; maxOnly: boolean; anyPhoto: boolean }) {
  if (mode === "photo") {
    return (
      <p className="note">
        A dança passa para si, <b>no cenário da sua foto</b>. O vídeo do trend não aparece. {maxOnly ? "Qualidade máxima (1080p). " : ""}Melhor com uma foto de corpo inteiro ou meio corpo.
      </p>
    );
  }
  return (
    <p className="note">
      {people > 1 ? (
        <>
          A sua cara entra <b>no vídeo original</b>: dê uma foto a cada pessoa que quer trocar. O cenário e os movimentos ficam iguais.
        </>
      ) : people === 1 ? (
        // Com a escolha de pessoa o resultado é uma troca de personagem: nao se promete a roupa (ainda nao medida).
        <>
          A sua cara entra <b>no vídeo original</b>, no lugar desta pessoa. O cenário e os movimentos ficam iguais.
        </>
      ) : (
        <>
          A pessoa da sua foto entra <b>no vídeo original</b>, no lugar de quem aparece. O cenário e os movimentos ficam iguais; a roupa é a da sua foto.
        </>
      )}
      {!anyPhoto && " Melhor com uma foto de corpo inteiro, de frente e com boa luz. Uma selfie só do rosto pode dar um resultado diferente."}
    </p>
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
