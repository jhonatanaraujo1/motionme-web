"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { countStep, trendOf } from "@/lib/steps";

/** Conta quem abre a página inicial ou um trend. O regresso do Stripe não conta: é a mesma pessoa a meio da compra. */
export function StepCounter() {
  const path = usePathname();
  useEffect(() => {
    if ((path === "/" || trendOf(path)) && !new URLSearchParams(window.location.search).has("checkout")) countStep("OPEN");
  }, [path]);
  return null;
}
