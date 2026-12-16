/**
 * Guias de publicação (spec: memory/spec-formato-video.md). Um único master 1080x1920 serve as 4 redes; a zona segura é
 * só um guia no ecrã, nunca queimada no vídeo. Valores conservadores (as fontes divergem): x 6%–94%, y 14%–76%.
 */
export interface NetworkGuide {
  id: "instagram" | "tiktok" | "facebook" | "shorts";
  label: string;
  note: string;
}

export const SAFE_ZONE = { left: 6, right: 94, top: 14, bottom: 76 } as const;

export const NETWORKS: readonly NetworkGuide[] = [
  { id: "instagram", label: "Instagram Reels", note: "A grelha do perfil mostra só o centro da capa (3:4). Legenda e botões ocupam a parte de baixo." },
  { id: "tiktok", label: "TikTok", note: "A legenda e os botões à direita tapam as margens: o rosto fica na zona tracejada." },
  { id: "facebook", label: "Facebook", note: "Reels no formato 9:16. Para o feed use a versão 4:5." },
  { id: "shorts", label: "YouTube Shorts", note: "Título e botões na parte de baixo e à direita: mantenha o essencial na zona tracejada." },
];

/** Enquadramento da capa na grelha do Instagram (3:4, centrado). */
export const GRID_RATIO = "3 / 4";

export function safeZoneStyle() {
  return {
    left: `${SAFE_ZONE.left}%`,
    right: `${100 - SAFE_ZONE.right}%`,
    top: `${SAFE_ZONE.top}%`,
    bottom: `${100 - SAFE_ZONE.bottom}%`,
  } as const;
}
