"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Alert } from "@/components/Fields";
import { BALANCE_BEFORE_KEY, PURCHASE_AT_KEY, RETURN_PATH_KEY } from "@/components/PurchaseSheet";
import { useApp } from "@/context/app";
import { confirmPurchase } from "@/lib/ads";
import { getPayments, getWallet } from "@/lib/api/endpoints";
import { isInternalPath } from "@/lib/safe-redirect";
import { readSession, writeSession } from "@/lib/storage";

const POLL_MS = 3_000;
const POLL_MAX = 60; // ~3 min

type Phase = "idle" | "polling" | "waiting" | "done";

/**
 * Regresso do Stripe (?checkout=success|cancel). As moedas SÓ chegam pelo webhook do backend: aqui nunca se
 * credita nada; apenas se consulta o saldo (GET /wallet) até ele subir.
 */
export function CheckoutReturn() {
  const { status, setPendingPayment, refreshBalance, toast } = useApp();
  const router = useRouter();
  const pathname = usePathname();
  const [phase, setPhase] = useState<Phase>("idle");
  const started = useRef(false);
  const alive = useRef(false);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    if (status === "loading" || started.current) return;
    const result = new URLSearchParams(window.location.search).get("checkout");
    if (result !== "success" && result !== "cancel") return;

    // Volta ao ecrã onde o utilizador estava (ex.: /t/slug), com foto e trend intactas.
    const back = readSession(RETURN_PATH_KEY);
    if (isInternalPath(back) && back !== pathname) {
      router.replace(`${back}?checkout=${result}`);
      return;
    }
    started.current = true;
    writeSession(RETURN_PATH_KEY, null);
    window.history.replaceState(null, "", pathname);

    if (result === "cancel") {
      toast("Pagamento cancelado. Não foi cobrado nada.");
      return;
    }
    if (status !== "authed") {
      toast("Entre na sua conta para ver as moedas.", "bad");
      return;
    }

    const baseline = Number(readSession(BALANCE_BEFORE_KEY) ?? "0");
    // Folga de 2 min para relógios dessincronizados entre o browser e o servidor.
    const since = Number(readSession(PURCHASE_AT_KEY) ?? "0") - 120_000;
    writeSession(BALANCE_BEFORE_KEY, null);
    writeSession(PURCHASE_AT_KEY, null);
    (async () => {
      setPhase("polling");
      setPendingPayment(true);
      for (let i = 0; i < POLL_MAX && alive.current; i++) {
        try {
          // O estado do pagamento é a fonte de verdade; o saldo sozinho falha se o utilizador gastar moedas entretanto.
          const [w, recent] = await Promise.all([getWallet(), getPayments(5)]);
          const mine = recent.filter((p) => Date.parse(p.createdAt) >= since);
          const paid = mine.some((p) => p.status === "PAID");
          if (paid || w.balance > baseline) {
            if (paid) confirmPurchase();
            await refreshBalance();
            setPendingPayment(false);
            setPhase("done");
            toast("Pagamento confirmado. As moedas já estão na sua conta.");
            return;
          }
          if (mine.length > 0 && mine.every((p) => p.status === "FAILED" || p.status === "MISMATCH")) {
            setPendingPayment(false);
            setPhase("done");
            toast("O pagamento não foi concluído. Não foi cobrado nada.", "bad");
            return;
          }
        } catch {
          // falha transitória: tenta de novo
        }
        await new Promise((r) => setTimeout(r, POLL_MS));
      }
      if (alive.current) setPhase("waiting");
    })();
  }, [status, pathname, router, setPendingPayment, refreshBalance, toast]);

  if (phase === "polling") {
    return (
      <div className="wrap">
        <Alert kind="info">A confirmar o pagamento… As moedas aparecem aqui assim que o pagamento for confirmado. Pode continuar a navegar.</Alert>
      </div>
    );
  }
  if (phase === "waiting") {
    return (
      <div className="wrap">
        <Alert kind="warn">
          Ainda a aguardar a confirmação do pagamento. MB WAY e Multibanco podem demorar. As moedas ficam na conta assim que o pagamento for confirmado. Pode consultar o estado em Conta.
        </Alert>
      </div>
    );
  }
  return null;
}
