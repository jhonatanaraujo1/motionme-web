"use client";

import Link from "next/link";
import { useApp } from "@/context/app";
import { getFeatures } from "@/lib/api/endpoints";
import type { CoinPackage, FaceSwapOffer } from "@/lib/api/types";
import { priceTag } from "@/lib/pricing";
import { useResource } from "@/lib/use-resource";

/** O modo só existe quando o servidor o diz, e pode estar em teste só para algumas contas: por isso pergunta-se com a sessão. */
export function useFaceSwapOffer() {
  const { status } = useApp();
  const res = useResource((s) => getFeatures(s, status === "authed"), [status], status !== "loading");
  return { offer: res.data?.faceSwap ?? null, loading: status === "loading" || res.loading, error: res.error, reload: res.reload };
}

/** Desligado, com erro ou antes de se saber: nada. */
const useOffer = (): FaceSwapOffer | null => useFaceSwapOffer().offer;

/** Entrada na página inicial. */
export function FaceSwapEntry({ packs }: { packs: CoinPackage[] | null }) {
  const offer = useOffer();
  return offer && <FaceSwapCard offer={offer} packs={packs} />;
}

export function FaceSwapCard({ offer, packs }: { offer: FaceSwapOffer; packs: CoinPackage[] | null }) {
  return (
    <section className="box fs-entry" aria-labelledby="trocar-rosto">
      <div>
        <h2 id="trocar-rosto">Troque o rosto num vídeo seu</h2>
        <p className="muted small mt">O seu vídeo fica igual, com o rosto da foto que escolher. {priceTag(offer.coins, packs)}</p>
      </div>
      <Link className="btn sec" href="/trocar-rosto">
        Experimentar
      </Link>
    </section>
  );
}

/** Nos Termos, só com o modo ligado. */
export function FaceSwapTerms() {
  const offer = useOffer();
  return offer && <FaceSwapTermsText />;
}

export function FaceSwapTermsText() {
  return (
    <>
      <h2>7.1. Trocar o rosto no seu vídeo</h2>
      <ul>
        <li>Só pode enviar vídeos seus, com direitos sobre a imagem, o som e a música, e com autorização expressa de quem aparece no vídeo e na fotografia. Declara-o em cada pedido, e guardamos essa declaração.</li>
        <li>Não aceitamos menores, figuras públicas, nudez ou conteúdo sexual, nem o uso para enganar, humilhar ou fazer-se passar por outra pessoa.</li>
        <li>Antes de cobrar, o vídeo e a fotografia são verificados automaticamente e podem ser recusados. Se não concordar, escreva-nos: uma pessoa revê a decisão. Várias recusas graves no mesmo dia fecham esta opção até ao dia seguinte.</li>
        <li>O vídeo sai com «Gerado por IA» à vista na imagem. Não a pode tapar, cortar nem apagar.</li>
        <li>Se encontrar um vídeo com a sua imagem feito sem autorização, escreva-nos: retiramo-lo e analisamos a conta.</li>
      </ul>
    </>
  );
}

/** Na Política de Privacidade, só com o modo ligado. */
export function FaceSwapPrivacy() {
  const offer = useOffer();
  return offer && <FaceSwapPrivacyText />;
}

export function FaceSwapPrivacyText() {
  return (
    <>
      <h2>4.1. Trocar o rosto no seu vídeo</h2>
      <ul>
        <li>Tratamos o vídeo que envia (sem a localização nem o modelo do aparelho) e a fotografia, com o seu consentimento expresso, só para verificar o pedido e fazer o vídeo.</li>
        <li>Antes de o vídeo ser feito, um fornecedor de IA verifica a fotografia e algumas imagens do vídeo: quantas pessoas há, se podem ser menores, se há nudez e se há sinais de figura pública. Não identificamos ninguém pela cara. Pode pedir que uma pessoa reveja uma recusa.</li>
        <li>O vídeo e a fotografia são eliminados ao fim de 30 dias, ou logo, se o pedido for recusado por menores, conteúdo sexual ou figuras públicas. Do pedido recusado guardamos só o motivo e a sua declaração.</li>
        <li>Pedimos ao fornecedor que não guarde o pedido e que apague o vídeo gerado ao fim de 2 dias.</li>
      </ul>
    </>
  );
}
