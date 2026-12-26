import { ImageResponse } from "next/og";
import { AMBER, INK, markDataUri } from "@/lib/brand-mark";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

/** Ícone do separador: fundo escuro, para o âmbar se ver também em separadores claros. O símbolo enche o quadro (vê-se a 16 px). */
export default function Icon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: INK, borderRadius: 14 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={markDataUri(AMBER)} width={60} height={60} alt="" />
      </div>
    ),
    size,
  );
}
