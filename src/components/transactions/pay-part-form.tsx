"use client";

import { useState } from "react";
import { payPartAction } from "@/actions/transactions";
import { Button } from "@/components/ui/button";
import { Field, FormError } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import { SubmitButton } from "@/components/ui/submit-button";
import { useActionForm } from "@/components/ui/use-action-form";
import { formatBRL, parseMoneyToCents } from "@/lib/money";

/** Registra que só uma parte do valor foi paga (ou recebida); o resto continua pendente. */
export function PayPartForm({
  id,
  income,
  description,
  remainingCents,
  onDone,
}: {
  /** Lançamento pendente que vai ser dividido. */
  id: string;
  income: boolean;
  description: string;
  /** Quanto ainda falta pagar/receber. */
  remainingCents: number;
  onDone: () => void;
}) {
  const [state, action, pending] = useActionForm(payPartAction, onDone);
  const [typed, setTyped] = useState<number | null>(null);
  const fe = state?.fieldErrors ?? {};
  const left = typed != null && typed > 0 && typed <= remainingCents ? remainingCents - typed : null;
  return (
    <form
      onSubmit={action}
      onInput={(e) => {
        const el = e.target as HTMLInputElement;
        if (el.name === "amount") setTyped(parseMoneyToCents(el.value));
      }}
      className="space-y-4"
      noValidate
    >
      <input type="hidden" name="id" value={id} />
      <p className="text-sm text-muted">
        Falta {income ? "receber" : "pagar"} <strong className="tabular text-fg">{formatBRL(remainingCents)}</strong> de{" "}
        <strong className="text-fg">{description}</strong>. Informe quanto você {income ? "recebeu" : "pagou"} agora; o restante
        continua {income ? "a receber" : "a pagar"}.
      </p>
      <Field
        label={income ? "Valor recebido" : "Valor pago"}
        htmlFor="part-amount"
        error={fe.amount}
        hint={
          left == null
            ? undefined
            : left === 0
              ? `Isso quita tudo: fica ${income ? "recebido" : "pago"}.`
              : `Fica faltando ${formatBRL(left)}.`
        }
      >
        <MoneyInput id="part-amount" name="amount" autoFocus aria-invalid={!!fe.amount} />
      </Field>
      {state && !state.ok && !Object.keys(fe).length ? <FormError>{state.error}</FormError> : null}
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
        <SubmitButton pending={pending} pendingText="Salvando...">
          Registrar
        </SubmitButton>
      </div>
    </form>
  );
}
