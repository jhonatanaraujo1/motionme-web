"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Alert, Check, Field, PasswordField, SpamNotice } from "@/components/Fields";
import { useApp } from "@/context/app";
import { trackSignup } from "@/lib/ads";
import { getFeatures, register, resendVerification } from "@/lib/api/endpoints";
import { fieldMessages, messageFor } from "@/lib/errors";
import { signupOrigin } from "@/lib/origin";
import { coinsLabel, formatEur } from "@/lib/format";
import { INVITE_KEY, inviteFrom, maskInvite } from "@/lib/referral";
import { readSession, writeSession } from "@/lib/storage";
import { useResource } from "@/lib/use-resource";
import { maskNif, nifError } from "@/lib/validation/nif";
import { passwordStrength, isEmail } from "@/lib/validation/password";
import { maskPhone, phoneError, toE164 } from "@/lib/validation/phone";

type Errors = Partial<Record<"fullName" | "email" | "password" | "phone" | "nif" | "invite" | "terms" | "adult", string>>;

/** Convite que trouxe a pessoa: o do endereço, ou o que ficou guardado neste separador quando entrou no site. */
const startingInvite = () => (typeof window === "undefined" ? "" : (inviteFrom(window.location.search) ?? readSession(INVITE_KEY) ?? ""));

export default function RegisterPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [nif, setNif] = useState("");
  const [invite, setInvite] = useState(startingInvite); // o campo só aparece depois de /features, já no browser
  const offer = useResource((s) => getFeatures(s), []).data?.referral;
  const [terms, setTerms] = useState(false);
  const [adult, setAdult] = useState(false);
  const [marketing, setMarketing] = useState(false); // opt-in separado, DESMARCADO por defeito
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [autoVerified, setAutoVerified] = useState(false); // so em dev local (sem envio de email)
  const { openLogin } = useApp();

  function validate(): Errors {
    const e: Errors = {};
    if (fullName.trim().split(/\s+/).filter(Boolean).length < 2) e.fullName = "Indique nome e apelido.";
    if (!isEmail(email)) e.email = "Indique um email válido.";
    if (!passwordStrength(password, email).ok) e.password = passwordStrength(password, email).hint ?? "Palavra-passe inválida.";
    const pe = phoneError(phone);
    if (pe) e.phone = pe;
    const ne = nifError(nif);
    if (ne) e.nif = ne;
    if (!terms) e.terms = "Tem de aceitar os Termos e a Política de Privacidade.";
    if (!adult) e.adult = "Tem de declarar que tem 18 anos ou mais.";
    return e;
  }

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    if (busy) return;
    const e = validate();
    setErrors(e);
    setFormError(null);
    if (Object.keys(e).length > 0) return;
    setBusy(true);
    try {
      const res = await register({
        email: email.trim(),
        password,
        fullName: fullName.trim(),
        phone: toE164(phone),
        nif: nif.replace(/\s/g, "") || null,
        origin: signupOrigin(),
        acceptTerms: true,
        adultDeclared: true,
        marketingOptIn: marketing,
        ...(offer && invite ? { referralCode: invite } : {}),
      });
      writeSession(INVITE_KEY, null);
      trackSignup();
      setAutoVerified(res.autoVerified === true);
      setDone(true);
    } catch (err) {
      const fm = fieldMessages(err);
      setErrors({ fullName: fm.fullName, email: fm.email, password: fm.password, phone: fm.phone, nif: fm.nif, invite: fm.referralCode });
      setFormError(messageFor(err, "register"));
    } finally {
      setBusy(false);
    }
  }

  if (done && autoVerified) return <AccountReady email={email.trim()} onLogin={openLogin} />;
  if (done) return <CheckInbox email={email.trim()} />;

  return (
    <div className="narrow">
      <h1>Criar conta</h1>
      <p className="muted mt">Leva um minuto. Enviamos um email para confirmar o endereço.</p>
      <form className="form-card" onSubmit={submit} noValidate>
        <Field label="Nome completo" value={fullName} onChange={setFullName} autoComplete="name" error={errors.fullName} required maxLength={120} />
        <Field label="Email" type="email" inputMode="email" value={email} onChange={setEmail} autoComplete="email" error={errors.email} required />
        <PasswordField label="Palavra-passe" value={password} onChange={setPassword} autoComplete="new-password" meter email={email} error={errors.password} />
        <Field
          label="Telemóvel"
          optional
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={setPhone}
          mask={maskPhone}
          placeholder="+351 9XX XXX XXX"
          autoComplete="tel-national"
          error={errors.phone}
        />
        <Field label="NIF" optional inputMode="numeric" value={nif} onChange={setNif} mask={maskNif} placeholder="123 456 789" error={errors.nif} hint="Só se quiser fatura com NIF." />
        {offer && (
          <Field
            label="Código de convite"
            optional
            value={invite}
            onChange={setInvite}
            mask={maskInvite}
            autoComplete="off"
            error={errors.invite}
            hint={`Quem o convidou ganha ${coinsLabel(offer.coins)} se fizer uma compra de ${formatEur(offer.minPurchaseCents)} ou mais. Não fica a saber quem é nem o que comprou.`}
          />
        )}

        <div className="mt2">
          <Check checked={terms} onChange={setTerms} error={errors.terms}>
            Li e aceito os{" "}
            <Link href="/termos" target="_blank" rel="noopener noreferrer">
              Termos
            </Link>{" "}
            e a{" "}
            <Link href="/privacidade" target="_blank" rel="noopener noreferrer">
              Política de Privacidade
            </Link>
            .
          </Check>
          <Check checked={adult} onChange={setAdult} error={errors.adult}>
            Tenho 18 anos ou mais.
          </Check>
          <Check checked={marketing} onChange={setMarketing}>
            Quero receber novidades e ofertas por email. <span className="tert">(Opcional. Pode retirar quando quiser.)</span>
          </Check>
        </div>

        {formError && <Alert kind="err">{formError}</Alert>}
        <button type="submit" className="btn cta block mt" disabled={busy}>
          {busy ? "A criar conta…" : "Criar conta"}
        </button>
      </form>
    </div>
  );
}

/** Dev local: a conta nasce verificada (AUTH_AUTO_VERIFY_EMAIL). Em producao a API nunca devolve autoVerified=true. */
function AccountReady({ email, onLogin }: { email: string; onLogin: () => void }) {
  return (
    <div className="narrow">
      <div className="form-card center">
        <h1 style={{ fontSize: 28 }}>Conta criada</h1>
        <p className="muted mt">
          A conta <strong>{email}</strong> já está pronta a usar (ambiente de desenvolvimento: sem confirmação por email).
        </p>
        <button type="button" className="btn cta mt2" onClick={onLogin}>
          Entrar
        </button>
      </div>
    </div>
  );
}

function CheckInbox({ email }: { email: string }) {
  const [cooldown, setCooldown] = useState(30);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  async function resend() {
    setMsg(null);
    try {
      await resendVerification(email);
      setCooldown(30);
      setMsg("Enviámos um novo email.");
    } catch (err) {
      setMsg(messageFor(err));
    }
  }

  return (
    <div className="narrow">
      <div className="form-card center">
        <h1 style={{ fontSize: 28 }}>Confirme o seu email</h1>
        <p className="muted mt">
          Se o endereço <strong>{email}</strong> puder ser registado, enviámos-lhe um email com um link de confirmação.
        </p>
        <SpamNotice />
        <button type="button" className="btn sec mt2" onClick={resend} disabled={cooldown > 0}>
          {cooldown > 0 ? `Reenviar email (${cooldown} s)` : "Reenviar email"}
        </button>
        {msg && (
          <p className="note" role="status">
            {msg}
          </p>
        )}
      </div>
    </div>
  );
}
