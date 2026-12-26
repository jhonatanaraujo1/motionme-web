import { afterEach, describe, expect, it, vi } from "vitest";
import { originFrom } from "../src/lib/origin";

const CONSENT = "mm_cookie_consent_v2";

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

/** Abre o site num endereço, como um carregamento de página: o mesmo separador mantém `tab` e `browser`. */
async function open(search: string, tab = memoryStorage(), browser = memoryStorage()) {
  vi.resetModules();
  vi.stubGlobal("window", { location: { search } });
  vi.stubGlobal("sessionStorage", tab);
  vi.stubGlobal("localStorage", browser);
  return { ...(await import("../src/lib/origin")), tab, browser };
}

afterEach(() => vi.unstubAllGlobals());

describe("originFrom", () => {
  it("lê a rede, o meio, a campanha e o vídeo, sempre em minúsculas", () => {
    expect(originFrom("?utm_source=TikTok&utm_medium=bio&utm_campaign=Natal%202026&utm_content=video1&outra=x")).toEqual({
      source: "tiktok",
      medium: "bio",
      campaign: "natal-2026",
      content: "video1",
    });
  });

  it("ignora emails, etiquetas por preencher, código e textos longos", () => {
    for (const bad of ["ana@exemplo.pt", "__CAMPAIGN_NAME__", "<script>", "=1+1", "", " ", "a".repeat(65)]) {
      expect(originFrom(`?utm_source=${encodeURIComponent(bad)}&utm_content=video1`), bad).toBeNull();
      expect(originFrom(`?utm_source=tiktok&utm_content=${encodeURIComponent(bad)}`)?.content, bad).toBeUndefined();
    }
    expect(originFrom("")).toBeNull();
  });
});

describe("consentimento", () => {
  const link = "?utm_source=tiktok&utm_content=video1";
  const origin = { source: "tiktok", content: "video1" };

  it("sem escolha, ou com recusa, não guarda nem envia", async () => {
    for (const choice of [null, "essential"]) {
      const site = await open(link);
      if (choice) site.browser.setItem(CONSENT, choice);
      site.syncOrigin();
      expect(site.tab.getItem("mm_origin")).toBeNull();
      expect(site.signupOrigin()).toBeUndefined();
    }
  });

  it("aceitar mais tarde, noutra página, ainda aproveita a primeira página visitada", async () => {
    const site = await open(link);
    site.syncOrigin();
    window.location.search = "";
    site.browser.setItem(CONSENT, "all");
    site.syncOrigin();
    expect(site.signupOrigin()).toEqual(origin);
  });

  it("com consentimento aguenta recarregar, e a primeira origem fica", async () => {
    const first = await open(link);
    first.browser.setItem(CONSENT, "all");
    first.syncOrigin();
    const reloaded = await open("", first.tab, first.browser);
    expect(reloaded.signupOrigin()).toEqual(origin);
    const other = await open("?utm_source=instagram", first.tab, first.browser);
    other.syncOrigin();
    expect(other.signupOrigin()).toEqual(origin);
  });

  it("retirar o consentimento apaga o que estava guardado", async () => {
    const site = await open(link);
    site.browser.setItem(CONSENT, "all");
    site.syncOrigin();
    expect(site.tab.getItem("mm_origin")).not.toBeNull();
    site.browser.setItem(CONSENT, "essential");
    site.syncOrigin();
    expect(site.tab.getItem("mm_origin")).toBeNull();
    expect(site.signupOrigin()).toBeUndefined();
  });

  it("quem chega sem etiquetas não envia nada", async () => {
    const site = await open("");
    site.browser.setItem(CONSENT, "all");
    site.syncOrigin();
    expect(site.tab.getItem("mm_origin")).toBeNull();
    expect(site.signupOrigin()).toBeUndefined();
  });
});
