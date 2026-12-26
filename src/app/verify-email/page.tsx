"use client";

import { useEffect, useState } from "react";
import { Alert, Field, SpamNotice } from "@/components/Fields";
import { LinesSkeleton } from "@/components/Skeletons";
import { useApp } from "@/context/app";
import { resendVerification, verifyEmail } from "@/lib/api/endpoints";
import { messageFor } from "@/lib/errors";
import { isEmail } from "@/lib/validation/password";

type State = { kind: "checking" } | { kind: "ok" } | { kind: "error"; message: string };

export default function VerifyEmailPage() {
  const { openLogin } = useApp();
  const [state, setState] = useState<State>({ kind: "checking" });
  const [email, setEmail] = useState("");
  const [resent, setResent] = useState(false);
  const [resendError, setResendError] = useState<string | null>(null);

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");
    // O token é de uso único e não deve ficar no histórico nem em Referer: sai do URL de imediato.
    window.history.replaceState(null, "", window.location.pathname);
    if (!token) {
      queueMicrotask(() => setState({ kind: "error", message: "Este link está incompleto. Abra o link do email outra vez ou peça um novo." }));
      return;
    }
    let live = true;
    verifyEmail(token)
      .then(() => live && setState({ kind: "ok" }))
      .catch((e: unknown) => live && setState({ kind: "error", message: messageFor(e) }));
    return () => {
      live = false;
    };
  }, []);

  async function resend() {
    setResendError(null);
    if (!isEmail(email)) {
      setResendError("Indique um email válido.");
      return;
    }
    try {
      await resendVerification(email.trim());
      setResent(true);
    } catch (e) {
      setResendError(messageFor(e));
    }
  }

  return (
    <div className="narrow">
      <div className="form-card">
        <h1 style={{ fontSize: 28 }}>Confirmação de email</h1>
        {state.kind === "checking" && (
          <div className="mt" role="status" aria-label="A confirmar o email">
            <LinesSkeleton lines={3} />
          </div>
        )}
        {state.kind === "ok" && (
          <>
            <Alert kind="ok">Email confirmado. Já pode entrar.</Alert>
            <button type="button" className="btn cta block" onClick={openLogin}>
              Entrar
            </button>
          </>
        )}
        {state.kind === "error" && (
          <>
            <Alert kind="err">{state.message}</Alert>
            {resent ? (
              <>
                <Alert kind="ok">Se o endereço estiver registado, enviámos um novo link.</Alert>
                <SpamNotice />
              </>
            ) : (
              <>
                <Field label="O seu email" type="email" inputMode="email" autoComplete="email" value={email} onChange={setEmail} error={resendError} />
                <button type="button" className="btn sec block mt" onClick={resend}>
                  Reenviar link de confirmação
                </button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
