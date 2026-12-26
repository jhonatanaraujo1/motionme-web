import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const FULL = {
  NEXT_PUBLIC_LEGAL_NAME: "Pessoa Exemplo",
  NEXT_PUBLIC_LEGAL_NIF: "123456789",
  NEXT_PUBLIC_LEGAL_ADDRESS: "Rua Exemplo 1, 1000-001 Lisboa",
  NEXT_PUBLIC_CONTACT_EMAIL: "contacto@exemplo.pt",
};

async function legalPage(env: Record<string, string>) {
  vi.resetModules();
  for (const [k, v] of Object.entries({ ...FULL, ...env })) vi.stubEnv(k, v);
  const { LegalLayout } = await import("@/components/LegalLayout");
  return renderToStaticMarkup(LegalLayout({ title: "Termos", updated: "hoje", children: "texto" }));
}

afterEach(() => vi.unstubAllEnvs());

describe("aviso de páginas legais incompletas", () => {
  it("sai quando o nome, o NIF, a morada e o contacto estão preenchidos", async () => {
    const html = await legalPage({});
    expect(html).toContain("texto");
    expect(html).not.toContain("Versão de trabalho");
  });

  it("fica com um NIF de exemplo ou mal escrito", async () => {
    for (const nif of ["300000000", "123456780", "12345678"]) {
      expect(await legalPage({ NEXT_PUBLIC_LEGAL_NIF: nif }), nif).toContain("Versão de trabalho");
    }
    expect(await legalPage({ NEXT_PUBLIC_LEGAL_NIF: "123 456 789" })).not.toContain("Versão de trabalho");
  });

  it.each(Object.keys(FULL))("fica enquanto faltar %s", async (key) => {
    for (const missing of ["", "  ", "[a preencher]"]) {
      expect(await legalPage({ [key]: missing })).toContain("Versão de trabalho");
    }
  });
});
