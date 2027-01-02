"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { EmailCode } from "@/components/EmailCode";
import { Field } from "@/components/Fields";
import { useApp } from "@/context/app";
import { getFeatures } from "@/lib/api/endpoints";
import { INVITE_KEY, inviteFrom, inviteText, maskInvite } from "@/lib/referral";
import { readSession } from "@/lib/storage";
import { useResource } from "@/lib/use-resource";

/** Convite que trouxe a pessoa: o do endereço, ou o que ficou guardado neste separador quando entrou no site. */
const startingInvite = () => (typeof window === "undefined" ? "" : (inviteFrom(window.location.search) ?? readSession(INVITE_KEY) ?? ""));

/** A mesma entrada da janela «Entrar ou criar conta», em página própria, com lugar para escrever um código de convite. */
export default function RegisterPage() {
  const { status, toast, refreshBalance } = useApp();
  const router = useRouter();
  const [invite, setInvite] = useState(startingInvite); // o campo só aparece depois de /features, já no browser
  const [inviteError, setInviteError] = useState<string>();
  const offer = useResource((s) => getFeatures(s), []).data?.referral;

  useEffect(() => {
    if (status === "authed") router.replace("/");
  }, [status, router]);

  return (
    <div className="narrow">
      <h1>Entrar ou criar conta</h1>
      <p className="muted mt">Enviamos-lhe um código de 6 dígitos. Não precisa de palavra-passe.</p>
      <div className="form-card">
        {offer && <Field label="Código de convite" optional value={invite} onChange={setInvite} mask={maskInvite} autoComplete="off" error={inviteError} hint={inviteText(offer)} />}
        <EmailCode
          onSignedIn={() => {
            void refreshBalance();
            toast("Já entrou. Escolha um trend para começar.");
          }}
          typedInvite={offer ? invite : undefined}
          onInviteError={setInviteError}
        />
      </div>
    </div>
  );
}
