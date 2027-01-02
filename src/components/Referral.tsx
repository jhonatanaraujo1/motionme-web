"use client";

import Link from "next/link";
import { Alert } from "@/components/Fields";
import { LinesSkeleton } from "@/components/Skeletons";
import { useApp } from "@/context/app";
import { getFeatures, getReferral } from "@/lib/api/endpoints";
import type { ReferralView } from "@/lib/api/types";
import { messageFor } from "@/lib/errors";
import { coinsLabel, formatEur, formatInt } from "@/lib/format";
import { INVITE_KEY, inviteText, inviteUrl, referralRules } from "@/lib/referral";
import { site } from "@/lib/site";
import { readSession } from "@/lib/storage";
import { useResource } from "@/lib/use-resource";

/** Na janela de entrar, só para quem chegou por um convite. */
export function InviteNote() {
  const invited = readSession(INVITE_KEY) !== null;
  const offer = useResource((s) => getFeatures(s), [], invited).data?.referral;
  return invited && offer ? <p className="small muted mt">{inviteText(offer)}</p> : null;
}

/** "Indique e ganhe": o link da pessoa, quantos amigos compraram e as regras. */
export function ReferralScreen() {
  const { status, openLogin } = useApp();
  const mine = useResource((s) => getReferral(s), [status], status === "authed");

  if (status === "anon") {
    return (
      <div className="narrow">
        <div className="empty">
          <h1 style={{ fontSize: 22 }}>Entre para ver o seu convite</h1>
          <button type="button" className="btn cta" onClick={openLogin}>
            Entrar
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="narrow">
      <h1>Indique e ganhe</h1>
      {mine.error != null && <Alert kind="err">{messageFor(mine.error)}</Alert>}
      {mine.data ? <ReferralDetails view={mine.data} /> : mine.error == null && <LinesSkeleton lines={6} />}
    </div>
  );
}

export function ReferralDetails({ view }: { view: ReferralView }) {
  const { toast } = useApp();
  const { offer } = view;
  const url = inviteUrl(typeof window === "undefined" ? site.url : window.location.origin, view.code);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast("Link copiado.");
    } catch {
      toast("Não foi possível copiar. Selecione o link e copie-o.", "bad");
    }
  }

  async function share() {
    if (typeof navigator.share !== "function") return copy();
    try {
      await navigator.share({ title: site.name, text: "Envias uma foto e já estás a dançar. Experimenta:", url });
    } catch (e) {
      // Fechar a folha de partilha é uma escolha, não um erro. Só outra falha cai para copiar.
      if (!(e instanceof DOMException && e.name === "AbortError")) await copy();
    }
  }

  return (
    <>
      <p className="muted mt">
        Ganhe <strong>{coinsLabel(offer.coins)}</strong> por cada amigo que comprar {formatEur(offer.minPurchaseCents)} ou mais.
      </p>

      <section className="form-card" aria-labelledby="convite">
        <h2 id="convite" style={{ fontSize: 22 }}>
          O seu link
        </h2>
        {view.limitReached && <Alert kind="info">Já chegou ao máximo de {offer.maxFriends} amigos. Novos amigos não dão mais moedas.</Alert>}
        <input className="field mt" readOnly value={url} aria-label="O seu link de convite" onFocus={(e) => e.currentTarget.select()} />
        <div className="invite-actions mt">
          <button type="button" className="btn cta" onClick={() => void share()}>
            Partilhar
          </button>
          <button type="button" className="btn sec" onClick={() => void copy()}>
            Copiar link
          </button>
        </div>
        <p className="note">
          Também pode dar só o código: <strong className="invite-code">{view.code}</strong>
        </p>
      </section>

      <section className="form-card" aria-labelledby="resultados">
        <h2 id="resultados" style={{ fontSize: 22 }}>
          Os seus amigos
        </h2>
        <dl className="invite-stats">
          <Stat label="Criaram conta" value={formatInt(view.friendsJoined)} />
          <Stat label="Compra válida" value={formatInt(view.friendsBought)} />
          <Stat label="Moedas ganhas" value={formatInt(view.coinsEarned)} />
        </dl>
        <p className="note">Por privacidade, não mostramos quem são. As moedas aparecem no seu histórico, em <Link href="/moedas">Moedas</Link>.</p>
      </section>

      <section className="form-card" aria-labelledby="regras">
        <h2 id="regras" style={{ fontSize: 22 }}>
          Regras
        </h2>
        <ul className="invite-rules">
          {referralRules(offer).map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <p className="note">
          Regras completas nos <Link href="/termos#indique">Termos</Link>.
        </p>
      </section>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/** Cartão na página da conta. Não aparece com o programa desligado. */
export function ReferralCard() {
  const offer = useResource((s) => getFeatures(s), []).data?.referral;
  if (!offer) return null;
  return (
    <section className="form-card" aria-labelledby="indique">
      <h2 id="indique" style={{ fontSize: 22 }}>
        Indique e ganhe
      </h2>
      <p className="mt">
        Ganhe {coinsLabel(offer.coins)} por cada amigo que comprar {formatEur(offer.minPurchaseCents)} ou mais.
      </p>
      <p className="mt">
        <Link href="/conta/indique" className="btn cta sm">
          Convidar amigos
        </Link>
      </p>
    </section>
  );
}

/** Secção dos Termos. Só existe enquanto o programa está ligado, com os números que o servidor aplica. */
export function ReferralTerms() {
  const offer = useResource((s) => getFeatures(s), []).data?.referral;
  if (!offer) return null;
  return (
    <>
      <h2 id="indique">4.1. Indique e ganhe</h2>
      <ul>
        {referralRules(offer).map((r) => (
          <li key={r}>{r}</li>
        ))}
        <li>Quem convida vê quantos amigos criaram conta e quantos fizeram uma compra que conta, nunca quem são nem o que compraram.</li>
        <li>Partilhe o convite só com quem o queira receber. Se o publicar, diga que ganha moedas com ele. Não é permitido enviá-lo em massa nem anunciá-lo em nosso nome.</li>
        <li>Se houver contas falsas ou outro abuso, podemos não atribuir as moedas ou retirar as que foram ganhas assim.</li>
        <li>Podemos mudar ou terminar o programa a qualquer momento. As moedas já ganhas continuam suas.</li>
      </ul>
    </>
  );
}
