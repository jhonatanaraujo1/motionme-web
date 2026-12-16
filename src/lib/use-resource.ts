"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface Resource<T> {
  data: T | null;
  error: unknown;
  loading: boolean;
  reload: () => void;
  /** Substitui os dados localmente (ex.: resultado de polling). */
  set: (v: T) => void;
}

interface Settled<T> {
  key: string;
  data: T | null;
  error: unknown;
}

/**
 * Carrega dados com estados explícitos (loading/erro/dados). `enabled=false` não faz pedidos.
 * Os dados ficam associados às `deps` com que foram pedidos: mudar de utilizador (deps) nunca mostra dados do anterior.
 */
export function useResource<T>(fetcher: (signal: AbortSignal) => Promise<T>, deps: readonly unknown[], enabled = true): Resource<T> {
  const [tick, setTick] = useState(0);
  const [res, setRes] = useState<Settled<T> | null>(null);
  const key = `${JSON.stringify(deps)}#${tick}`;
  const fetcherRef = useRef(fetcher);

  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  useEffect(() => {
    if (!enabled) return;
    const ctl = new AbortController();
    let live = true;
    fetcherRef
      .current(ctl.signal)
      .then((data) => live && setRes({ key, data, error: null }))
      .catch((error: unknown) => {
        if (live && !(error instanceof DOMException && error.name === "AbortError")) setRes({ key, data: null, error });
      });
    return () => {
      live = false;
      ctl.abort();
    };
  }, [enabled, key]);

  const current = res && res.key === key ? res : null;
  const reload = useCallback(() => setTick((t) => t + 1), []);
  const set = useCallback((data: T) => setRes({ key, data, error: null }), [key]);
  return { data: current?.data ?? null, error: current?.error ?? null, loading: enabled && current === null, reload, set };
}
