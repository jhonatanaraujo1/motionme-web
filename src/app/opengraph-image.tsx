import { ImageResponse } from "next/og";
import { site } from "@/lib/site";

export const alt = `${site.name}: a sua foto, em movimento`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Cartão de partilha (WhatsApp, Instagram, X). Não promete nada além do que o produto faz. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#0C0B10", color: "#F4F2FA" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, marginBottom: 40 }}>
          <div style={{ width: 72, height: 72, borderRadius: 18, background: "linear-gradient(135deg,#6D3FF5,#B23BCB)", display: "flex", alignItems: "center", justifyContent: "center", color: "#FFB020", fontSize: 50, fontWeight: 800 }}>{site.initial}</div>
          <div style={{ fontSize: 40, fontWeight: 700 }}>{site.name}</div>
        </div>
        <div style={{ fontSize: 84, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>Envie uma foto.</div>
        <div style={{ fontSize: 84, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2, color: "#FFB020" }}>Já está a dançar.</div>
        <div style={{ fontSize: 30, marginTop: 36, color: "#A9A5BF" }}>Vídeos gerados por IA · MB WAY · Se falhar, não paga</div>
      </div>
    ),
    size,
  );
}
