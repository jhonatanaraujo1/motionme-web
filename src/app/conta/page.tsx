"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { CodeInput } from "@/components/CodeInput";
import { Alert, Check, Field, PasswordField } from "@/components/Fields";
import { LinesSkeleton } from "@/components/Skeletons";
import { ReferralCard } from "@/components/Referral";
import { Sheet } from "@/components/Sheet";
import { useApp } from "@/context/app";
import { changePassword, deleteAccount, exportData, getConsent, getProfile, requestCode, setNotifications, updateProfile } from "@/lib/api/endpoints";
import type { Profile } from "@/lib/api/types";
import { fieldMessages, messageFor } from "@/lib/errors";
import { coinsLabel } from "@/lib/format";
import { CODE_COOLDOWN_S, useCooldown } from "@/lib/use-cooldown";
import { useResource, type Resource } from "@/lib/use-resource";
import { maskNif, nifError } from "@/lib/validation/nif";
import { site } from "@/lib/site";
import { passwordStrength } from "@/lib/validation/password";
import { maskPhone, phoneError, toE164 } from "@/lib/validation/phone";

export default function AccountPage() {
  const { status, openLogin } = useApp();
  if (status === "anon") {
    return (
      <div className="narrow">
        <div className="empty">
          <h3>Entre para ver a sua conta</h3>
          <button type="button" className="btn cta" onClick={openLogin}>
            Entrar
          </button>
        </div>
      </div>
    );
  }
  if (status === "loading") {
    return (
      <div className="narrow" aria-busy="true">
        <LinesSkeleton lines={6} />
      </div>
    );
  }
  return <Account />;
}

function Account() {
  const profile = useResource(() => getProfile(), []);
  const hasPassword = profile.data?.hasPassword !== false;
  return (
    <div className="wrap" style={{ maxWidth: 760 }}>
      <h1 className="mt2">A minha conta</h1>
      <ProfileSection profile={profile} />
      {hasPassword ? <PasswordSection /> : <NoPasswordSection />}
      <WalletSection />
      <ReferralCard />
      <DataSection email={profile.data?.email} hasPassword={hasPassword} />
    </div>
  );
}

function ProfileSection({ profile }: { profile: Resource<Profile> }) {
  return (
    <section className="form-card" aria-labelledby="perfil">
      <h2 id="perfil" style={{ fontSize: 22 }}>
        Perfil
      </h2>
      {profile.loading && !profile.data && <LinesSkeleton lines={4} />}
      {profile.error != null && <Alert kind="err">{messageFor(profile.error)}</Alert>}
      {profile.data && <ProfileForm profile={profile.data} onSaved={profile.set} />}
      {profile.data && <NotifyToggle initial={profile.data.notifyReady !== false} />}
    </section>
  );
}

function ProfileForm({ profile, onSaved }: { profile: Profile; onSaved: (p: Profile) => void }) {
  const [fullName, setFullName] = useState(profile.fullName ?? "");
  const [phone, setPhone] = useState(maskPhone(profile.phone ?? ""));
  const [nif, setNif] = useState(maskNif(profile.nif ?? ""));
  const [marketing, setMarketing] = useState(profile.marketingOptIn);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    const fe: Record<string, string> = {};
    if (fullName.trim().split(/\s+/).filter(Boolean).length < 2) fe.fullName = "Indique nome e apelido.";
    const pe = phoneError(phone);
    if (pe) fe.phone = pe;
    const ne = nifError(nif);
    if (ne) fe.nif = ne;
    setErrors(fe);
    setMsg(null);
    if (Object.keys(fe).length > 0) return;
    setBusy(true);
    try {
      const saved = await updateProfile({ fullName: fullName.trim(), phone: toE164(phone), nif: nif.replace(/\s/g, "") || null, marketingOptIn: marketing });
      onSaved(saved);
      setMsg({ kind: "ok", text: "Dados guardados." });
    } catch (err) {
      setErrors(fieldMessages(err));
      setMsg({ kind: "err", text: messageFor(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} noValidate>
      <p className="muted small mt">
        {profile.email} · {profile.emailVerified ? "email confirmado" : "email por confirmar"}
      </p>
      <Field label="Nome completo" value={fullName} onChange={setFullName} autoComplete="name" error={errors.fullName} maxLength={120} />
      <div className="row2">
        <Field label="Telemóvel" optional type="tel" inputMode="tel" value={phone} onChange={setPhone} mask={maskPhone} placeholder="+351 9XX XXX XXX" autoComplete="tel-national" error={errors.phone} />
        <Field label="NIF" optional inputMode="numeric" value={nif} onChange={setNif} mask={maskNif} placeholder="123 456 789" error={errors.nif} />
      </div>
      <Check checked={marketing} onChange={setMarketing}>
        Quero receber novidades e ofertas por email.
      </Check>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      <button type="submit" className="btn cta" disabled={busy}>
        {busy ? "A guardar…" : "Guardar"}
      </button>
    </form>
  );
}

function NotifyToggle({ initial }: { initial: boolean }) {
  const { toast } = useApp();
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function change(v: boolean) {
    const before = on;
    setOn(v);
    setBusy(true);
    try {
      await setNotifications(v);
      toast(v ? "Vamos avisá-lo por email quando o vídeo estiver pronto." : "Aviso por email desativado.");
    } catch (err) {
      setOn(before);
      toast(messageFor(err), "bad");
    } finally {
      setBusy(false);
    }
  }

  return (
    <fieldset className="form-card" aria-labelledby="notificacoes" disabled={busy} style={{ border: 0, padding: 0 }}>
      <h2 id="notificacoes" style={{ fontSize: 22 }}>
        Notificações
      </h2>
      <Check checked={on} onChange={(v) => void change(v)}>
        Avisar-me por email quando um vídeo ficar pronto.
      </Check>
      <p className="muted small">É uma mensagem de serviço sobre um pedido seu, não é publicidade. Pode desativá-la aqui a qualquer momento.</p>
    </fieldset>
  );
}

function PasswordSection() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!current) return setMsg({ kind: "err", text: "Indique a palavra-passe atual." });
    const s = passwordStrength(next);
    if (!s.ok) return setMsg({ kind: "err", text: s.hint ?? "Nova palavra-passe inválida." });
    setBusy(true);
    try {
      await changePassword(current, next);
      setCurrent("");
      setNext("");
      setMsg({ kind: "ok", text: "Palavra-passe alterada." });
    } catch (err) {
      setMsg({ kind: "err", text: messageFor(err, "password") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="form-card" aria-labelledby="senha">
      <h2 id="senha" style={{ fontSize: 22 }}>
        Alterar palavra-passe
      </h2>
      <form onSubmit={submit} noValidate>
        <PasswordField label="Palavra-passe atual" value={current} onChange={setCurrent} autoComplete="current-password" />
        <PasswordField label="Nova palavra-passe" value={next} onChange={setNext} autoComplete="new-password" meter />
        {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
        <button type="submit" className="btn sec mt" disabled={busy}>
          {busy ? "A alterar…" : "Alterar palavra-passe"}
        </button>
      </form>
    </section>
  );
}

/** Conta criada só com o email: entra com um código. A palavra-passe é uma escolha, não uma falta. */
function NoPasswordSection() {
  return (
    <section className="form-card" aria-labelledby="senha">
      <h2 id="senha" style={{ fontSize: 22 }}>
        Como entra na conta
      </h2>
      <p className="mt">Com um código de 6 dígitos que enviamos para o seu email. Não precisa de palavra-passe.</p>
      <p className="mt">
        <Link href="/esqueci-palavra-passe" className="link-btn">
          Prefiro criar uma palavra-passe
        </Link>
      </p>
    </section>
  );
}

function WalletSection() {
  const { balance } = useApp();
  return (
    <section className="form-card" aria-labelledby="moedas">
      <h2 id="moedas" style={{ fontSize: 22 }}>
        Moedas
      </h2>
      <p className="mt">
        Saldo: <strong>{balance === null ? "…" : coinsLabel(balance)}</strong>
      </p>
      <p className="mt">
        <Link href="/moedas" className="btn cta sm">
          Preços e histórico de compras
        </Link>
      </p>
    </section>
  );
}

function DataSection({ email, hasPassword }: { email?: string; hasPassword: boolean }) {
  const { logout, balance, toast } = useApp();
  const router = useRouter();
  const consent = useResource(() => getConsent(), []);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function doExport() {
    setExporting(true);
    setExportError(null);
    try {
      const data = await exportData();
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${site.slug}-os-meus-dados.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (err) {
      setExportError(messageFor(err));
    } finally {
      setExporting(false);
    }
  }

  return (
    <section className="form-card" aria-labelledby="dados">
      <h2 id="dados" style={{ fontSize: 22 }}>
        Os meus dados
      </h2>
      <p className="muted small mt">
        Consentimento para gerar vídeos:{" "}
        {consent.data ? (consent.data.accepted ? `aceite (versão ${consent.data.version})` : "ainda não aceite") : consent.loading ? "a carregar…" : "indisponível"}.
      </p>
      <div className="mt" style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <button type="button" className="btn sec" onClick={doExport} disabled={exporting}>
          {exporting ? "A preparar…" : "Exportar os meus dados"}
        </button>
        <button type="button" className="btn danger" onClick={() => setDeleting(true)}>
          Apagar conta
        </button>
      </div>
      {exportError && <Alert kind="err">{exportError}</Alert>}
      <p className="note">A exportação inclui perfil, consentimentos, movimentos de moedas e vídeos (sem os ficheiros).</p>
      {deleting && (
        <DeleteSheet
          balance={balance}
          codeTo={hasPassword ? undefined : email}
          onClose={() => setDeleting(false)}
          onDeleted={async () => {
            await logout();
            toast("Conta apagada.");
            router.replace("/");
          }}
        />
      )}
    </section>
  );
}

/** `codeTo`: a conta não tem palavra-passe, por isso confirma com um código enviado para este email. */
function DeleteSheet({ balance, codeTo, onClose, onDeleted }: { balance: number | null; codeTo?: string; onClose: () => void; onDeleted: () => Promise<void> }) {
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [wait, setWait] = useCooldown();
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ready = ok && (codeTo ? code.length === 6 : password !== "");

  async function sendCode(to: string) {
    setError(null);
    try {
      await requestCode(to);
      setWait(CODE_COOLDOWN_S);
    } catch (err) {
      setError(messageFor(err, "code"));
    }
  }

  async function confirm() {
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      await deleteAccount(codeTo ? { code } : { password });
      await onDeleted();
    } catch (err) {
      setError(messageFor(err, "delete"));
      setCode("");
      setBusy(false);
    }
  }

  return (
    <Sheet title="Apagar conta" onClose={onClose}>
      <Alert kind="warn">
        Esta ação não se pode desfazer. {balance ? <>As {coinsLabel(balance)} que ainda não usou perdem-se.</> : "As moedas por usar perdem-se."} Os seus vídeos e fotos são apagados. Os registos de compras mantêm-se, sem dados que o identifiquem, por obrigação fiscal.
      </Alert>
      {codeTo ? (
        <>
          <p className="muted">
            Para confirmar que é você, enviamos um código para <strong className="wrap-any">{codeTo}</strong>.
          </p>
          <button type="button" className="btn sec block mt" onClick={() => void sendCode(codeTo)} disabled={wait > 0}>
            {wait > 0 ? `Código enviado (${wait} s)` : "Enviar código"}
          </button>
          <CodeInput value={code} onChange={(v) => { setCode(v); setError(null); }} />
        </>
      ) : (
        <PasswordField label="Confirme com a sua palavra-passe" value={password} onChange={(v) => { setPassword(v); setError(null); }} autoComplete="current-password" />
      )}
      <Check checked={ok} onChange={setOk}>
        Percebo que perco as moedas por usar e que a conta será apagada.
      </Check>
      {error && <Alert kind="err">{error}</Alert>}
      <button type="button" className="btn danger block" disabled={!ready || busy} onClick={confirm}>
        {busy ? "A apagar…" : "Apagar a minha conta"}
      </button>
      <button type="button" className="btn ghost block mt" onClick={onClose}>
        Cancelar
      </button>
    </Sheet>
  );
}
