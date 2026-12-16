export const PASSWORD_MIN = 12;
export const PASSWORD_MAX_BYTES = 72;

export interface Strength {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  /** Cumpre o mínimo do backend (12 a 72 bytes). */
  ok: boolean;
  hint: string | null;
}

export function byteLength(s: string): number {
  return new TextEncoder().encode(s).length;
}

/** Indicador de conforto, não de segurança: o backend só exige 12 a 72 bytes e que não seja igual ao email. */
export function passwordStrength(pw: string, email = ""): Strength {
  const bytes = byteLength(pw);
  if (pw.length === 0) return { score: 0, label: "", ok: false, hint: `Mínimo ${PASSWORD_MIN} caracteres.` };
  if (bytes > PASSWORD_MAX_BYTES) return { score: 0, label: "Demasiado longa", ok: false, hint: `Máximo ${PASSWORD_MAX_BYTES} caracteres.` };
  if (pw.length < PASSWORD_MIN) {
    return { score: 1, label: "Curta", ok: false, hint: `Faltam ${PASSWORD_MIN - pw.length} caracteres.` };
  }
  if (email && pw.toLowerCase() === email.trim().toLowerCase()) {
    return { score: 1, label: "Fraca", ok: false, hint: "A palavra-passe não pode ser igual ao email." };
  }
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length;
  const variety = new Set(pw).size;
  if (variety < 5) return { score: 2, label: "Fraca", ok: true, hint: "Misture mais caracteres diferentes." };
  if (classes >= 3 && pw.length >= 16) return { score: 4, label: "Forte", ok: true, hint: null };
  if (classes >= 3 || pw.length >= 16) return { score: 3, label: "Boa", ok: true, hint: null };
  return { score: 2, label: "Razoável", ok: true, hint: "Misture maiúsculas, números ou símbolos." };
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim()) && value.length <= 254;
}
