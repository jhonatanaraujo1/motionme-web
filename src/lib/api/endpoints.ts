import { api } from "./client";
import type {
  AssetView, CoinPackage, ConsentStatus, ExportView, FaceCheck, FeaturesView, JobType, JobView, LedgerEntry, OwnVideo, PaymentView, PriceLine, Profile, ReferralView, TemplateView, UploadTicket,
} from "./types";

export const getTemplates = (signal?: AbortSignal) => api<TemplateView[]>("/templates?limit=100", { auth: false, signal });
/** /coin-packages e /pricing são públicos: custo e pacotes visíveis sem conta (e cacheáveis no CDN). */
export const getCoinPackages = (signal?: AbortSignal) => api<CoinPackage[]>("/coin-packages", { auth: false, signal });
export const getPricing = (signal?: AbortSignal) => api<PriceLine[]>("/pricing", { auth: false, signal });
/** Público e sem dados do utilizador (cacheável): diz se os vídeos levam marca de água, para o texto do ecrã ser verdadeiro. */
/** `asMe`: com sessão, o servidor pode mostrar a esta conta um modo que ainda está em teste. */
export const getFeatures = (signal?: AbortSignal, asMe = false) => api<FeaturesView>("/features", { auth: asMe, signal });

/** Código de 6 dígitos para entrar ou criar conta. A resposta é igual exista a conta ou não. */
export const requestCode = (email: string, referralCode?: string) => api<{ message: string }>("/auth/code", { method: "POST", json: { email, referralCode }, auth: false });
export const resendVerification = (email: string) => api<{ message: string }>("/auth/resend-verification", { method: "POST", json: { email }, auth: false });
export const verifyEmail = (token: string) => api<void>("/auth/verify-email", { method: "POST", json: { token }, auth: false });
export const forgotPassword = (email: string) => api<{ message: string }>("/auth/forgot-password", { method: "POST", json: { email }, auth: false });
export const resetPassword = (email: string, code: string, newPassword: string) =>
  api<void>("/auth/reset-password", { method: "POST", json: { email, code, newPassword }, auth: false });

export const getConsent = () => api<ConsentStatus>("/consent");
export const acceptConsent = (version: string) => api<void>("/consent", { method: "POST", json: { version } });

export const getWallet = (signal?: AbortSignal) => api<{ balance: number }>("/wallet", { signal });
export const getLedger = (limit = 50) => api<LedgerEntry[]>(`/wallet/ledger?limit=${limit}`);
export const getPayments = (limit = 50) => api<PaymentView[]>(`/payments?limit=${limit}`);
export const checkout = (packageCode: string, withdrawalWaiver: boolean) =>
  api<{ url: string }>("/payments/checkout", { method: "POST", json: { packageCode, withdrawalWaiver } });

/** "Indique e ganhe" da própria pessoa. Desligado: erro REFERRAL_NOT_AVAILABLE. */
export const getReferral = (signal?: AbortSignal) => api<ReferralView>("/referrals", { signal });

export const getProfile = () => api<Profile>("/me");
export const updateProfile = (p: { fullName: string; phone: string | null; nif: string | null; marketingOptIn: boolean }) =>
  api<Profile>("/me", { method: "PUT", json: p });
export const changePassword = (currentPassword: string, newPassword: string) =>
  api<void>("/me/password", { method: "POST", json: { currentPassword, newPassword } });
export const exportData = () => api<Record<string, unknown>>("/me/export");
/** Confirma com a palavra-passe ou, em contas que não têm nenhuma, com um código enviado para o email. */
export const deleteAccount = (proof: { password: string } | { code: string }) => api<void>("/me", { method: "DELETE", json: proof });

export function uploadPhoto(file: Blob, name: string): Promise<AssetView> {
  const form = new FormData();
  form.append("kind", "PHOTO");
  form.append("file", file, name);
  return api<AssetView>("/assets", { method: "POST", form });
}

export interface CreateGenerationInput {
  type: JobType;
  photoAssetId: string;
  templateId: string;
  sceneryPrompt?: string;
  script?: string;
  /** Qual pessoa do vídeo do trend passa a ser o cliente (só CHARACTER_REPLACE). */
  targetPersonId?: string;
  /** As outras pessoas do mesmo vídeo, cada uma com a sua foto (só CHARACTER_REPLACE). */
  morePeople?: { personId: string; photoAssetId: string }[];
}
export const createGeneration = (input: CreateGenerationInput) => api<JobView>("/generations", { method: "POST", json: input });

/** "Trocar o rosto no seu vídeo": envio do vídeo aos bocados, declaração + verificação, e só depois o pedido (que cobra). */
export const startVideoUpload = (sizeBytes: number) => api<UploadTicket>("/face-swap/uploads", { method: "POST", json: { sizeBytes } });
export const sendVideoPart = (id: string, n: number, bytes: Blob) =>
  api<void>(`/face-swap/uploads/${encodeURIComponent(id)}/parts/${n}`, { method: "POST", bytes });
export const completeVideoUpload = (id: string) => api<OwnVideo>(`/face-swap/uploads/${encodeURIComponent(id)}/complete`, { method: "POST" });
export const createFaceCheck = (p: { photoAssetId: string; videoAssetId: string; declarationVersion: string; ownVideoAndConsent: boolean; adultsAndFairUse: boolean }) =>
  api<FaceCheck>("/face-swap/checks", { method: "POST", json: p });
export const getFaceCheck = (id: string) => api<FaceCheck>(`/face-swap/checks/${encodeURIComponent(id)}`);
export const createFaceSwap = (check: FaceCheck) =>
  api<JobView>("/generations", {
    method: "POST",
    json: { type: "FACE_SWAP_VIDEO" satisfies JobType, photoAssetId: check.photoAssetId, referenceVideoAssetId: check.videoAssetId, faceCheckId: check.id },
  });

export const listGenerations = (limit = 50, signal?: AbortSignal) => api<JobView[]>(`/generations?limit=${limit}`, { signal });
export const getExport = (id: string, signal?: AbortSignal) => api<ExportView>(`/generations/${encodeURIComponent(id)}/export`, { signal });

export const setNotifications = (notifyReady: boolean) => api<void>("/me/notifications", { method: "PUT", json: { notifyReady } });

/** Partilha por link: só quem tem o link vê o vídeo. Criar de novo roda o link anterior. */
export const createShare = (id: string) => api<{ token: string }>(`/generations/${encodeURIComponent(id)}/share`, { method: "POST" });
export const revokeShare = (id: string) => api<void>(`/generations/${encodeURIComponent(id)}/share`, { method: "DELETE" });
export const getShared = (token: string, signal?: AbortSignal) =>
  api<{ videoUrl: string }>(`/public/share/${encodeURIComponent(token)}`, { auth: false, signal });

/** Prévia grátis (1 por conta, com teto diário). `available` já tem em conta o teto, o email e se já foi usada. */
export const getPreviewStatus = (signal?: AbortSignal) => api<{ available: boolean }>("/generations/preview-status", { signal });
export const createPreview = (photoAssetId: string, templateId: string) =>
  api<JobView>("/generations/preview", { method: "POST", json: { photoAssetId, templateId } });
