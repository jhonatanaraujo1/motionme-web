"use client";

import { useId } from "react";

/** Código de 6 dígitos. Aceita colar e a sugestão do telemóvel; ao sexto dígito avisa com `onFull`. */
export function CodeInput({ value, onChange, onFull, error, disabled }: { value: string; onChange: (v: string) => void; onFull?: (v: string) => void; error?: string | null; disabled?: boolean }) {
  const id = useId();
  function take(raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, 6);
    onChange(digits);
    if (digits.length === 6 && digits !== value) onFull?.(digits);
  }
  return (
    <div>
      <label className="lbl" htmlFor={id}>
        Código de 6 dígitos
      </label>
      <input
        id={id}
        className="field code-input"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        value={value}
        onChange={(e) => take(e.target.value)}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-e` : undefined}
        placeholder="······"
        enterKeyHint="done"
      />
      {error && (
        <p id={`${id}-e`} className="err" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
