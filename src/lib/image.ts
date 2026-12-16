/**
 * Preparação da foto no cliente. Limites do produto: JPEG/PNG até 30 MB de entrada, reduzida no cliente (o servidor remove EXIF/GPS).
 * A foto é SEMPRE reduzida no cliente (lado longo ≤ 1600 px, JPEG 0.85): menos dados no mobile, cabe no limite de ~4,5 MB do
 * proxy serverless (Vercel), converte WebP/HEIC quando o browser os descodifica e remove EXIF/localização (o canvas não o copia).
 */
/** Limite de ENTRADA no telemóvel (fotos de 48 MP pesam >10 MB): a foto é reduzida para ≤ TARGET_BYTES antes de seguir para o servidor (QA-14). */
export const MAX_PHOTO_BYTES = 30 * 1024 * 1024;
const TARGET_BYTES = 3.5 * 1024 * 1024;

/** Reduz (nunca aumenta) mantendo a proporção: lado longo ≤ max. */
export function fitWithin(width: number, height: number, max: number = MAX_EDGE): { w: number; h: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { w: Math.max(1, Math.round(width * scale)), h: Math.max(1, Math.round(height * scale)) };
}
export const MAX_EDGE = 1600;
const QUALITY = 0.85;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

export class PhotoError extends Error {}

export interface PreparedPhoto {
  blob: Blob;
  name: string;
}

export function validatePhotoFile(file: { type: string; size: number }): string | null {
  if (!ACCEPTED.includes(file.type)) return "Formato não suportado. Use JPEG ou PNG.";
  if (file.size > MAX_PHOTO_BYTES) return "A foto tem mais de 30 MB. Escolha uma mais leve.";
  if (file.size === 0) return "Este ficheiro está vazio.";
  return null;
}

/** Extensoes aceites. Sem extensao e permitido (iOS/Android as vezes omitem): o que decide e o CONTEUDO. */
const ALLOWED_EXT = new Set(["jpg", "jpeg", "png", "webp", "heic", "heif"]);
/** Pixels maximos aceites ao ler o cabecalho (anti decompression bomb no telemovel: 120 MP). */
export const MAX_INPUT_PIXELS = 120_000_000;

/** Nome permitido: so extensoes de foto; qualquer outra (exe, svg, pdf, zip, js, php, html...) e recusada, mesmo disfarcada (foto.jpg.exe). */
export function isAllowedName(name: string): boolean {
  const parts = name.toLowerCase().split(".");
  if (parts.length < 2) return true;
  return parts.slice(1).every((p) => p === "" || ALLOWED_EXT.has(p));
}

export type Sniffed = { type: "jpeg" | "png" | "webp" | "heic"; width?: number; height?: number };

const HEIC_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1", "heif"]);
const ascii = (b: Uint8Array, from: number, len: number) => String.fromCharCode(...Array.from(b.slice(from, from + len)));

/** Identifica a foto pelos primeiros bytes (magic bytes), nunca pelo tipo/nome que o dispositivo declara. Pura. */
export function sniffImage(b: Uint8Array): Sniffed | null {
  if (b.length >= 24 && b[0] === 0x89 && ascii(b, 1, 3) === "PNG" && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    return { type: "png", width: dv.getUint32(16), height: dv.getUint32(20) };
  }
  const g = (k: number) => b[k] ?? 0;
  if (b.length >= 4 && g(0) === 0xff && g(1) === 0xd8 && g(2) === 0xff) {
    let i = 2;
    while (i + 9 < b.length) {
      if (g(i) !== 0xff) { i++; continue; }
      const m = g(i + 1);
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7) || m === 0xff) { i += m === 0xff ? 1 : 2; continue; }
      const len = (g(i + 2) << 8) | g(i + 3);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
        return { type: "jpeg", height: (g(i + 5) << 8) | g(i + 6), width: (g(i + 7) << 8) | g(i + 8) };
      }
      i += 2 + len;
    }
    return { type: "jpeg" };
  }
  if (b.length >= 12 && ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP") return { type: "webp" };
  if (b.length >= 12 && ascii(b, 4, 4) === "ftyp" && HEIC_BRANDS.has(ascii(b, 8, 4))) return { type: "heic" };
  return null;
}

/** Verifica nome, conteudo e dimensoes ANTES de descodificar. Devolve mensagem para o utilizador, ou null se estiver ok. */
export async function inspectPhoto(file: File): Promise<string | null> {
  if (!isAllowedName(file.name)) return "Só aceitamos fotos (JPEG, PNG, WebP ou HEIC). Escolha uma foto da galeria.";
  const head = new Uint8Array(await file.slice(0, 262144).arrayBuffer());
  const sniffed = sniffImage(head);
  if (!sniffed) return "Este ficheiro não é uma foto válida. Escolha uma foto da galeria.";
  if (sniffed.width && sniffed.height && sniffed.width * sniffed.height > MAX_INPUT_PIXELS) return "Esta foto é grande demais. Escolha outra ou reduza-a primeiro.";
  return null;
}

export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  const problem = validatePhotoFile(file) ?? (await inspectPhoto(file));
  if (problem) throw new PhotoError(problem);

  const native = file.type === "image/jpeg" || file.type === "image/png";
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    // sem descodificação no cliente: JPEG/PNG pequenos seguem tal como estão (o servidor limpa os metadados)
    if (native && file.size <= TARGET_BYTES) return { blob: file, name: file.name || "foto" };
    throw new PhotoError("Não conseguimos ler esta foto. Use JPEG ou PNG.");
  }
  try {
    const { w, h } = fitWithin(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new PhotoError("Não conseguimos processar esta foto neste dispositivo.");
    ctx.fillStyle = "#fff"; // PNG com transparência -> fundo branco
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);

    for (const quality of [QUALITY, 0.75, 0.6]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (blob && blob.size <= TARGET_BYTES) return { blob, name: "foto.jpg" };
    }
    throw new PhotoError("Não conseguimos reduzir esta foto. Escolha outra.");
  } finally {
    bitmap.close();
  }
}

/** Formato dos Reels / TikTok / Facebook Reels: vertical 9:16. O video sai com a proporcao do video de referencia. */
export const PORTRAIT_RATIO = 9 / 16;

/** Recorte central 9:16 (o maximo possivel da foto). Pura: testavel sem canvas. */
export function portraitCrop(width: number, height: number): { x: number; y: number; w: number; h: number } {
  if (width / height > PORTRAIT_RATIO) {
    const w = Math.max(1, Math.round(height * PORTRAIT_RATIO));
    return { x: Math.round((width - w) / 2), y: 0, w, h: height };
  }
  const h = Math.max(1, Math.round(width / PORTRAIT_RATIO));
  return { x: 0, y: Math.round((height - h) / 2), w: width, h };
}

/** Recorta a foto para 9:16 (centro) antes de enviar, para o cenario da foto caber no video vertical. */
export async function cropToPortrait(blob: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  try {
    const c = portraitCrop(bitmap.width, bitmap.height);
    if (c.w === bitmap.width && c.h === bitmap.height) return blob;
    const canvas = document.createElement("canvas");
    canvas.width = c.w;
    canvas.height = c.h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return blob;
    ctx.drawImage(bitmap, c.x, c.y, c.w, c.h, 0, 0, c.w, c.h);
    const out = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
    return out ?? blob;
  } finally {
    bitmap.close();
  }
}
