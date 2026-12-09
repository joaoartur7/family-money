"use client";

import type { ReactNode } from "react";
import { saveAccountAction } from "@/actions/accounts";
import { saveTransferAction } from "@/actions/transactions";
import { useActionForm } from "@/components/ui/use-action-form";
import { DialogTrigger } from "@/components/ui/dialog-trigger";
import { Field, FormError, Input, Select } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import { ColorPicker } from "@/components/ui/pickers";
import { SubmitButton } from "@/components/ui/submit-button";
import { Button } from "@/components/ui/button";
import { ACCOUNT_TYPE_LABEL, COLOR_SWATCHES } from "@/lib/defaults";
import { OwnerField, type OwnerOptions } from "@/components/family/owner-field";

export type AccountInitial = {
  id: string;
  name: string;
  institution: string | null;
  type: keyof typeof ACCOUNT_TYPE_LABEL;
  initialBalanceCents: number;
  color: string;
  ownerId: string | null;
};

function localToday() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function AccountForm({ initial, onDone, owners }: { initial?: AccountInitial; onDone?: () => void; owners?: OwnerOptions }) {
  const [state, action, pending] = useActionForm(saveAccountAction, () => onDone?.());
  const fe = state?.fieldErrors ?? {};
  return (
    <form onSubmit={action} className="space-y-4" noValidate>
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome da conta" htmlFor="acc-name" error={fe.name}>
          <Input id="acc-name" name="name" defaultValue={initial?.name} placeholder="Ex.: Conta conjunta" autoFocus aria-invalid={!!fe.name} />
        </Field>
        <Field label="Instituição" htmlFor="acc-inst" hint="Opcional">
          <Input id="acc-inst" name="institution" defaultValue={initial?.institution ?? ""} placeholder="Ex.: Nubank, Itaú" />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tipo" htmlFor="acc-type">
          <Select id="acc-type" name="type" defaultValue={initial?.type ?? "CHECKING"}>
            {Object.entries(ACCOUNT_TYPE_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Saldo inicial" htmlFor="acc-balance" error={fe.initialBalance} hint="Saldo antes dos lançamentos no app.">
          <MoneyInput id="acc-balance" name="initialBalance" defaultCents={initial?.initialBalanceCents ?? null} />
        </Field>
      </div>
      {owners ? <OwnerField id="acc-owner" label="Titular" owners={owners} value={initial ? initial.ownerId : undefined} /> : null}
      <Field label="Cor">
        <ColorPicker name="color" colors={COLOR_SWATCHES} defaultValue={initial?.color} />
      </Field>
      {state && !state.ok && !Object.keys(fe).length ? <FormError>{state.error}</FormError> : null}
      <div className="flex justify-end gap-2 pt-1">
        {onDone ? (
          <Button variant="ghost" onClick={onDone}>
            Cancelar
          </Button>
        ) : null}
        <SubmitButton pending={pending} pendingText="Salvando...">{initial ? "Salvar alterações" : "Criar conta"}</SubmitButton>
      </div>
    </form>
  );
}

export function AccountDialog({ trigger, initial, owners }: { trigger: ReactNode; initial?: AccountInitial; owners?: OwnerOptions }) {
  return (
    <DialogTrigger trigger={trigger} title={initial ? "Editar conta" : "Nova conta"}>
      {(close) => <AccountForm initial={initial} onDone={close} owners={owners} />}
    </DialogTrigger>
  );
}

export function TransferForm({ accounts, onDone }: { accounts: { id: string; name: string }[]; onDone?: () => void }) {
  const [state, action, pending] = useActionForm(saveTransferAction, () => onDone?.());
  const fe = state?.fieldErrors ?? {};
  return (
    <form onSubmit={action} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="De" htmlFor="tr-from" error={fe.fromId}>
          <Select id="tr-from" name="fromId" defaultValue={accounts[0]?.id}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Para" htmlFor="tr-to" error={fe.toId}>
          <Select id="tr-to" name="toId" defaultValue={accounts[1]?.id}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_170px]">
        <Field label="Valor" htmlFor="tr-amount" error={fe.amount}>
          <MoneyInput id="tr-amount" name="amount" autoFocus aria-invalid={!!fe.amount} />
        </Field>
        <Field label="Data" htmlFor="tr-date" error={fe.date}>
          <Input id="tr-date" name="date" type="date" defaultValue={localToday()} />
        </Field>
      </div>
      <Field label="Descrição" htmlFor="tr-desc" hint="Opcional">
        <Input id="tr-desc" name="description" placeholder="Ex.: Reserva do mês" maxLength={120} />
      </Field>
      {state && !state.ok && !Object.keys(fe).length ? <FormError>{state.error}</FormError> : null}
      <div className="flex justify-end gap-2 pt-1">
        {onDone ? (
          <Button variant="ghost" onClick={onDone}>
            Cancelar
          </Button>
        ) : null}
        <SubmitButton pending={pending} pendingText="Transferindo...">Transferir</SubmitButton>
      </div>
    </form>
  );
}

export function TransferDialog({ trigger, accounts }: { trigger: ReactNode; accounts: { id: string; name: string }[] }) {
  return (
    <DialogTrigger trigger={trigger} title="Transferência entre contas" description="Move dinheiro sem contar como receita ou despesa.">
      {(close) =>
        accounts.length < 2 ? (
          <p className="text-sm text-muted">Você precisa de pelo menos duas contas ativas para transferir.</p>
        ) : (
          <TransferForm accounts={accounts} onDone={close} />
        )
      }
    </DialogTrigger>
  );
}
