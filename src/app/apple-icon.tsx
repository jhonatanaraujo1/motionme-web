import { ImageResponse } from "next/og";
import { site } from "@/lib/site";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg,#6D3FF5,#B23BCB)", color: "#FFB020", fontSize: 124, fontWeight: 800 }}>
        {site.initial}
      </div>
    ),
    size,
  );
}
