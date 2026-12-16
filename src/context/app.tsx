"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ConsentSheet } from "@/components/ConsentSheet";
import { LoginModal } from "@/components/LoginModal";
import { PurchaseSheet, type PurchaseOptions } from "@/components/PurchaseSheet";
import { clearSession, getAccessToken, loginRequest, logoutRequest, msUntilExpiry, onSessionChange, refreshSession } from "@/lib/api/client";
import { getConsent, getWallet } from "@/lib/api/endpoints";
import type { ConsentStatus } from "@/lib/api/types";

type Status = "loading" | "anon" | "authed";
type ToastKind = "ok" | "bad";

interface AppContextValue {
  status: Status;
  balance: number | null;
  pendingPayment: boolean;
  setPendingPayment: (v: boolean) => void;
  refreshBalance: () => Promise<number | null>;
  /** Abre o login se necessário; resolve true quando há sessão, false se fechar. */
  requireAuth: (message?: string) => Promise<boolean>;
  openLogin: () => void;
  logout: () => Promise<void>;
  openPurchase: (o?: PurchaseOptions) => void;
  /** Garante consentimento v2: resolve true se já aceite ou aceite agora. */
  ensureConsent: () => Promise<boolean>;
  toast: (message: string, kind?: ToastKind) => void;
}

const Ctx = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp fora do AppProvider");
  return v;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [balance, setBalance] = useState<number | null>(null);
  const [pendingPayment, setPendingPayment] = useState(false);
  const [login, setLogin] = useState<{ message?: string } | null>(null);
  const [purchase, setPurchase] = useState<PurchaseOptions | null>(null);
  const [consent, setConsent] = useState<ConsentStatus | null>(null);
  const [toastState, setToast] = useState<{ message: string; kind: ToastKind } | null>(null);
  const loginResolvers = useRef<Array<(ok: boolean) => void>>([]);
  const consentResolvers = useRef<Array<(ok: boolean) => void>>([]);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const toast = useCallback((message: string, kind: ToastKind = "ok") => {
    setToast({ message, kind });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  }, []);

  const refreshBalance = useCallback(async () => {
    try {
      const w = await getWallet();
      setBalance(w.balance);
      return w.balance;
    } catch {
      return null;
    }
  }, []);

  // Arranque: tenta restaurar a sessão a partir do cookie httpOnly (via BFF).
  useEffect(() => {
    let live = true;
    refreshSession().then((ok) => {
      if (!live) return;
      setStatus(ok ? "authed" : "anon");
      if (ok) void refreshBalance();
    });
    const off = onSessionChange((has) => {
      setStatus(has ? "authed" : "anon");
      if (!has) setBalance(null);
    });
    return () => {
      live = false;
      off();
    };
  }, [refreshBalance]);

  // Renovação antecipada do access token (1 min antes de expirar) e ao voltar ao separador.
  useEffect(() => {
    if (status !== "authed") return;
    const tick = () => {
      if (msUntilExpiry() < 60_000) void refreshSession();
    };
    const id = setInterval(tick, 20_000);
    const onVisible = () => document.visibilityState === "visible" && tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [status]);

  const settleLogin = useCallback((ok: boolean) => {
    loginResolvers.current.splice(0).forEach((r) => r(ok));
  }, []);

  const requireAuth = useCallback(
    (message?: string) => {
      if (getAccessToken()) return Promise.resolve(true);
      return new Promise<boolean>((resolve) => {
        loginResolvers.current.push(resolve);
        setLogin({ message });
      });
    },
    [],
  );

  const doLogin = useCallback(
    async (email: string, password: string) => {
      await loginRequest(email, password);
      setLogin(null);
      void refreshBalance();
      settleLogin(true);
    },
    [refreshBalance, settleLogin],
  );

  const closeLogin = useCallback(() => {
    setLogin(null);
    settleLogin(false);
  }, [settleLogin]);

  const logout = useCallback(async () => {
    await logoutRequest().catch(() => clearSession());
  }, []);

  const ensureConsent = useCallback(async () => {
    try {
      const c = await getConsent();
      if (c.accepted) return true;
      return await new Promise<boolean>((resolve) => {
        consentResolvers.current.push(resolve);
        setConsent(c);
      });
    } catch {
      return false;
    }
  }, []);

  const settleConsent = useCallback((ok: boolean) => {
    setConsent(null);
    consentResolvers.current.splice(0).forEach((r) => r(ok));
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      status,
      balance,
      pendingPayment,
      setPendingPayment,
      refreshBalance,
      requireAuth,
      openLogin: () => void requireAuth(),
      logout,
      openPurchase: (o = {}) => setPurchase(o),
      ensureConsent,
      toast,
    }),
    [status, balance, pendingPayment, refreshBalance, requireAuth, logout, ensureConsent, toast],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      {login && <LoginModal onClose={closeLogin} onLogin={doLogin} message={login.message} />}
      {purchase && <PurchaseSheet options={purchase} balance={balance} onClose={() => setPurchase(null)} />}
      {consent && <ConsentSheet consent={consent} onClose={() => settleConsent(false)} onAccepted={() => settleConsent(true)} />}
      <div className="toast-root" aria-live="polite" role="status">
        {toastState && <div className={`toast${toastState.kind === "bad" ? " bad" : ""}`}>{toastState.message}</div>}
      </div>
    </Ctx.Provider>
  );
}
