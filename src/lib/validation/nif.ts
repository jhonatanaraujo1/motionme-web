/** Espelha PtValidators.validNif do backend (prefixo válido + dígito de controlo módulo 11). O servidor é a verdade. */
const VALID_TWO_DIGIT_PREFIXES = ["45", "70", "71", "72", "74", "75", "77", "78", "79", "90", "91", "98", "99"];

export function nifDigits(input: string): string {
  return input.replace(/\D/g, "").slice(0, 9);
}

export function isValidNif(input: string): boolean {
  const d = input.replace(/\s/g, "");
  if (!/^\d{9}$/.test(d)) return false;
  const first = d[0] ?? "";
  const prefixOk = "1235689".includes(first) || VALID_TWO_DIGIT_PREFIXES.includes(d.slice(0, 2));
  if (!prefixOk) return false;
  let sum = 0;
  for (let i = 0; i < 8; i++) sum += Number(d[i]) * (9 - i);
  const rest = 11 - (sum % 11);
  const check = rest >= 10 ? 0 : rest;
  return check === Number(d[8]);
}

/** Máscara "123 456 789" à medida que se escreve. */
export function maskNif(input: string): string {
  const d = nifDigits(input);
  return [d.slice(0, 3), d.slice(3, 6), d.slice(6, 9)].filter(Boolean).join(" ");
}

/** Vazio é válido (campo opcional). */
export function nifError(input: string): string | null {
  const d = nifDigits(input);
  if (d.length === 0) return null;
  if (d.length < 9) return "O NIF tem 9 dígitos.";
  return isValidNif(d) ? null : "NIF inválido. Confirme os dígitos.";
}
