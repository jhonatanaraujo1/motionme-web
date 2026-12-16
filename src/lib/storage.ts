/**
 * Armazenamento do browser SÓ para preferências não sensíveis (cookies, caminho de regresso do pagamento).
 * NUNCA guardar tokens, emails, NIF ou qualquer dado pessoal aqui.
 */
/** Chave (sessionStorage) com o id do ficheiro da foto a reutilizar em "Refazer". Não é um dado pessoal. */
export const REUSE_PHOTO_KEY = "mm_reuse_photo";

export function readPref(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writePref(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // modo privado/quota: ignorar
  }
}

export function readSession(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeSession(key: string, value: string | null): void {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    // ignorar
  }
}

/** Instante atual em ms como texto (fora dos componentes: a regra react-hooks/purity não aceita Date.now() no render). */
export function nowMs(): string {
  return String(Date.now());
}
