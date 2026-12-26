import { ImageResponse } from "next/og";
import { AMBER, INK, markDataUri } from "@/lib/brand-mark";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Ícone no ecrã do telemóvel (o sistema arredonda os cantos). */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: AMBER }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={markDataUri(INK)} width={128} height={128} alt="" />
      </div>
    ),
    size,
  );
}
