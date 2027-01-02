import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FaceSwapEntry, FaceSwapPrivacy, FaceSwapPrivacyText, FaceSwapTerms, FaceSwapTermsText } from "@/components/FaceSwapEntry";
import { FaceSwapFlow, FaceSwapScreen } from "@/components/FaceSwapScreen";
import { VideoCard } from "@/components/VideoCard";
import type { FaceCheck, JobView, RefusalReason } from "@/lib/api/types";
import { ApiError, messageFor } from "@/lib/errors";
import { durationProblem, looksLikeVideo, refusalText, uploadInParts, videoProblem, waitForCheck } from "@/lib/face-swap";

const state = vi.hoisted(() => ({ status: "authed", features: null as unknown, error: null as unknown, asked: [] as { fetch: () => unknown; deps: unknown; enabled?: boolean }[], getFeatures: vi.fn() }));
vi.mock("@/context/app", () => ({ useApp: () => ({ status: state.status, balance: 0, toast: () => undefined, openLogin: () => undefined, openPurchase: () => undefined }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => undefined }) }));
// O primeiro recurso de cada ecrã são as funcionalidades; os pacotes não têm `faceSwap` e o ecrã aguenta sem eles.
vi.mock("@/lib/use-resource", () => ({
  useResource: (fetch: () => unknown, deps: unknown, enabled?: boolean) => {
    state.asked.push({ fetch, deps, enabled });
    return { data: state.features, error: state.error, loading: false, reload: () => undefined, set: () => undefined };
  },
}));
vi.mock("@/lib/api/endpoints", async (real) => ({ ...(await real<object>()), getFeatures: state.getFeatures }));

const offer = { coins: 130, minSeconds: 5, maxSeconds: 10, maxVideoBytes: 50 * 1024 * 1024, declaration: { version: "face-swap-v1", text: "1. O vídeo é meu.\n2. Tenho autorização." } };
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/[\s\u00a0]+/g, " ").trim();
const render = <P extends object>(c: ComponentType<P>, props?: P) => renderToStaticMarkup(createElement(c, props as P));
const on = () => (state.features = Object.assign([], { faceSwap: offer }));

beforeEach(() => {
  state.status = "authed";
  state.features = null;
  state.error = null;
  state.asked = [];
  state.getFeatures.mockClear();
});

describe("interruptor", () => {
  it("desligado (ou antes de se saber) não aparece em lado nenhum", () => {
    for (const features of [null, { watermark: "PREVIEW" }, { watermark: "PREVIEW", faceSwap: null }]) {
      state.features = features;
      expect(render(FaceSwapEntry)).toBe("");
      expect(render(FaceSwapTerms)).toBe("");
      expect(render(FaceSwapPrivacy)).toBe("");
      const page = render(FaceSwapScreen);
      expect(text(page)).toContain("não está disponível neste momento");
      expect(page).not.toContain('type="file"');
    }
  });

  it("em teste só para algumas contas: pergunta com a sessão de quem entrou, e volta a perguntar quando ela muda", () => {
    for (const [status, asMe] of [["authed", true], ["anon", false]] as const) {
      state.status = status;
      state.asked = [];
      render(FaceSwapEntry);
      const [asked] = state.asked;
      expect(asked?.deps).toEqual([status]);
      expect(asked?.enabled).toBe(true);
      asked?.fetch();
      expect(state.getFeatures).toHaveBeenLastCalledWith(undefined, asMe);
    }
    state.status = "loading";
    state.asked = [];
    render(FaceSwapEntry);
    expect(state.asked[0]?.enabled).toBe(false);
  });

  it("ligado, a página inicial tem o atalho", () => {
    on();
    expect(render(FaceSwapEntry)).toContain("/trocar-rosto");
  });
});

describe("ecrã", () => {
  it("mostra limites, preço e declaração completa, com as caixas por marcar e o botão fechado", () => {
    on();
    const html = render(FaceSwapScreen);
    const t = text(html);
    for (const s of ["130 moedas", "5 segundos ou mais, até 50 MB", "só os primeiros 10 segundos", "A verificação é grátis", "O rosto e o cabelo", "2. Tenho autorização."]) expect(t).toContain(s);
    expect(html.match(/type="checkbox"/g)).toHaveLength(2);
    expect(html).not.toContain("checked=");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Continuar · 130 moedas/);
  });

  it("sem sessão já se escolhem o vídeo e a foto: só se entra ao continuar", () => {
    on();
    state.status = "anon";
    const html = render(FaceSwapScreen);
    expect(html.match(/type="file"/g)).toHaveLength(2);
    expect(html).not.toContain("Entrar ou criar conta");
  });

  it("dentro da página de uma trend é o mesmo passo, com as mesmas declarações", () => {
    const html = render(FaceSwapFlow, { offer, slug: "detido-com-estilo" });
    expect(html.match(/type="checkbox"/g)).toHaveLength(2);
    for (const s of ["O seu vídeo fica igual", "2. Tenho autorização.", "só paga depois"]) expect(text(html)).toContain(s);
  });

  it("Termos e Privacidade dizem o que o modo faz", () => {
    const terms = text(render(FaceSwapTermsText));
    for (const s of ["autorização expressa", "menores, figuras públicas", "«Gerado por IA» à vista", "uma pessoa revê"]) expect(terms).toContain(s);
    const privacy = text(render(FaceSwapPrivacyText));
    for (const s of ["30 dias, ou logo", "Não identificamos ninguém pela cara", "só o motivo"]) expect(privacy).toContain(s);
  });

  it("na biblioteca tem nome próprio e não manda para as trends", () => {
    const job: JobView = { id: "1", type: "FACE_SWAP_VIDEO", status: "FAILED", photoAssetId: "p", templateId: null, coinsCharged: 130, resultUrl: null, failureReason: null, createdAt: "2026-12-31T10:00:00Z", expiresAt: null, expired: false };
    const t = text(render(VideoCard, { job, template: undefined, cost: 65, onRefresh: async () => undefined }));
    expect(t).toContain("O seu vídeo com outro rosto");
    expect(t).toContain("Devolvemos 130 moedas");
    expect(t).not.toContain("Ver trends");
  });
});

const bytes = (brand: string, size = 32) => {
  const b = new Uint8Array(size);
  b.set(new TextEncoder().encode(`ftyp${brand}`), 4);
  return b;
};

describe("vídeo escolhido", () => {
  it("decide pelo conteúdo: MP4 e MOV sim; fotos HEIC, outros ficheiros e lixo não", () => {
    for (const ok of ["isom", "mp42", "qt  "]) expect(looksLikeVideo(bytes(ok))).toBe(true);
    for (const bad of ["heic", "mif1", "avif"]) expect(looksLikeVideo(bytes(bad))).toBe(false);
    expect(looksLikeVideo(new TextEncoder().encode("não é um vídeo, é texto"))).toBe(false);
    expect(looksLikeVideo(new Uint8Array(3))).toBe(false);
  });

  it("diz o que está mal, com os limites do servidor", async () => {
    expect(await videoProblem(new Blob([bytes("mp42")]), offer)).toBeNull();
    expect(await videoProblem(new Blob([]), offer)).toContain("vazio");
    expect(await videoProblem(new Blob([bytes("mp42", 3 * 1024 * 1024)]), { maxVideoBytes: 2 * 1024 * 1024 })).toContain("mais de 2 MB");
    expect(await videoProblem(new Blob(["olá, isto é um texto"]), offer)).toContain("MP4 ou MOV");
    expect(durationProblem(3, offer)).toContain("pelo menos 5 segundos");
    for (const fine of [5, 60, null, NaN, Infinity]) expect(durationProblem(fine, offer)).toBeNull();
  });
});

describe("envio aos bocados", () => {
  const file = new Blob([new Uint8Array(10).map((_, i) => i)]);
  const base = { start: async () => ({ id: "u", partBytes: 4, parts: 3 }), complete: async () => ({ id: "v", durationSeconds: 8 }), sleep: async () => undefined };

  it("envia todos os bytes, por ordem, uma vez", async () => {
    const got: number[] = [];
    const seen: number[] = [];
    const out = await uploadInParts(file, { ...base, part: async (_id, _n, b) => void got.push(...new Uint8Array(await b.arrayBuffer())) }, (p) => seen.push(p));
    expect(got).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(seen).toEqual([0, 1 / 3, 2 / 3, 1]);
    expect(out.id).toBe("v");
  });

  it("repete um bocado quando a rede falha, mas não uma recusa", async () => {
    let calls = 0;
    await uploadInParts(file, { ...base, part: async () => { if (++calls === 2) throw new ApiError(0, "NETWORK"); } }, () => undefined);
    expect(calls).toBe(4);
    calls = 0;
    await expect(uploadInParts(file, { ...base, part: async () => { calls++; throw new ApiError(400, "UPLOAD_INCOMPLETE"); } }, () => undefined)).rejects.toThrow();
    expect(calls).toBe(1);
    calls = 0;
    await expect(uploadInParts(file, { ...base, part: async () => { calls++; throw new ApiError(503, "BACKEND_UNAVAILABLE"); } }, () => undefined)).rejects.toThrow();
    expect(calls).toBe(3);
  });
});

describe("verificação", () => {
  const check = (status: FaceCheck["status"]): FaceCheck => ({ id: "c", status, reason: null, photoAssetId: "p", videoAssetId: "v" });
  const opts = { live: () => true, sleep: async () => undefined };

  it("espera pela decisão, aguenta falhas de rede e desiste ao fim do prazo", async () => {
    const answers = [() => check("PENDING"), () => { throw new ApiError(0, "NETWORK"); }, () => check("PASSED")];
    expect((await waitForCheck("c", async () => answers.shift()!(), opts))?.status).toBe("PASSED");
    expect(await waitForCheck("c", async () => check("PENDING"), { ...opts, tries: 3 })).toBeNull();
    await expect(waitForCheck("c", async () => { throw new ApiError(404, "NOT_FOUND"); }, opts)).rejects.toThrow();
  });

  it("cada recusa diz o que mudar", () => {
    const change = (r: RefusalReason) => refusalText(r).change;
    expect(change("PHOTO_FACE_COUNT")).toBe("photo");
    expect(change("VIDEO_MANY_FACES")).toBe("video");
    for (const r of ["MINOR", "SEXUAL_CONTENT", "PUBLIC_FIGURE"] as const) {
      expect(change(r)).toBe("both");
      expect(refusalText(r).text).toContain("apagados");
    }
  });

  it("os erros novos têm mensagem própria", () => {
    for (const code of ["FACE_SWAP_NOT_AVAILABLE", "VIDEO_TOO_SHORT", "VIDEO_UNREADABLE", "UPLOAD_INCOMPLETE", "FACE_CHECK_REQUIRED", "FACE_CHECK_USED", "DECLARATION_OUTDATED"]) {
      expect(messageFor(new ApiError(400, code))).not.toMatch(/Pedido inválido|Algo correu mal/);
    }
    expect(messageFor(new ApiError(400, "UNSUPPORTED_FILE_TYPE"), "video")).toContain("MP4 ou MOV");
    expect(messageFor(new ApiError(413, "PAYLOAD_TOO_LARGE"), "video")).toContain("vídeo");
  });
});
