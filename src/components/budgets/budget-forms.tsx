"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Copy, Loader2, Pencil, Trash2 } from "lucide-react";
import { copyPreviousBudgetsAction, deleteBudgetAction, saveBudgetAction } from "@/actions/budgets";
import { useActionForm } from "@/components/ui/use-action-form";
import { DialogTrigger } from "@/components/ui/dialog-trigger";
import { Field, FormError, Select } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import { SubmitButton } from "@/components/ui/submit-button";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { Modal } from "@/components/ui/modal";
import { RowMenu } from "@/components/ui/row-menu";
import { monthLabel } from "@/lib/dates";

type Cat = { id: string; name: string };

export function BudgetForm({
  month,
  categories,
  categoryId,
  limitCents,
  onDone,
}: {
  month: string;
  categories: Cat[];
  categoryId?: string;
  limitCents?: number;
  onDone?: () => void;
}) {
  const [state, action, pending] = useActionForm(saveBudgetAction, () => onDone?.());
  const fe = state?.fieldErrors ?? {};
  const fixed = !!categoryId && limitCents != null;
  return (
    <form onSubmit={action} className="space-y-4" noValidate>
      <input type="hidden" name="month" value={month} />
      {fixed ? <input type="hidden" name="categoryId" value={categoryId} /> : null}
      <Field label="Categoria" htmlFor="b-cat" error={fe.categoryId}>
        <Select id="b-cat" name={fixed ? undefined : "categoryId"} defaultValue={categoryId ?? categories[0]?.id} disabled={fixed}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={`Limite para ${monthLabel(month)}`} htmlFor="b-limit" error={fe.limit}>
        <MoneyInput id="b-limit" name="limit" defaultCents={limitCents ?? null} autoFocus aria-invalid={!!fe.limit} />
      </Field>
      {state && !state.ok && !Object.keys(fe).length ? <FormError>{state.error}</FormError> : null}
      <div className="flex justify-end gap-2 pt-1">
        {onDone ? (
          <Button variant="ghost" onClick={onDone}>
            Cancelar
          </Button>
        ) : null}
        <SubmitButton pending={pending} pendingText="Salvando...">Salvar limite</SubmitButton>
      </div>
    </form>
  );
}

export function BudgetDialog({
  trigger,
  ...props
}: {
  trigger: ReactNode;
  month: string;
  categories: Cat[];
  categoryId?: string;
  limitCents?: number;
}) {
  return (
    <DialogTrigger trigger={trigger} title={props.limitCents != null ? "Editar limite" : "Definir limite de gastos"} size="sm">
      {(close) => <BudgetForm {...props} onDone={close} />}
    </DialogTrigger>
  );
}

export function BudgetRowActions({
  id,
  month,
  category,
  limitCents,
}: {
  id: string;
  month: string;
  category: Cat;
  limitCents: number;
}) {
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();
  if (pending) return <Loader2 className="size-4 animate-spin text-muted" />;
  return (
    <>
      <RowMenu
        items={[
          { label: "Editar limite", icon: <Pencil />, onSelect: () => setEditing(true) },
          {
            label: "Remover limite",
            icon: <Trash2 />,
            danger: true,
            onSelect: () => startTransition(async () => void (await deleteBudgetAction(id))),
          },
        ]}
      />
      <Modal open={editing} onClose={() => setEditing(false)} title={`Limite · ${category.name}`} size="sm">
        <BudgetForm month={month} categories={[category]} categoryId={category.id} limitCents={limitCents} onDone={() => setEditing(false)} />
      </Modal>
    </>
  );
}

export function CopyBudgetsButton({ month }: { month: string }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <div className="relative">
      <Button
        variant="outline"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const res = await copyPreviousBudgetsAction(month);
            if (res?.ok) {
              if (res.message) toast(res.message);
              return;
            }
            setMessage(res ? { ok: false, text: res.error ?? "" } : null);
            setTimeout(() => setMessage(null), 3500);
          })
        }
      >
        {pending ? <Loader2 className="animate-spin" /> : <Copy />}
        Copiar mês anterior
      </Button>
      {message ? (
        <p
          role="status"
          className={`absolute right-0 top-full z-10 mt-2 w-max max-w-xs rounded-lg border border-border bg-surface px-3 py-2 text-[12px] shadow-[var(--shadow-pop)] ${message.ok ? "text-success" : "text-danger"}`}
        >
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
