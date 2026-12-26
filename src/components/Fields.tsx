"use client";

import { useId, useState, type ChangeEventHandler, type ReactNode } from "react";
import { passwordStrength } from "@/lib/validation/password";

interface FieldProps {
  label: ReactNode;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  autoComplete?: string;
  inputMode?: "text" | "numeric" | "tel" | "email";
  placeholder?: string;
  error?: string | null;
  hint?: string;
  optional?: boolean;
  required?: boolean;
  maxLength?: number;
  /** Máscara aplicada ao valor escrito/colado. */
  mask?: (v: string) => string;
  name?: string;
  onBlur?: () => void;
  disabled?: boolean;
  enterKeyHint?: "next" | "done" | "go" | "send";
}

export function Field({ label, value, onChange, type = "text", autoComplete, inputMode, placeholder, error, hint, optional, required, maxLength, mask, name, onBlur, disabled, enterKeyHint }: FieldProps) {
  const id = useId();
  const onInput: ChangeEventHandler<HTMLInputElement> = (e) => onChange(mask ? mask(e.target.value) : e.target.value);
  return (
    <div>
      <label className="lbl" htmlFor={id}>
        {label} {optional && <span className="opt-tag">(opcional)</span>}
      </label>
      <input
        id={id}
        name={name}
        className="field"
        type={type}
        value={value}
        onChange={onInput}
        onBlur={onBlur}
        autoComplete={autoComplete}
        inputMode={inputMode}
        placeholder={placeholder}
        required={required}
        maxLength={maxLength}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-e` : hint ? `${id}-h` : undefined}
        autoCapitalize={type === "email" ? "none" : undefined}
        autoCorrect={type === "email" ? "off" : undefined}
        enterKeyHint={enterKeyHint ?? (type === "email" ? "next" : undefined)}
        spellCheck={type === "email" || type === "password" ? false : undefined}
      />
      {error ? (
        <p id={`${id}-e`} className="err" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-h`} className="note">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

interface PasswordProps {
  label: ReactNode;
  value: string;
  onChange: (v: string) => void;
  autoComplete: "current-password" | "new-password";
  /** Mostra o indicador de força (registo, reposição, alteração). */
  meter?: boolean;
  email?: string;
  error?: string | null;
}

export function PasswordField({ label, value, onChange, autoComplete, meter, email, error }: PasswordProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const s = meter ? passwordStrength(value, email) : null;
  return (
    <div>
      <label className="lbl" htmlFor={id}>
        {label}
      </label>
      <div className="pwrap">
        <input
          id={id}
          className="field"
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-d`}
          autoCapitalize="none"
          autoCorrect="off"
          enterKeyHint="done"
          spellCheck={false}
        />
        <button type="button" onClick={() => setVisible((v) => !v)} aria-pressed={visible}>
          {visible ? "Ocultar" : "Mostrar"}
        </button>
      </div>
      <div id={`${id}-d`} aria-live="polite">
        {s && value.length > 0 && (
          <>
            <div className="meter" data-s={s.score} aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </div>
            <p className="note">
              <span className="tert" style={{ float: "right" }}>
                {Math.min(value.length, 99)}/12{value.length >= 12 ? "+" : ""}
              </span>
              {s.label && <strong>{s.label}. </strong>}
              {s.hint}
            </p>
          </>
        )}
        {s && value.length === 0 && <p className="note">12 ou mais caracteres. Dica: 3 palavras juntas.</p>}
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

export function Check({ checked, onChange, children, error }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; error?: string | null }) {
  return (
    <div>
      <label className="check">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-invalid={error ? true : undefined} />
        <span>{children}</span>
      </label>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Os emails de um dominio novo caem muitas vezes no lixo: dize-lo em todos os ecras onde se fica a espera de um. */
export function SpamNotice({ what = "o email" }: { what?: string }) {
  return (
    <Alert kind="warn">
      <strong>Não encontra {what}?</strong> Veja na pasta <strong>Spam</strong> ou <strong>Lixo</strong>. Se lá estiver, marque como «Não é lixo» para receber os próximos.
    </Alert>
  );
}

export function Alert({ kind, children }: { kind: "err" | "ok" | "warn" | "info"; children: ReactNode }) {
  return (
    <div className={`alert ${kind}`} role={kind === "err" ? "alert" : "status"}>
      {children}
    </div>
  );
}
