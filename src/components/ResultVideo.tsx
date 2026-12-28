"use client";

import { useState } from "react";
import { site } from "@/lib/site";

/** Leitor de um vídeo pronto. Se o ficheiro não abrir (link caducado, ligação em baixo), diz o que fazer em vez de ficar preto. */
export function ResultVideo({ src, label, onRetry }: { src: string; label: string; onRetry: () => unknown }) {
  // Guarda o endereço que falhou: com um endereço novo o leitor volta sozinho.
  const [failed, setFailed] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  const [busy, setBusy] = useState(false);

  async function retry() {
    setBusy(true);
    try {
      await onRetry();
    } catch {
      // O leitor tenta na mesma: se não der, esta mensagem volta, já com o contacto.
    } finally {
      setBusy(false);
      setTries((n) => n + 1);
      setFailed(null);
    }
  }

  if (failed === src) {
    return (
      <div className="video-fail" role="alert">
        <p className="small">
          {tries === 0 ? (
            "Não conseguimos abrir o vídeo agora."
          ) : (
            <>
              O vídeo continua sem abrir. Escreva para <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a> e resolvemos.
            </>
          )}
        </p>
        <button type="button" className="btn sec sm" onClick={() => void retry()} disabled={busy}>
          Tentar de novo
        </button>
      </div>
    );
  }
  return <video key={tries} src={src} controls playsInline preload="metadata" aria-label={label} onError={() => setFailed(src)} />;
}
