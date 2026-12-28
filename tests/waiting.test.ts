import { describe, expect, it } from "vitest";
import { waitingNotice } from "@/lib/waiting";

describe("vídeo em espera", () => {
  it("diz que demora, que avisa e que devolve as moedas", () => {
    const text = waitingNotice(true).join(" ");
    expect(text).toContain("vai demorar mais do que o habitual");
    expect(text).toContain("Avisamos por email");
    expect(text).toContain("24 horas, devolvemos as moedas");
  });

  it("não promete email a quem o desligou", () => {
    expect(waitingNotice(false).join(" ")).not.toMatch(/email/i);
  });

  it("nunca diz o motivo interno nem o nome do fornecedor", () => {
    for (const byEmail of [true, false]) expect(waitingNotice(byEmail).join(" ")).not.toMatch(/saldo|crédito|fal\b|fornecedor|kling/i);
  });
});
