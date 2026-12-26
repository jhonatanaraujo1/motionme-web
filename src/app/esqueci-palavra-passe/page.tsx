"use client";

import { useState, type ClipboardEvent, type FormEvent } from "react";
import { Alert, Field, PasswordField, SpamNotice } from "@/components/Fields";
import { useApp } from "@/context/app";
import { forgotPassword, resetPassword } from "@/lib/api/endpoints";
import { fieldMessages, messageFor } from "@/lib/errors";
import { isEmail, passwordStrength } from "@/lib/validation/password";

type Step = "email" | "code" | "done";

export default function ForgotPasswordPage() {
  const { openLogin } = useApp();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({});

  async function requestCode(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!isEmail(email)) {
      setFieldErr({ email: "Indique um email válido." });
      return;
    }
    setBusy(true);
    setError(null);
    setFieldErr({});
    try {
      await forgotPassword(email.trim());
      setStep("code"); // resposta uniforme: não revela se o email existe
    } catch (err) {
      setError(messageFor(err));
    } finally {
      setBusy(false);
    }
  }

  async function reset(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const fe: Record<string, string> = {};
    if (!/^\d{6}$/.test(code)) fe.code = "O código tem 6 dígitos.";
    if (!passwordStrength(password, email).ok) fe.newPassword = passwordStrength(password, email).hint ?? "Palavra-passe inválida.";
    setFieldErr(fe);
    setError(null);
    if (Object.keys(fe).length > 0) return;
    setBusy(true);
    try {
      await resetPassword(email.trim(), code, password);
      setStep("done");
    } catch (err) {
      setFieldErr(fieldMessages(err));
      setError(messageFor(err));
    } finally {
      setBusy(false);
    }
  }

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const digits = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (digits) {
      e.preventDefault();
      setCode(digits);
    }
  };

  return (
    <div className="narrow">
      <h1>Esqueci a palavra-passe</h1>
      {step === "email" && (
        <form className="form-card" onSubmit={requestCode} noValidate>
          <p className="muted">Indique o email da conta. Enviamos um código de 6 dígitos.</p>
          <Field label="Email" type="email" inputMode="email" autoComplete="email" value={email} onChange={setEmail} error={fieldErr.email} />
          {error && <Alert kind="err">{error}</Alert>}
          <button type="submit" className="btn cta block mt" disabled={busy}>
            {busy ? "A enviar…" : "Enviar código"}
          </button>
        </form>
      )}
      {step === "code" && (
        <form className="form-card" onSubmit={reset} noValidate>
          <Alert kind="info">Se o email tiver conta, enviámos um código de 6 dígitos. O código expira em pouco tempo.</Alert>
          <SpamNotice what="o código" />
          <label className="lbl" htmlFor="code">
            Código de 6 dígitos
          </label>
          <input
            id="code"
            className="field code-input"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            onPaste={onPaste}
            aria-invalid={fieldErr.code ? true : undefined}
            aria-describedby={fieldErr.code ? "code-e" : undefined}
            placeholder="······"
          />
          {fieldErr.code && (
            <p id="code-e" className="err" role="alert">
              {fieldErr.code}
            </p>
          )}
          <PasswordField label="Nova palavra-passe" value={password} onChange={setPassword} autoComplete="new-password" meter email={email} error={fieldErr.newPassword} />
          {error && <Alert kind="err">{error}</Alert>}
          <button type="submit" className="btn cta block mt" disabled={busy}>
            {busy ? "A guardar…" : "Guardar nova palavra-passe"}
          </button>
          <button type="button" className="link-btn mt" onClick={() => setStep("email")}>
            Pedir outro código
          </button>
        </form>
      )}
      {step === "done" && (
        <div className="form-card">
          <Alert kind="ok">Palavra-passe alterada. Já pode entrar.</Alert>
          <button type="button" className="btn cta block" onClick={openLogin}>
            Entrar
          </button>
        </div>
      )}
    </div>
  );
}
