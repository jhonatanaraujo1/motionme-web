import { describe, expect, it } from "vitest";
import { isValidNif, maskNif, nifError } from "@/lib/validation/nif";
import { isValidPtMobile, maskPhone, phoneError, phoneNationalDigits, toE164 } from "@/lib/validation/phone";
import { isEmail, passwordStrength } from "@/lib/validation/password";

describe("NIF (módulo 11)", () => {
  it.each(["123456789", "501964843", "999999990"])("aceita NIF válido %s", (n) => {
    expect(isValidNif(n)).toBe(true);
  });

  it("valida o dígito de controlo", () => {
    expect(isValidNif("123456789")).toBe(true);
    expect(isValidNif("123456788")).toBe(false);
    expect(isValidNif("501964843")).toBe(true);
    expect(isValidNif("501964844")).toBe(false);
  });

  it("recusa prefixo inválido, tamanho errado e não-dígitos", () => {
    expect(isValidNif("423456789")).toBe(false); // prefixo 4 (não 45)
    expect(isValidNif("12345678")).toBe(false);
    expect(isValidNif("1234567890")).toBe(false);
    expect(isValidNif("12345678a")).toBe(false);
  });

  it("máscara e erro (vazio é válido)", () => {
    expect(maskNif("123456789")).toBe("123 456 789");
    expect(maskNif("12 34a5")).toBe("123 45");
    expect(maskNif("1234567890123")).toBe("123 456 789");
    expect(nifError("")).toBeNull();
    expect(nifError("123 45")).toMatch(/9 dígitos/);
    expect(nifError("123 456 788")).toMatch(/inválido/);
    expect(nifError("123 456 789")).toBeNull();
  });
});

describe("telemóvel +351", () => {
  it("máscara à medida que se escreve", () => {
    expect(maskPhone("")).toBe("");
    expect(maskPhone("9")).toBe("+351 9");
    expect(maskPhone("912")).toBe("+351 912");
    expect(maskPhone("9123")).toBe("+351 912 3");
    expect(maskPhone("912345678")).toBe("+351 912 345 678");
    expect(maskPhone("91234567899999")).toBe("+351 912 345 678");
  });

  it("aceita colar com indicativo +351 ou 00351", () => {
    expect(maskPhone("+351912345678")).toBe("+351 912 345 678");
    expect(maskPhone("00351 912 345 678")).toBe("+351 912 345 678");
    expect(maskPhone("+351 912 345 678")).toBe("+351 912 345 678");
    expect(phoneNationalDigits("+351 9")).toBe("9");
  });

  it("é idempotente (aplicar a máscara ao valor mascarado não muda nada)", () => {
    const once = maskPhone("912345678");
    expect(maskPhone(once)).toBe(once);
    expect(maskPhone("+351 91")).toBe("+351 91");
  });

  it("valida móveis portugueses 91/92/93/96", () => {
    expect(isValidPtMobile("+351 912 345 678")).toBe(true);
    expect(isValidPtMobile("962345678")).toBe(true);
    expect(isValidPtMobile("932345678")).toBe(true);
    expect(isValidPtMobile("922345678")).toBe(true);
    expect(isValidPtMobile("942345678")).toBe(false);
    expect(isValidPtMobile("212345678")).toBe(false);
    expect(isValidPtMobile("91234567")).toBe(false);
  });

  it("formato para a API e erro (vazio é válido)", () => {
    expect(toE164("+351 912 345 678")).toBe("+351912345678");
    expect(toE164("")).toBeNull();
    expect(phoneError("")).toBeNull();
    expect(phoneError("+351 912 345 678")).toBeNull();
    expect(phoneError("+351 212 345 678")).toMatch(/válido/);
  });
});

describe("palavra-passe e email", () => {
  it("exige 12 caracteres", () => {
    expect(passwordStrength("curta").ok).toBe(false);
    expect(passwordStrength("curta").hint).toMatch(/Faltam 7/);
    expect(passwordStrength("umapalavrapasse").ok).toBe(true);
  });
  it("recusa senha igual ao email e acima de 72 bytes", () => {
    expect(passwordStrength("pessoa@exemplo.pt", "Pessoa@Exemplo.pt").ok).toBe(false);
    expect(passwordStrength("a".repeat(73)).ok).toBe(false);
    expect(passwordStrength("ç".repeat(37)).ok).toBe(false); // 74 bytes
  });
  it("pontua variedade", () => {
    expect(passwordStrength("aaaaaaaaaaaaaaa").score).toBe(2);
    expect(passwordStrength("Correct-Horse-Battery-9").score).toBe(4);
  });
  it("valida email", () => {
    expect(isEmail("a@b.pt")).toBe(true);
    expect(isEmail("a@b")).toBe(false);
    expect(isEmail("a b@c.pt")).toBe(false);
  });
});
