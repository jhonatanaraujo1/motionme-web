"use client";

import { useEffect } from "react";
import { INVITE_KEY, inviteFrom } from "@/lib/referral";
import { writeSession } from "@/lib/storage";

/** Quem chega por um convite (`?convite=`) pode ver o site à vontade: o código espera, neste separador, até criar conta. */
export function InviteCapture() {
  useEffect(() => {
    const code = inviteFrom(window.location.search);
    if (code) writeSession(INVITE_KEY, code);
  }, []);
  return null;
}
