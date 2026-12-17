import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${site.name}: a sua foto, em movimento`,
    short_name: site.name,
    description: "Escolha uma trend, envie uma foto e receba um vídeo gerado por IA.",
    start_url: "/",
    display: "standalone",
    lang: "pt-PT",
    background_color: "#0C0B10",
    theme_color: "#0C0B10",
    icons: [
      { src: "/icon", sizes: "64x64", type: "image/png" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
