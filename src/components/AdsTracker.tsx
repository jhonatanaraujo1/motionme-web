"use client";

import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { syncAdsConsent, trackPageView } from "@/lib/ads";
import { getCookieChoice, subscribeCookieChoice } from "@/lib/cookie-consent";

export function AdsTracker() {
  const path = usePathname();
  const choice = useSyncExternalStore(subscribeCookieChoice, getCookieChoice, () => null);

  useEffect(() => {
    syncAdsConsent();
    if (choice === "all") trackPageView(path);
  }, [choice, path]);

  return null;
}
