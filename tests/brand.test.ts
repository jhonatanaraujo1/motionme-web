import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ownPreviewPath } from "@/lib/previews";

const SRC = join(process.cwd(), "src");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return files(p);
    return /\.(ts|tsx|css)$/.test(f) ? [p] : [];
  });
}

/** Tira comentários: o nome antigo pode aparecer em notas para quem programa, nunca em texto que o cliente lê. */
const code = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");

async function siteWith(name: string | undefined) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_BRAND_NAME", name);
  return (await import("@/lib/site")).site;
}

afterEach(() => vi.unstubAllEnvs());

describe("mudar o nome da marca é mudar só uma variável", () => {
  it("nenhum ecrã escreve o nome ou o domínio à mão", () => {
    const allowed = new Set([join(SRC, "lib", "site.ts"), join(SRC, "lib", "previews.ts")]);
    const bad = files(SRC).filter((f) => !allowed.has(f) && /MotionMe|vercel\.app/.test(code(readFileSync(f, "utf8"))));
    expect(bad).toEqual([]);
  });

  it("nenhum ecrã diz o nome do fornecedor de vídeo (regra do fundador, 28/12/2026)", () => {
    const bad = files(SRC).filter((f) => /\bfal\b|kling|pixverse/i.test(code(readFileSync(f, "utf8"))));
    expect(bad).toEqual([]);
  });

  it("o nome e o nome dos ficheiros seguem a variável", async () => {
    expect(await siteWith("  Baila Já ")).toMatchObject({ name: "Baila Já" });
    expect((await siteWith("Baila")).slug).toBe("baila");
    expect(await siteWith("")).toMatchObject({ name: "MotionMe", slug: "motionme" });
  });
});

describe("as amostras das trends abrem em qualquer domínio", () => {
  it("troca o endereço antigo pelo caminho neste site", () => {
    expect(ownPreviewPath("https://motionme-ai.vercel.app/previews/reencontro.mp4")).toBe("/previews/reencontro.mp4");
  });

  it("não mexe noutros endereços", () => {
    for (const u of ["", "https://cdn.exemplo.pt/previews/a.mp4", "https://motionme-ai.vercel.app.mau.pt/previews/a.mp4", "https://motionme-ai.vercel.app/previews/../segredo.mp4", "javascript:alert(1)"]) {
      expect(ownPreviewPath(u)).toBeNull();
    }
  });

  it("os vídeos das trends publicadas estão neste site", () => {
    for (const s of ["danca-da-consoada", "onda-de-ombros", "vira-e-olha", "neon-sem-cortes", "reencontro", "postal-da-falesia", "dupla-no-teclado", "cantor-e-o-rato", "pontape-de-bicicleta", "detido-com-estilo", "chegada-ao-evento"]) {
      expect(existsSync(join(process.cwd(), "public", "previews", `${s}.mp4`)), s).toBe(true);
    }
  });
});
