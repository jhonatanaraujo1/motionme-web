import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** Quem fica a espera de um email tem de ser avisado de que ele pode ter caido no spam ou no lixo. */
describe("aviso de spam ou lixo", () => {
  it.each(["src/app/registar/page.tsx", "src/app/esqueci-palavra-passe/page.tsx", "src/app/verify-email/page.tsx", "src/components/LoginModal.tsx"])("%s mostra-o", (file) => {
    expect(readFileSync(file, "utf8")).toMatch(/<SpamNotice( |\/)/);
  });

  it("diz os dois nomes que os programas de email usam", () => {
    const src = readFileSync("src/components/Fields.tsx", "utf8");
    expect(src).toContain("<strong>Spam</strong> ou <strong>Lixo</strong>");
  });
});
