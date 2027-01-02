"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { CodeInput } from "@/components/CodeInput";
import { Field, SpamNotice } from "@/components/Fields";
import { trackSignup } from "@/lib/ads";
import { codeLoginRequest } from "@/lib/api/client";
import { requestCode } from "@/lib/api/endpoints";
import { fieldMessages, messageFor } from "@/lib/errors";
import { signupOrigin } from "@/lib/origin";
import { INVITE_KEY } from "@/lib/referral";
import { countStep } from "@/lib/steps";
import { readSession, writeSession } from "@/lib/storage";
import { CODE_COOLDOWN_S, useCooldown } from "@/lib/use-cooldown";
import { isEmail } from "@/lib/validation/password";

interface Props {
  onSignedIn: () => void;
  /** Código de convite escrito à mão (só em /registar): o servidor diz se está errado antes de enviar o email. */
  typedInvite?: string;
  onInviteError?: (message: string | undefined) => void;
  /** Só no pedido de email: por cima do campo e por baixo do botão. */
  intro?: ReactNode;
  footer?: ReactNode;
  /** O código já foi enviado (ou a pessoa voltou atrás para mudar o email): a janela muda de título. */
  onSent?: (sent: boolean) => void;
}

/** Entrar ou criar conta: email, código, feito. O mesmo ecrã para quem já tem conta e para quem não tem; nunca diz qual dos dois é. */
export function EmailCode({ onSignedIn, typedInvite, onInviteError, intro, footer, onSent }: Props) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [wait, setWait] = useCooldown();
  const codeBox = useRef<HTMLDivElement>(null);

  useEffect(() => countStep("EMAIL"), []);
  useEffect(() => {
    if (sent && !busy) codeBox.current?.querySelector("input")?.focus({ preventScroll: true });
  }, [sent, busy]);

  async function send() {
    setBusy(true);
    setError(null);
    setNote(null);
    onInviteError?.(undefined);
    try {
      await requestCode(email.trim(), typedInvite || undefined);
      countStep("CODE");
      if (sent) setNote("Enviámos um código novo. Use o mais recente.");
      setSent(true);
      onSent?.(true);
      setCode("");
      setWait(CODE_COOLDOWN_S);
    } catch (err) {
      const invite = fieldMessages(err).referralCode;
      if (invite && onInviteError) onInviteError(invite);
      else setError(messageFor(err, "code"));
    } finally {
      setBusy(false);
    }
  }

  async function enter(value: string) {
    if (busy) return;
    if (value.length !== 6) {
      setError("O código tem 6 dígitos.");
      return;
    }
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const { created } = await codeLoginRequest({ email: email.trim(), code: value, origin: signupOrigin(), referralCode: typedInvite || readSession(INVITE_KEY) || undefined });
      writeSession(INVITE_KEY, null);
      countStep("SIGNED_IN");
      if (created) trackSignup();
      onSignedIn();
    } catch (err) {
      setError(messageFor(err, "code"));
      setCode("");
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (sent) void enter(code);
    else if (isEmail(email)) void send();
    else setError("Indique um email válido.");
  }

  if (!sent) {
    return (
      <form onSubmit={submit} noValidate>
        {intro}
        <Field label="Email" type="email" inputMode="email" autoComplete="email" value={email} onChange={setEmail} error={error} enterKeyHint="send" required />
        <p className="small muted mt">
          Ao continuar, aceita os{" "}
          <a href="/termos" target="_blank" rel="noopener">
            Termos
          </a>{" "}
          e a{" "}
          <a href="/privacidade" target="_blank" rel="noopener">
            Política de Privacidade
          </a>
          .
        </p>
        <button type="submit" className="btn cta block mt" disabled={busy}>
          {busy ? "A enviar…" : "Receber código"}
        </button>
        {footer}
      </form>
    );
  }

  return (
    <form onSubmit={submit} noValidate>
      <p className="muted">
        Enviámos um código para <strong className="wrap-any">{email.trim()}</strong>.
      </p>
      <div ref={codeBox}>
        <CodeInput value={code} onChange={setCode} onFull={(v) => void enter(v)} error={error} disabled={busy} />
      </div>
      {note && (
        <p className="note" role="status">
          {note}
        </p>
      )}
      <button type="submit" className="btn cta block mt" disabled={busy}>
        {busy ? "A confirmar…" : "Continuar"}
      </button>
      <SpamNotice what="o código" />
      <div className="code-more">
        <button type="button" className="link-btn" onClick={() => void send()} disabled={busy || wait > 0}>
          {wait > 0 ? `Pedir outro código (${wait} s)` : "Pedir outro código"}
        </button>
        <button
          type="button"
          className="link-btn"
          disabled={busy}
          onClick={() => {
            setSent(false);
            onSent?.(false);
            setError(null);
            setNote(null);
          }}
        >
          Mudar o email
        </button>
      </div>
    </form>
  );
}
