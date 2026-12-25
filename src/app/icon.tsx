import { ImageResponse } from "next/og";
import { site } from "@/lib/site";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

/** Favicon: primeira letra da marca, âmbar sobre o fundo da marca (mesma paleta do site). */
export default function Icon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg,#6D3FF5,#B23BCB)", borderRadius: 14, color: "#FFB020", fontSize: 44, fontWeight: 800 }}>
        {site.initial}
      </div>
    ),
    size,
  );
}
