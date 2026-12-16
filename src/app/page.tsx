"use client";

import { useMemo, useState } from "react";
import { GridSkeleton } from "@/components/Skeletons";
import { TemplateCard } from "@/components/TemplateCard";
import { getCoinPackages, getPricing } from "@/lib/api/endpoints";
import { baseCostOf, entryPack, perVideoCents, videosIn } from "@/lib/pricing";
import { categoryLabel } from "@/lib/categories";
import { coinsLabel, formatEur, formatInt } from "@/lib/format";
import { messageFor } from "@/lib/errors";
import { getTemplates } from "@/lib/api/endpoints";
import { useResource } from "@/lib/use-resource";

export default function Landing() {
  const templates = useResource((s) => getTemplates(s), []);
  const packs = useResource(() => getCoinPackages(), []);
  const pricing = useResource(() => getPricing(), []);
  const base = baseCostOf(pricing.data);
  const entry = entryPack(packs.data);
  const subtitle = [entry && base ? `≈ ${formatEur(perVideoCents(entry, base))} por vídeo` : null, "MB WAY", "Se falhar, não paga"].filter(Boolean).join(" · ");
  const [cat, setCat] = useState("todas");

  const categories = useMemo(() => {
    const set = new Set((templates.data ?? []).map((t) => t.category));
    return ["todas", ...Array.from(set)];
  }, [templates.data]);
  const visible = (templates.data ?? []).filter((t) => cat === "todas" || t.category === cat);

  return (
    <div className="wrap">
      <section className="hero">
        <h1 className="display">
          Envie uma foto.{" "}
          <br className="br-m" />
          <em>Já está a dançar.</em>
        </h1>
        <p className="sub">{subtitle}</p>
      </section>

      {templates.data && templates.data.length > 0 && (
        <div className="chips" role="group" aria-label="Categorias">
          {categories.map((c) => (
            <button key={c} type="button" className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>
              {c === "todas" ? "Todas" : categoryLabel(c)}
            </button>
          ))}
        </div>
      )}

      {templates.loading && <GridSkeleton />}
      {templates.error != null && !templates.loading && (
        <div className="empty">
          <h3>Não conseguimos carregar as trends</h3>
          <p className="muted small">{messageFor(templates.error)}</p>
          <button type="button" className="btn sec" onClick={templates.reload}>
            Tentar de novo
          </button>
        </div>
      )}
      {templates.data && templates.data.length === 0 && (
        <div className="empty">
          <h3>Estamos a preparar novas trends</h3>
          <p className="muted small">Volte daqui a pouco. Vai valer a pena.</p>
        </div>
      )}
      {templates.data && templates.data.length > 0 && <div className="grid">{visible.map((t) => <TemplateCard key={t.id} t={t} />)}</div>}

      <section className="blk" aria-labelledby="como">
        <h2 id="como">Como funciona</h2>
        <div className="steps3">
          <div className="step">
            <b className="n">1</b>
            <h3>Escolha a trend</h3>
            <p className="muted small mt">Dança, cenas de cinema, festas portuguesas.</p>
          </div>
          <div className="step">
            <b className="n">2</b>
            <h3>Envie uma foto</h3>
            <p className="muted small mt">Rosto de frente, boa luz. Veja o custo antes de gerar.</p>
          </div>
          <div className="step">
            <b className="n">3</b>
            <h3>Receba o vídeo</h3>
            <p className="muted small mt">Fica em &quot;Vídeos&quot;, onde vê o estado.</p>
          </div>
        </div>
      </section>

      {packs.data && packs.data.length > 0 && (
        <section className="blk" aria-labelledby="pacotes">
          <h2 id="pacotes">Pacotes de moedas</h2>
          <p className="muted small">Preços finais, em euros, com IVA incluído.</p>
          <div className="packs wide">
            {[...packs.data].sort((a, b) => a.coins - b.coins).map((p) => (
              <div key={p.code} className="pack" style={{ cursor: "default" }}>
                <div className="vids">{base ? `${formatInt(videosIn(p.coins, base))} vídeos` : coinsLabel(p.coins)}</div>
                <div className="small muted">
                  {coinsLabel(p.coins)}
                  {base ? ` · ≈ ${formatEur(perVideoCents(p, base))} por vídeo` : ""}
                </div>
                <div className="price">{formatEur(p.priceCents)}</div>
                <div className="small tert">IVA incluído</div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="blk" aria-labelledby="faq">
        <h2 id="faq">Perguntas frequentes</h2>
        <details>
          <summary>E se o vídeo falhar?</summary>
          <p>Devolvemos as moedas automaticamente e mostramos a mensagem no seu vídeo. Pode tentar de novo com um toque.</p>
        </details>
        <details>
          <summary>Quanto custa cada vídeo?</summary>
          <p>O custo, em moedas, aparece no botão antes de gerar. As moedas compram-se em pacotes, em euros, com IVA incluído. O valor que vê é o valor que paga.</p>
        </details>
        <details>
          <summary>Quanto tempo ficam guardados os vídeos?</summary>
          <p>Mostramos a data limite em cada vídeo, na sua biblioteca. Descarregue quando quiser.</p>
        </details>
        <details>
          <summary>Posso usar a foto de outra pessoa?</summary>
          <p>Só com autorização expressa dessa pessoa, que tem de ter 18 anos ou mais. Aceita isto uma vez, antes do primeiro vídeo.</p>
        </details>
        <details>
          <summary>Posso desistir de uma compra?</summary>
          <p>As moedas são entregues de imediato, por isso, antes de pagar, vamos pedir-lhe que aceite perder o direito de livre resolução de 14 dias. Enviamos a confirmação por email.</p>
        </details>
      </section>
    </div>
  );
}
