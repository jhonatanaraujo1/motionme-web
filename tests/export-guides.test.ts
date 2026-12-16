import { describe, expect, it } from "vitest";
import { GRID_RATIO, NETWORKS, SAFE_ZONE, safeZoneStyle } from "@/lib/export-guides";

describe("export guides", () => {
  it("cobre as 4 redes pedidas", () => {
    expect(NETWORKS.map((n) => n.id).sort()).toEqual(["facebook", "instagram", "shorts", "tiktok"]);
  });

  it("a zona segura fica dentro do ecrã e deixa margem real", () => {
    expect(SAFE_ZONE.left).toBeGreaterThan(0);
    expect(SAFE_ZONE.right).toBeLessThan(100);
    expect(SAFE_ZONE.top).toBeGreaterThanOrEqual(10);
    expect(SAFE_ZONE.bottom).toBeLessThanOrEqual(80);
    expect(SAFE_ZONE.right).toBeGreaterThan(SAFE_ZONE.left);
    expect(SAFE_ZONE.bottom).toBeGreaterThan(SAFE_ZONE.top);
  });

  it("converte a zona segura em offsets CSS simétricos ao ecrã", () => {
    expect(safeZoneStyle()).toEqual({ left: "6%", right: "6%", top: "14%", bottom: "24%" });
  });

  it("a grelha do Instagram é 3:4", () => {
    expect(GRID_RATIO).toBe("3 / 4");
  });
});
