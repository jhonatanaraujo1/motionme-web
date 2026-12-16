import type { ReactNode } from "react";

export function LegalLayout({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <article className="legal">
      <h1>{title}</h1>
      <p className="small tert">Última atualização: {updated}</p>
      <div className="alert warn" role="note">
        Versão de trabalho, em revisão jurídica antes do lançamento. Os dados da entidade responsável serão preenchidos na versão final.
      </div>
      {children}
    </article>
  );
}
