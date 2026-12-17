import type { KeyboardEvent } from "react";

/**
 * Navegação por setas num `role="radiogroup"` (padrão WAI-ARIA): as setas movem a seleção
 * e só o rádio ativo fica na ordem do Tab (`tabIndex={checked ? 0 : -1}` em cada rádio).
 */
export function onRadioKeys(e: KeyboardEvent<HTMLElement>): void {
  const keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Home", "End"];
  if (!keys.includes(e.key)) return;
  const radios = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]:not([disabled])'));
  if (radios.length === 0) return;
  const current = radios.indexOf(document.activeElement as HTMLElement);
  let next = current < 0 ? 0 : current;
  if (e.key === "Home") next = 0;
  else if (e.key === "End") next = radios.length - 1;
  else if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (next + 1) % radios.length;
  else next = (next - 1 + radios.length) % radios.length;
  e.preventDefault();
  radios[next]?.focus();
  radios[next]?.click();
}
