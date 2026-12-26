"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Alert, Field, PasswordField, SpamNotice } from "@/components/Fields";
import { Sheet } from "@/components/Sheet";
import { resendVerification } from "@/lib/api/endpoints";
import { ApiError, messageFor } from "@/lib/errors";
import { isEmail } from "@/lib/validation/password";

export function LoginModal({ onClose, onLogin, message }: { onClose: () => void; onLogin: (email: string, password: string) => Promise<void>; message?: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsVerify, setNeedsVerify] = useState(false);
  const [resent, setResent] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!isEmail(email) || password.length === 0) {
      setError("Indique o email e a palavra-passe.");
      return;
    }
    setBusy(true);
    setError(null);
    setNeedsVerify(false);
    try {
      await onLogin(email.trim(), password);
    } catch (err) {
      setError(messageFor(err, "login"));
      setNeedsVerify(err instanceof ApiError && err.code === "EMAIL_NOT_VERIFIED");
      setBusy(false);
    }
  }

  async function resend() {
    try {
      await resendVerification(email.trim());
      setResent(true);
    } catch (err) {
      setError(messageFor(err));
    }
  }

  return (
    <Sheet title="Entrar" onClose={onClose}>
      <div className="tabs" role="presentation">
        <Link href="/registar" onClick={onClose} className="tab">
          Criar conta
        </Link>
        <span className="tab on" aria-current="page">
          Entrar
        </span>
      </div>
      <form onSubmit={submit} noValidate>
        {message && <p className="muted small">{message}</p>}
        <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" inputMode="email" required />
        <PasswordField label="Palavra-passe" value={password} onChange={setPassword} autoComplete="current-password" />
        {error && <Alert kind="err">{error}</Alert>}
        {needsVerify && (
          <>
            <SpamNotice />
            <p className="small">
              {resent ? (
                <span role="status">Enviámos um novo link.</span>
              ) : (
                <button type="button" className="link-btn" onClick={resend}>
                  Reenviar email de confirmação
                </button>
              )}
            </p>
          </>
        )}
        <button type="submit" className="btn cta block mt" disabled={busy}>
          {busy ? "A entrar…" : "Entrar"}
        </button>
        <p className="center small mt2">
          <Link href="/esqueci-palavra-passe" className="link-btn" onClick={onClose}>
            Esqueci a palavra-passe
          </Link>
        </p>
      </form>
    </Sheet>
  );
}
