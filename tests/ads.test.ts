import { describe, expect, it } from "vitest";
import { isSalesPath } from "../src/lib/ads";

describe("isSalesPath", () => {
  it("mede as páginas de venda", () => {
    for (const path of ["/", "/precos", "/registar", "/moedas", "/t/danca-viral"]) expect(isSalesPath(path)).toBe(true);
  });

  it("nunca mede endereços com tokens nem a área privada", () => {
    for (const path of ["/v/abc123", "/verify-email", "/esqueci-palavra-passe", "/conta", "/videos", "/videos/1"]) {
      expect(isSalesPath(path)).toBe(false);
    }
  });
});
