/** Tipos espelham os DTOs do backend (Dtos.kt, JobView, CoinPackage, PaymentView, TemplateView, LedgerEntry). */
import type { SignupOrigin } from "@/lib/origin";

export interface TemplateView {
  id: string;
  slug: string;
  title: string;
  category: string;
  badge: "NOVO" | "TOP" | "EM_ALTA" | null;
  previewUrl: string;
  durationSeconds: number;
  /** true = esta trend oferece "No vídeo do trend" (troca de pessoa). */
  supportsSwap?: boolean;
  /** true = o vídeo de pré-visualização é horizontal (16:9): o cartão desenha-se deitado, sem barras pretas. */
  landscapePreview?: boolean;
  /**
   * Quem aparece no vídeo e pode ser substituído (cada um com a sua cara). Só vem preenchido quando a escolha de pessoa está
   * ligada no backend; vazio/ausente = o ecrã é o de sempre.
   */
  people?: PersonView[];
  /** Quantas dessas pessoas se podem trocar de uma vez, cada uma com a sua foto (0/ausente = sem escolha de pessoa). */
  maxPeople?: number;
  /** Moedas de "No vídeo do trend" nesta trend (os vídeos com mais de 8 s custam mais). É o que o backend cobra. */
  pickCoins?: number | null;
}

/** Uma pessoa do vídeo do trend. `thumbUrl` é um caminho do nosso próprio site (/pessoas/….jpg). */
export interface PersonView {
  id: string;
  position: number;
  label: string;
  thumbUrl: string;
}

/** O que o ecrã precisa de saber para não prometer o que o produto não faz. `watermark`: ALL, PREVIEW ou OFF. */
export interface FeaturesView {
  watermark: "ALL" | "PREVIEW" | "OFF";
  /** Regras do "Indique e ganhe". Ausente ou null = programa desligado: nenhum ecrã o mostra. */
  referral?: ReferralOffer | null;
  /** "Trocar o rosto no seu vídeo". Ausente ou null = desligado: nenhum ecrã o mostra. */
  faceSwap?: FaceSwapOffer | null;
  /** true = nos trends serve qualquer foto: só do rosto (fica o corpo do vídeo) ou de corpo inteiro. A app vê sozinha qual é. */
  anyTrendPhoto?: boolean;
}

export interface FaceSwapOffer {
  coins: number;
  minSeconds: number;
  /** Só se usam os primeiros segundos do vídeo, até aqui. */
  maxSeconds: number;
  maxVideoBytes: number;
  /** Texto e versão do que a pessoa declara em cada pedido. */
  declaration: { version: string; text: string };
}

export interface UploadTicket {
  id: string;
  partBytes: number;
  parts: number;
}

export interface OwnVideo {
  id: string;
  durationSeconds: number;
}

export type RefusalReason = "MINOR" | "SEXUAL_CONTENT" | "PUBLIC_FIGURE" | "PHOTO_FACE_COUNT" | "VIDEO_NO_FACE" | "VIDEO_MANY_FACES";

/** Verificação do vídeo e da foto, antes de cobrar. ERROR = não se conseguiu verificar (não é uma recusa). */
export interface FaceCheck {
  id: string;
  status: "PENDING" | "PASSED" | "REFUSED" | "ERROR";
  reason: RefusalReason | null;
  photoAssetId: string;
  videoAssetId: string;
}

export interface ReferralOffer {
  coins: number;
  minPurchaseCents: number;
  maxFriends: number;
}

/** GET /referrals: o convite da própria pessoa. Só contagens, nunca quem são os amigos. */
export interface ReferralView {
  code: string;
  offer: ReferralOffer;
  friendsJoined: number;
  friendsBought: number;
  coinsEarned: number;
  limitReached: boolean;
}

export interface CoinPackage {
  code: string;
  name: string;
  coins: number;
  priceCents: number;
  currency: string;
}

export interface PriceLine {
  jobType: string;
  coins: number;
}

export type JobStatus = "PENDING" | "PROCESSING" | "SUCCEEDED" | "FAILED";
export type JobType = "MOTION_TRANSFER" | "MOTION_TRANSFER_SCRIPT" | "PERSON_SWAP" | "MOTION_TRANSFER_STD" | "CHARACTER_REPLACE" | "FACE_SWAP_VIDEO";

export interface JobView {
  id: string;
  type: JobType;
  status: JobStatus;
  photoAssetId: string;
  templateId: string | null;
  coinsCharged: number;
  resultUrl: string | null;
  failureReason: string | null;
  createdAt: string;
  expiresAt: string | null;
  expired: boolean;
  /** true = o vídeo já saiu do fornecedor e está a receber a marca MotionMe (segundos): ainda sem link, mas não está expirado. */
  finalizing?: boolean;
  /** true = o vídeo está à espera de vaga e segue sozinho (até 24 horas; depois as moedas voltam). */
  delayed?: boolean;
  /** false = a pessoa desligou o aviso "vídeo pronto": não se lhe promete um email. */
  emailWhenReady?: boolean;
}

export interface AssetView {
  id: string;
  kind: "PHOTO" | "REFERENCE_VIDEO";
  contentType: string;
  sizeBytes: number;
}

export interface Profile {
  email: string;
  fullName: string | null;
  phone: string | null;
  nif: string | null;
  marketingOptIn: boolean;
  emailVerified: boolean;
  createdAt: string;
  /** Avisar por email quando um vídeo fica pronto (mensagem de serviço). */
  notifyReady?: boolean;
}

export interface ConsentStatus {
  version: string;
  text: string;
  accepted: boolean;
}

export type LedgerKind = "PURCHASE" | "DEBIT" | "REFUND" | "ADJUSTMENT" | "REFERRAL" | "GRANT";

export interface LedgerEntry {
  id: string;
  kind: LedgerKind;
  amount: number;
  balanceAfter: number;
  createdAt: string;
}

export interface PaymentView {
  id: string;
  packageName: string;
  coins: number;
  amountCents: number;
  currency: string;
  status: string;
  createdAt: string;
  paidAt: string | null;
  withdrawalWaiverAt: string | null;
}

export interface RegisterPayload {
  email: string;
  password: string;
  fullName: string;
  phone: string | null;
  nif: string | null;
  /** De que rede e vídeo veio (só com consentimento). */
  origin?: SignupOrigin;
  acceptTerms: true;
  adultDeclared: true;
  marketingOptIn: boolean;
  /** Código de quem convidou. Só se envia quando existe. */
  referralCode?: string;
}

/** Ficheiros prontos a publicar (GET /generations/{id}/export). ready=false enquanto o servidor os gera. */
export interface ExportView {
  ready: boolean;
  /** 1080x1920 (9:16): Reels, TikTok, Facebook e Shorts. */
  masterUrl: string | null;
  /** 1080x1350 (4:5): feed. */
  feedUrl: string | null;
  coverUrls: string[];
}
