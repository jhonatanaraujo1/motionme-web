"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { FaceSwapEntry } from "@/components/FaceSwapEntry";
import { ProofTiles } from "@/components/ProofTiles";
import { GridSkeleton } from "@/components/Skeletons";
import { TemplateCard } from "@/components/TemplateCard";
import { getCoinPackages, getPricing } from "@/lib/api/endpoints";
import { PackGrid } from "@/components/PackGrid";
import { PAY_ONCE_NOTE, splitPacks } from "@/lib/pricing";
import { categoryLabel } from "@/lib/categories";
import { formatEur } from "@/lib/format";
import { messageFor } from "@/lib/errors";
import { getTemplates } from "@/lib/api/endpoints";
import { site } from "@/lib/site";
import { useResource } from "@/lib/use-resource";

export default function Landing() {
  const templates = useResource((s) => getTemplates(s), []);
  const packs = useResource(() => getCoinPackages(), []);
  const pricing = useResource(() => getPricing(), []);
  // Só se promete um "desde" que se possa mesmo pagar por um vídeo.
  const cheapest = splitPacks(packs.data ?? [], pricing.data).singles[0];
  const from = cheapest ? `Desde ${formatEur(cheapest.priceCents)}. ` : "";
  const hasTemplates = (templates.data?.length ?? 0) > 0;
  const [cat, setCat] = useState("todas");

  const categories = useMemo(() => {
    const set = new Set((templates.data ?? []).map((t) => t.category));
    return ["todas", ...Array.from(set)];
  }, [templates.data]);
  const visible = (templates.data ?? []).filter((t) => cat === "todas" || t.category === cat);
  // A etiqueta só diz alguma coisa se distinguir: quando todas são "novas", não se mostra.
  const badges = new Set((templates.data ?? []).map((t) => t.badge ?? ""));
  const showBadge = badges.size > 1;
  // Os vídeos horizontais têm cartão deitado (16:9) e ficam juntos, lado a lado, numa grelha própria.
  const tall = visible.filter((t) => !t.landscapePreview);
  const wide = visible.filter((t) => t.landscapePreview);

  return (
    <div className="wrap home">
      <section className="hero">
        <h1 className="display">Basta uma foto e já está no vídeo.</h1>
        <div className="hero-cta">
          <a className="btn cta" href={hasTemplates ? "#trends" : "#como"}>
            {hasTemplates ? "Escolher uma trend" : "Ver como funciona"}
          </a>
          <span className="small muted">{from}Se falhar, não paga.</span>
        </div>
        <ProofTiles />
        <p className="small muted hero-note">Vídeos feitos na app a partir de uma foto. Gerados por IA.</p>
      </section>

      <section className="tools" aria-label="O que pode fazer">
        <div className="tool-lead">
          <p className="tool-big">{cheapest ? `Vídeos desde ${formatEur(cheapest.priceCents)}` : "Paga só o vídeo que fizer"}</p>
          <p>{PAY_ONCE_NOTE}</p>
          <a className="btn light" href="#pacotes">
            Ver preços
          </a>
        </div>
        <div className="tool-list">
          <a className="tool t-trend" href="#trends">
            <ToolIcon d="M4 5h16v14H4zM10 9l5 3-5 3z" />
            <strong>Entrar numa trend</strong>
            <span>A sua foto dentro da cena original</span>
          </a>
          <FaceSwapEntry />
          <Link className="tool t-foto" href="/t/cantor-e-o-rato?modo=foto">
            <ToolIcon d="M4 4h16v16H4zM4 16l5-5 4 4 3-3 4 4M15 8h.01" />
            <strong>Dar vida à minha foto</strong>
            <span>Os gestos da trend, no seu cenário</span>
          </Link>
        </div>
      </section>

      <div className="row-head" id="trends">
        <h2>Trends</h2>
        {templates.data && templates.data.length > 0 && (
          <div className="chips" role="group" aria-label="Categorias">
            {categories.map((c) => (
              <button key={c} type="button" className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>
                {c === "todas" ? "Todas" : categoryLabel(c)}
              </button>
            ))}
          </div>
        )}
      </div>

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
      {templates.data && templates.data.length > 0 && (
        <>
          <div className="grid">{tall.map((t) => <TemplateCard key={t.id} t={t} showBadge={showBadge} />)}</div>
          {wide.length > 0 && <div className="grid-wide">{wide.map((t) => <TemplateCard key={t.id} t={t} showBadge={showBadge} />)}</div>}
        </>
      )}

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
          <h2 id="pacotes">Preços</h2>
          <p className="muted small">Preços finais, em euros, com IVA incluído.</p>
          <PackGrid packs={packs.data} prices={pricing.data} />
        </section>
      )}

      <section className="blk" aria-labelledby="confianca">
        <h2 id="confianca">Antes de pagar</h2>
        <dl className="facts">
          <div>
            <dt>Se o vídeo falhar, não paga</dt>
            <dd>As moedas voltam sozinhas à sua conta.</dd>
          </div>
          <div>
            <dt>O preço está à vista</dt>
            <dd>Em euros, com IVA incluído, antes de gerar.</dd>
          </div>
          <div>
            <dt>As suas fotos são privadas</dt>
            <dd>
              Servem só para o seu vídeo e são apagadas ao fim de 30 dias. <Link href="/privacidade">Privacidade</Link>
            </dd>
          </div>
          <div>
            <dt>Sabe a quem compra</dt>
            <dd>
              {site.legalComplete && `${site.legalName}, NIF ${site.legalNif}. `}
              <a href={site.complaintsUrl} target="_blank" rel="noopener noreferrer">
                Livro de Reclamações
              </a>
            </dd>
          </div>
        </dl>
      </section>

      <section className="blk" aria-labelledby="faq">
        <h2 id="faq">Perguntas frequentes</h2>
        <details>
          <summary>E se o vídeo falhar?</summary>
          <p>Devolvemos as moedas automaticamente e mostramos a mensagem no seu vídeo. Pode tentar de novo com um toque.</p>
        </details>
        <details>
          <summary>Quanto custa cada vídeo?</summary>
          <p>O preço aparece no botão antes de gerar. Pode comprar só um vídeo ou um combo, em que cada vídeo sai mais barato. Os preços são em euros, com IVA incluído.</p>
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
          <p>As moedas são entregues de imediato, por isso, ao pagar, aceita perder o direito de livre resolução de 14 dias. Enviamos a confirmação por email.</p>
        </details>
      </section>
    </div>
  );
}

function ToolIcon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
