"use client";

import { useState } from "react";
import { Alert, Check } from "@/components/Fields";
import { Sheet } from "@/components/Sheet";
import { acceptConsent } from "@/lib/api/endpoints";
import { messageFor } from "@/lib/errors";
import type { ConsentStatus } from "@/lib/api/types";

/** Consentimento (texto e versão vêm do backend). É aqui, e só aqui, que se declara a idade e se autoriza o uso da imagem. Obrigatório antes da primeira geração; volta a pedir se a versão mudar. */
export function ConsentSheet({ consent, onClose, onAccepted }: { consent: ConsentStatus; onClose: () => void; onAccepted: () => void }) {
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept() {
    setBusy(true);
    setError(null);
    try {
      await acceptConsent(consent.version);
      onAccepted();
    } catch (err) {
      setError(messageFor(err));
      setBusy(false);
    }
  }

  return (
    <Sheet title="Antes de gerar o seu vídeo" onClose={onClose}>
      <div className="consent-text" tabIndex={0} aria-label="Texto do consentimento">
        {consent.text.split("\n").filter((l) => l.trim()).map((line, i) => (
          <p key={i}>{line}</p>
        ))}
      </div>
      <p className="small muted">
        Ver a <a href="/privacidade" target="_blank" rel="noopener">Política de Privacidade</a> e os <a href="/termos" target="_blank" rel="noopener">Termos</a>.
      </p>
      <Check checked={checked} onChange={setChecked}>
        Li e aceito. Tenho 18 anos ou mais, tenho autorização de quem aparece e autorizo o uso da imagem para fazer o vídeo.
      </Check>
      {error && <Alert kind="err">{error}</Alert>}
      <button type="button" className="btn cta block" disabled={!checked || busy} onClick={accept}>
        {busy ? "A guardar…" : "Aceitar e continuar"}
      </button>
    </Sheet>
  );
}
