import { api } from "./client";
import type {
  AssetView, CoinPackage, ConsentStatus, ExportView, JobType, JobView, LedgerEntry, PaymentView, PriceLine, Profile, RegisterPayload, TemplateView,
} from "./types";

export const getTemplates = (signal?: AbortSignal) => api<TemplateView[]>("/templates?limit=100", { auth: false, signal });
/** /coin-packages e /pricing são públicos: custo e pacotes visíveis sem conta (e cacheáveis no CDN). */
export const getCoinPackages = (signal?: AbortSignal) => api<CoinPackage[]>("/coin-packages", { auth: false, signal });
export const getPricing = (signal?: AbortSignal) => api<PriceLine[]>("/pricing", { auth: false, signal });

export const register = (p: RegisterPayload) => api<{ message: string; autoVerified?: boolean }>("/auth/register", { method: "POST", json: p, auth: false });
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

export const getProfile = () => api<Profile>("/me");
export const updateProfile = (p: { fullName: string; phone: string | null; nif: string | null; marketingOptIn: boolean }) =>
  api<Profile>("/me", { method: "PUT", json: p });
export const changePassword = (currentPassword: string, newPassword: string) =>
  api<void>("/me/password", { method: "POST", json: { currentPassword, newPassword } });
export const exportData = () => api<Record<string, unknown>>("/me/export");
export const deleteAccount = (password: string) => api<void>("/me", { method: "DELETE", json: { password } });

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
}
export const createGeneration = (input: CreateGenerationInput) => api<JobView>("/generations", { method: "POST", json: input });
export const listGenerations = (limit = 50, signal?: AbortSignal) => api<JobView[]>(`/generations?limit=${limit}`, { signal });
export const getExport = (id: string, signal?: AbortSignal) => api<ExportView>(`/generations/${encodeURIComponent(id)}/export`, { signal });
