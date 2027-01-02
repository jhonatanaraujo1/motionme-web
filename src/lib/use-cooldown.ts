import { useEffect, useState } from "react";

/** O servidor não manda outro código antes de passar um minuto: o botão mostra quanto falta. */
export const CODE_COOLDOWN_S = 60;

export function useCooldown(): [number, (seconds: number) => void] {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (left <= 0) return;
    const id = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);
  return [left, setLeft];
}
