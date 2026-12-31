import type { Metadata } from "next";
import { FaceSwapScreen } from "@/components/FaceSwapScreen";

// Fora dos motores de busca enquanto o modo pode estar desligado.
export const metadata: Metadata = { title: "Trocar o rosto no seu vídeo", robots: { index: false } };

export default function Page() {
  return <FaceSwapScreen />;
}
