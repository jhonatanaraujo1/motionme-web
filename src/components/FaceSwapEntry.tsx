"use client";

import Link from "next/link";
import { useState } from "react";
import { useApp } from "@/context/app";
import { getFeatures } from "@/lib/api/endpoints";
import type { FaceSwapOffer } from "@/lib/api/types";
import { useResource } from "@/lib/use-resource";

/** O modo só existe quando o servidor o diz, e pode estar em teste só para algumas contas: por isso pergunta-se com a sessão. */
export function useFaceSwapOffer() {
  const { status } = useApp();
  const res = useResource((s) => getFeatures(s, status === "authed"), [status], status !== "loading");
  const loading = status === "loading" || res.loading;
  const current = res.data?.faceSwap ?? null;
  // Entrar a meio volta a perguntar: até haver resposta vale a anterior, senão o ecrã desaparecia com o vídeo já escolhido.
  const [last, setLast] = useState<FaceSwapOffer | null>(null);
  if (!loading && res.error == null && last !== current) setLast(current);
  return { offer: loading || res.error != null ? last : current, loading, error: res.error, reload: res.reload };
}

/** Desligado, com erro ou antes de se saber: nada. */
const useOffer = (): FaceSwapOffer | null => useFaceSwapOffer().offer;

/** Atalho na página inicial, ao lado dos outros. */
export function FaceSwapEntry() {
  return useOffer() && <FaceSwapCard />;
}

export function FaceSwapCard() {
  return (
    <Link className="tool t-video" href="/trocar-rosto">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
        <path d="M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 20c1-4 4-5 8-5s7 1 8 5M3 8l-1 2 2 1M21 8l1 2-2 1" />
      </svg>
      <strong>Usar um vídeo meu</strong>
      <span>O seu vídeo, com outro rosto</span>
    </Link>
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
