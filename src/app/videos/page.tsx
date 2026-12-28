"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { GridSkeleton } from "@/components/Skeletons";
import { VideoCard } from "@/components/VideoCard";
import { useApp } from "@/context/app";
import { getPricing, getTemplates, listGenerations } from "@/lib/api/endpoints";
import type { JobView } from "@/lib/api/types";
import { messageFor } from "@/lib/errors";
import { useResource } from "@/lib/use-resource";

type Filter = "todos" | "prontos" | "a-gerar" | "falhou";
const FILTERS: Array<[Filter, string]> = [
  ["todos", "Todos"],
  ["prontos", "Prontos"],
  ["a-gerar", "A gerar"],
  ["falhou", "Falhou"],
];

// "A finalizar" (pronto no fornecedor, a receber a marca) conta como ativo: a lista continua a atualizar até haver link.
const isActive = (j: JobView) => j.status === "PENDING" || j.status === "PROCESSING" || (j.status === "SUCCEEDED" && j.finalizing === true);

export default function VideosPage() {
  const { status, openLogin, refreshBalance } = useApp();
  const jobs = useResource((s) => listGenerations(50, s), [status], status === "authed");
  const templates = useResource((s) => getTemplates(s), []);
  const pricing = useResource(() => getPricing(), [status], status === "authed");
  const [filter, setFilter] = useState<Filter>("todos");

  const list = jobs.data;
  const anyActive = !!list?.some(isActive);
  const { reload, set } = jobs;

  // Polling leve: 5 s enquanto houver vídeos a gerar; pausa com o separador oculto; abranda após ~1 min e ainda mais em espera.
  useEffect(() => {
    if (!anyActive) return;
    let n = 0;
    let timer: ReturnType<typeof setTimeout>;
    let live = true;
    let waitingOnly = false; // só vídeos em espera (podem ser horas): basta perguntar de minuto a minuto
    const loop = async () => {
      if (!live) return;
      if (document.visibilityState === "visible") {
        try {
          const fresh = await listGenerations(50);
          if (live) {
            set(fresh);
            waitingOnly = fresh.filter(isActive).every((j) => j.delayed === true);
            if (!fresh.some(isActive)) void refreshBalance(); // um estorno pode ter alterado o saldo
          }
        } catch {
          // falha transitória: mantém a lista atual
        }
      }
      n++;
      timer = setTimeout(loop, waitingOnly ? 60_000 : n < 12 ? 5_000 : 15_000);
    };
    timer = setTimeout(loop, 5_000);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [anyActive, set, refreshBalance]);

  // Sem `reload`: esse esvazia a lista enquanto espera.
  const refresh = useCallback(async () => set(await listGenerations(50)), [set]);

  const byId = useMemo(() => new Map((templates.data ?? []).map((t) => [t.id, t])), [templates.data]);
  const baseCost = pricing.data?.find((p) => p.jobType === "MOTION_TRANSFER")?.coins ?? null;

  const shown = (list ?? []).filter((j) => {
    if (filter === "prontos") return j.status === "SUCCEEDED" && !j.expired && !j.finalizing;
    if (filter === "a-gerar") return isActive(j);
    if (filter === "falhou") return j.status === "FAILED";
    return true;
  });

  if (status === "anon") {
    return (
      <div className="narrow">
        <div className="empty">
          <h3>Entre para ver os seus vídeos</h3>
          <p className="muted small">Os vídeos que gerar ficam aqui, com a data limite visível.</p>
          <button type="button" className="btn cta" onClick={openLogin}>
            Entrar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="wrap">
      <div className="libhead">
        <h1>Os meus vídeos</h1>
        <div className="chips" role="group" aria-label="Filtrar vídeos" style={{ padding: 0 }}>
          {FILTERS.map(([key, label]) => (
            <button key={key} type="button" className="chip" aria-pressed={filter === key} onClick={() => setFilter(key)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="mt2" />
      {(status === "loading" || jobs.loading) && !list && <GridSkeleton count={4} />}
      {jobs.error != null && !list && (
        <div className="empty">
          <h3>Não conseguimos carregar os seus vídeos</h3>
          <p className="muted small">{messageFor(jobs.error)}</p>
          <button type="button" className="btn sec" onClick={reload}>
            Tentar de novo
          </button>
        </div>
      )}
      {list && list.length === 0 && (
        <div className="empty">
          <h3>Ainda não tem vídeos</h3>
          <p className="muted small">Escolha uma trend, envie uma foto e o primeiro vídeo aparece aqui.</p>
          <Link className="btn cta" href="/">
            Escolher uma trend
          </Link>
        </div>
      )}
      {list && list.length > 0 && shown.length === 0 && <p className="muted">Nenhum vídeo neste filtro.</p>}
      {shown.length > 0 && (
        <div className="grid">
          {shown.map((j) => (
            <VideoCard key={j.id} job={j} template={j.templateId ? byId.get(j.templateId) : undefined} cost={baseCost} onRefresh={refresh} />
          ))}
        </div>
      )}
    </div>
  );
}
