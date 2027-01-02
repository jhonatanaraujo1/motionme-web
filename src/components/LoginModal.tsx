"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { EmailCode } from "@/components/EmailCode";
import { Alert, Field, PasswordField } from "@/components/Fields";
import { InviteNote } from "@/components/Referral";
import { Sheet } from "@/components/Sheet";
import { loginRequest } from "@/lib/api/client";
import { messageFor } from "@/lib/errors";
import { isEmail } from "@/lib/validation/password";

/** `message` só vem quando a pessoa está a meio de um vídeo: aí falta mesmo só o email. */
export function LoginModal({ onClose, onSignedIn, message }: { onClose: () => void; onSignedIn: () => void; message?: string }) {
  const [withPassword, setWithPassword] = useState(false);
  const [sent, setSent] = useState(false);

  if (withPassword) {
    return (
      <Sheet key="password" title="Entrar com palavra-passe" onClose={onClose}>
        <PasswordForm onSignedIn={onSignedIn} onClose={onClose} onCode={() => setWithPassword(false)} />
      </Sheet>
    );
  }
  return (
    <Sheet key="code" title={sent ? "Escreva o código" : message ? "Falta só o seu email" : "Entrar ou criar conta"} onClose={onClose}>
      <EmailCode
        onSignedIn={onSignedIn}
        onSent={setSent}
        intro={
          <>
            <p className="muted">{message ?? "Enviamos-lhe um código de 6 dígitos. Não precisa de palavra-passe."}</p>
            <InviteNote />
          </>
        }
        footer={
          <p className="center small mt2">
            <button type="button" className="link-btn" onClick={() => setWithPassword(true)}>
              Entrar com palavra-passe
            </button>
          </p>
        }
      />
    </Sheet>
  );
}

function PasswordForm({ onSignedIn, onClose, onCode }: { onSignedIn: () => void; onClose: () => void; onCode: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!isEmail(email) || password.length === 0) {
      setError("Indique o email e a palavra-passe.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await loginRequest(email.trim(), password);
      onSignedIn();
    } catch (err) {
      setError(messageFor(err, "login"));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" inputMode="email" required />
      <PasswordField label="Palavra-passe" value={password} onChange={setPassword} autoComplete="current-password" />
      {error && <Alert kind="err">{error}</Alert>}
      <button type="submit" className="btn cta block mt" disabled={busy}>
        {busy ? "A entrar…" : "Entrar"}
      </button>
      <div className="code-more">
        <button type="button" className="link-btn" onClick={onCode}>
          Receber um código por email
        </button>
        <Link href="/esqueci-palavra-passe" className="link-btn" onClick={onClose}>
          Esqueci a palavra-passe
        </Link>
      </div>
    </form>
  );
}
