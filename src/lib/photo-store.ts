/**
 * Rascunho do ecrã Gerar (foto já reduzida + opções), guardado no IndexedDB do PRÓPRIO dispositivo para sobreviver a
 * recarregamentos e à ida ao Stripe. Expira em 1 h, é apagado ao criar o vídeo e nunca sai do dispositivo.
 */
import type { TrendChoice } from "@/lib/trend-choice";

const DB = "motionme-tmp";
const STORE = "photo";
const KEY = "draft";
const TTL_MS = 60 * 60 * 1000;

export interface Draft {
  blob: Blob;
  name: string;
  slug: string;
  scenery: string;
  /** Modo e qualidade escolhidos: confirmar o email abre outro separador, e o preço tem de continuar o mesmo. */
  choice?: TrendChoice;
  /** Escolha de pessoa: a foto de cada pessoa do vídeo (quem não aparece fica como no original). */
  slots?: { personId: string; blob: Blob; name: string }[];
  savedAt: number;
}

/** O vídeo do próprio cliente e a foto que entra nele. `slug` = a trend onde estava, ou "" na página própria. */
export interface OwnDraft {
  slug: string;
  video: File | null;
  photo: { blob: Blob; name: string } | null;
  savedAt: number;
}
const OWN = "own";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = run(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

export function isDraftFresh(d: Pick<Draft, "savedAt" | "slug"> | undefined, slug: string, now = Date.now()): boolean {
  return !!d && d.slug === slug && now - d.savedAt <= TTL_MS;
}

export async function saveDraft(d: Omit<Draft, "savedAt">): Promise<void> {
  try {
    await tx("readwrite", (s) => s.put({ ...d, savedAt: Date.now() } satisfies Draft, KEY));
  } catch {
    // sem IndexedDB/quota: o utilizador volta a escolher a foto
  }
}

export async function loadDraft(slug: string): Promise<Draft | null> {
  try {
    const d = (await tx("readonly", (s) => s.get(KEY))) as Draft | undefined;
    if (isDraftFresh(d, slug)) return d ?? null;
    if (d) await clearDraft();
    return null;
  } catch {
    return null;
  }
}

export async function clearDraft(): Promise<void> {
  try {
    await tx("readwrite", (s) => s.delete(KEY));
  } catch {
    // ignorar
  }
}

/** O vídeo escolhido sobrevive a criar conta, a recarregar e à ida ao Stripe, como a foto: no próprio dispositivo e por 1 h. */
export async function saveOwnDraft(d: Omit<OwnDraft, "savedAt">): Promise<void> {
  try {
    await tx("readwrite", (s) => s.put({ ...d, savedAt: Date.now() } satisfies OwnDraft, OWN));
  } catch {
    // sem IndexedDB/quota: volta a escolher o vídeo
  }
}

export async function loadOwnDraft(slug: string): Promise<OwnDraft | null> {
  try {
    const d = (await tx("readonly", (s) => s.get(OWN))) as OwnDraft | undefined;
    if (isDraftFresh(d, slug)) return d ?? null;
    if (d && !isDraftFresh(d, d.slug)) await clearOwnDraft();
    return null;
  } catch {
    return null;
  }
}

export async function clearOwnDraft(): Promise<void> {
  try {
    await tx("readwrite", (s) => s.delete(OWN));
  } catch {
    // ignorar
  }
}
