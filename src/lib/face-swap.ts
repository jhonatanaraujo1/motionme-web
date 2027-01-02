import type { FaceCheck, FaceSwapOffer, OwnVideo, RefusalReason, UploadTicket } from "@/lib/api/types";
import { ApiError } from "@/lib/errors";

/**
 * "Trocar o rosto no seu vídeo": regras e passos sem ecrã (testáveis). O backend volta a validar tudo; aqui evita-se só fazer a pessoa
 * esperar pelo envio de um ficheiro que não serve.
 */

/** Chave (sessionStorage) com o id da verificação, para continuar depois de ir ao Stripe. Não é um dado pessoal. */
export const FACE_CHECK_KEY = "mm_face_check";
/** Chave (sessionStorage) com a trend onde se abriu "Usar um vídeo meu": a página reabre nesse passo ao voltar do Stripe. */
export const OWN_VIDEO_KEY = "mm_own_video";

/** iPhone grava MOV (marca "qt  "), Android MP4. O tipo que o browser declara falha muitas vezes: decide o conteúdo. */
export function looksLikeVideo(head: Uint8Array): boolean {
  return head.length >= 12 && String.fromCharCode(...Array.from(head.slice(4, 8))) === "ftyp" && !/^(hei|hev|mif|msf|avi)/.test(String.fromCharCode(...Array.from(head.slice(8, 11))));
}

export const megabytes = (bytes: number) => Math.floor(bytes / (1024 * 1024));

/** Problema do ficheiro escolhido, em português, ou null se serve. */
export async function videoProblem(file: Blob, offer: Pick<FaceSwapOffer, "maxVideoBytes">): Promise<string | null> {
  if (file.size === 0) return "Este ficheiro está vazio. Escolha outro vídeo.";
  if (file.size > offer.maxVideoBytes) return `O vídeo tem mais de ${megabytes(offer.maxVideoBytes)} MB. Corte-o no telemóvel e escolha-o de novo.`;
  if (!looksLikeVideo(new Uint8Array(await file.slice(0, 16).arrayBuffer()))) return "Este ficheiro não é um vídeo MP4 ou MOV. Escolha outro da galeria.";
  return null;
}

/** Duração lida pelo browser. null = o browser não a sabe ler (acontece com alguns vídeos de iPhone): decide o servidor. */
export function durationProblem(seconds: number | null, offer: Pick<FaceSwapOffer, "minSeconds">): string | null {
  if (seconds === null || !Number.isFinite(seconds) || seconds <= 0) return null;
  return seconds < offer.minSeconds ? `O vídeo é curto demais. Tem de ter pelo menos ${offer.minSeconds} segundos.` : null;
}

export interface UploadSteps {
  start: (sizeBytes: number) => Promise<UploadTicket>;
  part: (id: string, n: number, bytes: Blob) => Promise<void>;
  complete: (id: string) => Promise<OwnVideo>;
  sleep?: (ms: number) => Promise<void>;
}

const PART_ATTEMPTS = 3;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** Vale a pena repetir: rede que caiu ou servidor ocupado. Uma recusa (4xx) é definitiva. */
const transient = (e: unknown) => e instanceof ApiError && (e.status === 0 || e.status >= 500);

/** Envia o vídeo aos bocados. Um bocado que falhe por causa da rede repete-se sozinho, sem recomeçar o vídeo. `onProgress`: 0 a 1. */
export async function uploadInParts(file: Blob, steps: UploadSteps, onProgress: (done: number) => void): Promise<OwnVideo> {
  const sleep = steps.sleep ?? wait;
  const ticket = await steps.start(file.size);
  onProgress(0);
  for (let n = 1; n <= ticket.parts; n++) {
    const bytes = file.slice((n - 1) * ticket.partBytes, n * ticket.partBytes);
    for (let attempt = 1; ; attempt++) {
      try {
        await steps.part(ticket.id, n, bytes);
        break;
      } catch (e) {
        if (!transient(e) || attempt >= PART_ATTEMPTS) throw e;
        await sleep(1000 * attempt);
      }
    }
    onProgress(n / ticket.parts);
  }
  return steps.complete(ticket.id);
}

/** Espera pela decisão. Uma falha de rede pelo meio não estraga nada: volta a perguntar. null = ainda sem resposta ao fim do prazo. */
export async function waitForCheck(
  id: string,
  get: (id: string) => Promise<FaceCheck>,
  { live, sleep = wait, tries = 90 }: { live: () => boolean; sleep?: (ms: number) => Promise<void>; tries?: number },
): Promise<FaceCheck | null> {
  for (let i = 0; i < tries && live(); i++) {
    try {
      const check = await get(id);
      if (check.status !== "PENDING") return check;
    } catch (e) {
      if (!transient(e)) throw e;
    }
    await sleep(2000);
  }
  return null;
}

/** Porque é que não passou e o que fazer a seguir. Nas recusas graves os ficheiros já foram apagados: tem de enviar outros. */
export function refusalText(reason: RefusalReason | null): { text: string; change: "photo" | "video" | "both" } {
  switch (reason) {
    case "PHOTO_FACE_COUNT":
      return { change: "photo", text: "A foto tem de mostrar um só rosto, de frente e bem visível. Escolha outra foto." };
    case "VIDEO_NO_FACE":
      return { change: "video", text: "Não encontrámos um rosto bem visível no vídeo. Escolha um vídeo em que a cara se veja de frente." };
    case "VIDEO_MANY_FACES":
      return { change: "video", text: "O vídeo mostra mais do que uma pessoa. Por agora só funciona com uma. Escolha outro vídeo." };
    case "MINOR":
      return { change: "both", text: "Pode haver alguém com menos de 18 anos no vídeo ou na foto. Nesse caso não fazemos o vídeo. Os ficheiros são apagados." };
    case "SEXUAL_CONTENT":
      return { change: "both", text: "O vídeo ou a foto pode ter nudez ou conteúdo sexual. Não fazemos esses vídeos. Os ficheiros são apagados." };
    case "PUBLIC_FIGURE":
      return { change: "both", text: "O vídeo ou a foto parece mostrar uma figura pública. Não fazemos vídeos com o rosto de pessoas conhecidas. Os ficheiros são apagados." };
    default:
      return { change: "both", text: "Não podemos fazer este vídeo. Escolha outro vídeo e outra foto." };
  }
}
