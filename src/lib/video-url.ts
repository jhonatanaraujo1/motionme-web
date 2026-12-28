/** Folga antes de o endereço assinado caducar: com menos do que isto, passa-se ao novo. */
const RENEW_BEFORE_MS = 10 * 60_000;

/** Fim da validade de um endereço assinado (o nosso: until, em segundos; SigV4: X-Amz-Date + X-Amz-Expires), ou null se não se souber. */
function signedUntil(url: URL): number | null {
  const own = Number(url.searchParams.get("until"));
  if (Number.isFinite(own) && own > 0) return own * 1000;
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(url.searchParams.get("X-Amz-Date") ?? "");
  const seconds = Number(url.searchParams.get("X-Amz-Expires"));
  if (!m || !Number.isFinite(seconds) || seconds <= 0) return null;
  return Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`) + seconds * 1000;
}

/** Página aberta há horas: o link de descarregar já não serve e é preciso pedir outro. */
export function linkExpired(url: string | null, now: number = Date.now()): boolean {
  if (!url) return false;
  try {
    const until = signedUntil(new URL(url));
    return until !== null && until <= now + 30_000;
  } catch {
    return false;
  }
}

/**
 * O endereço a dar ao leitor de vídeo. A API assina um novo a cada resposta e a lista é pedida de 5 em 5 s enquanto houver
 * vídeos a gerar: trocar o `src` pelo novo recomeça o vídeo do zero. Fica o atual enquanto for o mesmo ficheiro e for válido.
 */
export function stableVideoUrl(current: string | null, next: string | null, now: number = Date.now()): string | null {
  if (!current || !next || current === next) return next;
  try {
    const a = new URL(current);
    const b = new URL(next);
    if (a.origin !== b.origin || a.pathname !== b.pathname) return next;
    const until = signedUntil(a);
    return until !== null && until - now > RENEW_BEFORE_MS ? current : next;
  } catch {
    return next;
  }
}
