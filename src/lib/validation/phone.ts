/** Telemóvel português: +351 9XX XXX XXX. Máscara à mão; o servidor valida (9[1236]XXXXXXX). */
const PREFIXES = ["+351", "00351"];

/** Devolve só os 9 dígitos nacionais, ignorando o indicativo +351/00351. */
export function phoneNationalDigits(input: string): string {
  const trimmed = input.trim();
  let rest = trimmed;
  for (const p of PREFIXES) {
    if (trimmed.startsWith(p)) {
      rest = trimmed.slice(p.length);
      break;
    }
  }
  return rest.replace(/\D/g, "").slice(0, 9);
}

export function maskPhone(input: string): string {
  const d = phoneNationalDigits(input);
  if (d.length === 0) return "";
  const groups = [d.slice(0, 3), d.slice(3, 6), d.slice(6, 9)].filter(Boolean).join(" ");
  return `+351 ${groups}`;
}

export function isValidPtMobile(input: string): boolean {
  return /^9[1236]\d{7}$/.test(phoneNationalDigits(input));
}

/** Formato enviado à API: "+351912345678", ou null se vazio. */
export function toE164(input: string): string | null {
  const d = phoneNationalDigits(input);
  return d.length === 0 ? null : `+351${d}`;
}

/** Vazio é válido (campo opcional). */
export function phoneError(input: string): string | null {
  const d = phoneNationalDigits(input);
  if (d.length === 0) return null;
  return isValidPtMobile(input) ? null : "Indique um telemóvel português válido (+351 9XX XXX XXX).";
}
