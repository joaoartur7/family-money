"use client";

import type { ReactNode } from "react";
import { payInvoiceAction, saveCardAction } from "@/actions/cards";
import { useActionForm } from "@/components/ui/use-action-form";
import { DialogTrigger } from "@/components/ui/dialog-trigger";
import { Field, FormError, Input, Select } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import { ColorPicker } from "@/components/ui/pickers";
import { SubmitButton } from "@/components/ui/submit-button";
import { Button } from "@/components/ui/button";
import { CARD_BRANDS, CARD_COLORS } from "@/lib/defaults";
import { formatBRL } from "@/lib/money";
import { monthLabel } from "@/lib/dates";

export type CardInitial = {
  id: string;
  name: string;
  brand: string;
  limitCents: number;
  closingDay: number;
  dueDay: number;
  color: string;
  paymentAccountId: string | null;
  holderId: string | null;
};

type Opt = { id: string; name: string };

export function CardForm({
  initial,
  accounts,
  members,
  isFamily,
  onDone,
}: {
  initial?: CardInitial;
  accounts: Opt[];
  members: Opt[];
  isFamily: boolean;
  onDone?: () => void;
}) {
  const [state, action, pending] = useActionForm(saveCardAction, () => onDone?.());
  const fe = state?.fieldErrors ?? {};
  const days = Array.from({ length: 31 }, (_, i) => i + 1);
  return (
    <form onSubmit={action} className="space-y-4" noValidate>
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome do cartão" htmlFor="card-name" error={fe.name}>
          <Input id="card-name" name="name" defaultValue={initial?.name} placeholder="Ex.: Nubank Ultravioleta" autoFocus aria-invalid={!!fe.name} />
        </Field>
        <Field label="Bandeira" htmlFor="card-brand">
          <Select id="card-brand" name="brand" defaultValue={initial?.brand ?? "MASTERCARD"}>
            {CARD_BRANDS.map((b) => (
              <option key={b.value} value={b.value}>
                {b.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Limite" htmlFor="card-limit" error={fe.limit} className="sm:col-span-1">
          <MoneyInput id="card-limit" name="limit" defaultCents={initial?.limitCents} aria-invalid={!!fe.limit} />
        </Field>
        <Field label="Dia do fechamento" htmlFor="card-closing" error={fe.closingDay}>
          <Select id="card-closing" name="closingDay" defaultValue={initial?.closingDay ?? 1}>
            {days.map((d) => (
              <option key={d} value={d}>
                Dia {d}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Dia do vencimento" htmlFor="card-due" error={fe.dueDay}>
          <Select id="card-due" name="dueDay" defaultValue={initial?.dueDay ?? 10}>
            {days.map((d) => (
              <option key={d} value={d}>
                Dia {d}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <div className={isFamily ? "grid gap-4 sm:grid-cols-2" : ""}>
        <Field label="Conta de pagamento" htmlFor="card-account" hint="Sugerida ao pagar a fatura.">
          <Select id="card-account" name="paymentAccountId" defaultValue={initial?.paymentAccountId ?? accounts[0]?.id ?? ""}>
            <option value="">Nenhuma</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </Field>
        {isFamily ? (
          <Field label="Titular" htmlFor="card-holder">
            <Select id="card-holder" name="holderId" defaultValue={initial?.holderId ?? ""}>
              <option value="">Família</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
      </div>
      <Field label="Cor do cartão">
        <ColorPicker name="color" colors={CARD_COLORS} defaultValue={initial?.color} />
      </Field>
      {state && !state.ok && !Object.keys(fe).length ? <FormError>{state.error}</FormError> : null}
      <div className="flex justify-end gap-2 pt-1">
        {onDone ? (
          <Button variant="ghost" onClick={onDone}>
            Cancelar
          </Button>
        ) : null}
        <SubmitButton pending={pending} pendingText="Salvando...">{initial ? "Salvar alterações" : "Adicionar cartão"}</SubmitButton>
      </div>
    </form>
  );
}

export function CardDialog(props: {
  trigger: ReactNode;
  initial?: CardInitial;
  accounts: Opt[];
  members: Opt[];
  isFamily: boolean;
}) {
  const { trigger, ...rest } = props;
  return (
    <DialogTrigger trigger={trigger} title={props.initial ? "Editar cartão" : "Novo cartão de crédito"}>
      {(close) => <CardForm {...rest} onDone={close} />}
    </DialogTrigger>
  );
}

function localToday() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function PayInvoiceForm({
  cardId,
  month,
  remainingCents,
  accounts,
  defaultAccountId,
  onDone,
}: {
  cardId: string;
  month: string;
  remainingCents: number;
  accounts: Opt[];
  defaultAccountId?: string | null;
  onDone?: () => void;
}) {
  const [state, action, pending] = useActionForm(payInvoiceAction, () => onDone?.());
  const fe = state?.fieldErrors ?? {};
  if (accounts.length === 0) {
    return <p className="text-sm text-muted">Cadastre uma conta para registrar o pagamento da fatura.</p>;
  }
  return (
    <form onSubmit={action} className="space-y-4" noValidate>
      <input type="hidden" name="cardId" value={cardId} />
      <input type="hidden" name="month" value={month} />
      <div className="rounded-xl bg-surface-2 px-4 py-3 text-sm">
        <span className="text-muted">Em aberto na fatura de {monthLabel(month)}: </span>
        <strong className="tabular">{formatBRL(remainingCents)}</strong>
      </div>
      <Field label="Pagar com" htmlFor="pay-account" error={fe.accountId}>
        <Select id="pay-account" name="accountId" defaultValue={defaultAccountId ?? accounts[0]?.id}>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-[1fr_170px]">
        <Field label="Valor pago" htmlFor="pay-amount" error={fe.amount} hint="Pode ser um pagamento parcial.">
          <MoneyInput id="pay-amount" name="amount" defaultCents={remainingCents || null} aria-invalid={!!fe.amount} />
        </Field>
        <Field label="Data" htmlFor="pay-date" error={fe.date}>
          <Input id="pay-date" name="date" type="date" defaultValue={localToday()} />
        </Field>
      </div>
      {state && !state.ok && !Object.keys(fe).length ? <FormError>{state.error}</FormError> : null}
      <div className="flex justify-end gap-2 pt-1">
        {onDone ? (
          <Button variant="ghost" onClick={onDone}>
            Cancelar
          </Button>
        ) : null}
        <SubmitButton pending={pending} pendingText="Registrando...">Registrar pagamento</SubmitButton>
      </div>
    </form>
  );
}

export function PayInvoiceDialog({
  trigger,
  ...props
}: {
  trigger: ReactNode;
  cardId: string;
  month: string;
  remainingCents: number;
  accounts: Opt[];
  defaultAccountId?: string | null;
}) {
  return (
    <DialogTrigger trigger={trigger} title="Pagar fatura" size="sm">
      {(close) => <PayInvoiceForm {...props} onDone={close} />}
    </DialogTrigger>
  );
}
