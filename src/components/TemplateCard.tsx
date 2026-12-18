import Link from "next/link";
import { PreviewVideo } from "@/components/PreviewVideo";
import type { TemplateView } from "@/lib/api/types";

const BADGE: Record<string, { label: string; cls: string }> = {
  NOVO: { label: "NOVO", cls: "tag new" },
  TOP: { label: "TOP", cls: "tag top" },
  EM_ALTA: { label: "EM ALTA", cls: "tag" },
};

/** O cartão inteiro é a ligação (sem botão âmbar: o âmbar fica reservado ao CTA do ecrã de gerar). */
export function TemplateCard({ t }: { t: TemplateView }) {
  const badge = t.badge ? BADGE[t.badge] : undefined;
  return (
    <Link className="card" href={`/t/${encodeURIComponent(t.slug)}`} aria-label={`Usar a trend ${t.title}`} style={{ textDecoration: "none", color: "inherit" }}>
      <div className={`thumb${t.landscapePreview ? " wide" : ""}`}>
        <PreviewVideo src={t.previewUrl} seed={t.slug} />
        {badge && <span className={badge.cls}>{badge.label}</span>}
        <span className="big">{t.title}</span>
      </div>
    </Link>
  );
}
