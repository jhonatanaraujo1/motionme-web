"use client";

import { Alert } from "@/components/Fields";
import { LinesSkeleton } from "@/components/Skeletons";
import { getLedger, getPayments } from "@/lib/api/endpoints";
import type { LedgerKind } from "@/lib/api/types";
import { messageFor } from "@/lib/errors";
import { formatDate, formatDateTime, formatEur, formatInt } from "@/lib/format";
import { useResource } from "@/lib/use-resource";

const LEDGER_LABEL: Record<LedgerKind, string> = {
  PURCHASE: "Compra de moedas",
  DEBIT: "Vídeo gerado",
  REFUND: "Estorno",
  ADJUSTMENT: "Ajuste",
  REFERRAL: "Indique e ganhe",
  GRANT: "Moedas oferecidas",
};

/** Texto do movimento. Um prémio negativo é o que se retira quando a compra do amigo é devolvida: tem de se perceber porquê. */
export function ledgerLabel(kind: LedgerKind, amount: number): string {
  if (kind === "REFERRAL" && amount < 0) return "Indique e ganhe (devolução)";
  return LEDGER_LABEL[kind] ?? kind;
}

export function LedgerSection() {
  const ledger = useResource(() => getLedger(50), []);
  return (
    <section className="form-card" aria-labelledby="moedas">
      <h2 id="moedas" style={{ fontSize: 22 }}>
        Movimentos de moedas
      </h2>
      {ledger.loading && !ledger.data && <LinesSkeleton lines={3} />}
      {ledger.error != null && <Alert kind="err">{messageFor(ledger.error)}</Alert>}
      {ledger.data && ledger.data.length === 0 && <p className="muted small mt">Ainda não há movimentos.</p>}
      {ledger.data && ledger.data.length > 0 && (
        <div className="scroll-x mt">
          <table className="tbl">
            <caption className="sr-only">Histórico de moedas</caption>
            <thead>
              <tr>
                <th scope="col">Data</th>
                <th scope="col">Movimento</th>
                <th scope="col" className="num">
                  Moedas
                </th>
                <th scope="col" className="num">
                  Saldo
                </th>
              </tr>
            </thead>
            <tbody>
              {ledger.data.map((l) => (
                <tr key={l.id}>
                  <td>{formatDateTime(l.createdAt)}</td>
                  <td>{ledgerLabel(l.kind, l.amount)}</td>
                  <td className={`num ${l.amount > 0 ? "pos" : "neg"}`}>{l.amount > 0 ? `+${formatInt(l.amount)}` : formatInt(l.amount)}</td>
                  <td className="num">{formatInt(l.balanceAfter)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

const PAYMENT_STATUS: Record<string, { label: string; cls: string }> = {
  PAID: { label: "Pago", cls: "ok" },
  PENDING: { label: "A aguardar pagamento", cls: "warn" },
  CREATED: { label: "A aguardar pagamento", cls: "warn" },
  REFUNDED: { label: "Reembolsado", cls: "exp" },
  DISPUTED: { label: "Em disputa", cls: "warn" },
  FAILED: { label: "Falhou", cls: "fail" },
  MISMATCH: { label: "Em revisão", cls: "warn" },
  EXPIRED: { label: "Expirado", cls: "exp" },
};

export function PaymentsSection() {
  const payments = useResource(() => getPayments(50), []);
  return (
    <section className="form-card" aria-labelledby="pagamentos">
      <h2 id="pagamentos" style={{ fontSize: 22 }}>
        Histórico de compras
      </h2>
      {payments.loading && !payments.data && <LinesSkeleton lines={3} />}
      {payments.error != null && <Alert kind="err">{messageFor(payments.error)}</Alert>}
      {payments.data && payments.data.length === 0 && <p className="muted small mt">Ainda não fez compras.</p>}
      {payments.data && payments.data.length > 0 && (
        <div className="scroll-x mt">
          <table className="tbl">
            <caption className="sr-only">Histórico de pagamentos</caption>
            <thead>
              <tr>
                <th scope="col">Data</th>
                <th scope="col">Pacote</th>
                <th scope="col" className="num">
                  Moedas
                </th>
                <th scope="col" className="num">
                  Valor (IVA incl.)
                </th>
                <th scope="col">Estado</th>
              </tr>
            </thead>
            <tbody>
              {payments.data.map((p) => {
                const st = PAYMENT_STATUS[p.status] ?? { label: p.status, cls: "exp" };
                return (
                  <tr key={p.id}>
                    <td>{formatDate(p.paidAt ?? p.createdAt)}</td>
                    <td>{p.packageName}</td>
                    <td className="num">{formatInt(p.coins)}</td>
                    <td className="num">{formatEur(p.amountCents)}</td>
                    <td>
                      <span className={`badge ${st.cls}`}>{st.label}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

