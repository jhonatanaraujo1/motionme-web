import Link from "next/link";
import { PreviewVideo } from "@/components/PreviewVideo";
import type { TemplateView } from "@/lib/api/types";
import { categoryLabel } from "@/lib/categories";

const BADGE: Record<string, { label: string; cls: string }> = {
  NOVO: { label: "NOVO", cls: "tag new" },
  TOP: { label: "TOP", cls: "tag top" },
  EM_ALTA: { label: "EM ALTA", cls: "tag" },
};

/** O cartão inteiro é a ligação (sem botão âmbar: o âmbar fica reservado ao CTA do ecrã de gerar). */
export function TemplateCard({ t, showBadge = true }: { t: TemplateView; showBadge?: boolean }) {
  const badge = showBadge && t.badge ? BADGE[t.badge] : undefined;
  return (
    <Link className="card" href={`/t/${encodeURIComponent(t.slug)}`} aria-label={`Usar a trend ${t.title}`} style={{ textDecoration: "none", color: "inherit" }}>
      <div className={`thumb${t.landscapePreview ? " wide" : ""}`}>
        <PreviewVideo src={t.previewUrl} seed={t.slug} />
        {badge && <span className={badge.cls}>{badge.label}</span>}
        <span className="card-go" aria-hidden="true">
          Fazer o meu
        </span>
      </div>
      <span className="card-name">{t.title}</span>
      <span className="card-kind">{categoryLabel(t.category)}</span>
    </Link>
  );
}
