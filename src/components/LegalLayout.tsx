import type { ReactNode } from "react";
import { site } from "@/lib/site";

export function LegalLayout({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <article className="legal">
      <h1>{title}</h1>
      <p className="small tert">Última atualização: {updated}</p>
      {!site.legalComplete && (
        <div className="alert warn" role="note">
          Versão de trabalho, em revisão jurídica antes do lançamento. Os dados da entidade responsável serão preenchidos na versão final.
        </div>
      )}
      {children}
    </article>
  );
}
