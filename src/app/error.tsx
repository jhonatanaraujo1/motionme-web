"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="narrow">
      <div className="empty" role="alert">
        <h3>Algo correu mal</h3>
        <p className="muted small">Já fomos avisados. Tente de novo.</p>
        <button type="button" className="btn cta" onClick={reset}>
          Tentar de novo
        </button>
      </div>
    </div>
  );
}
