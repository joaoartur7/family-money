"use client";

import { useState, useTransition, type ReactNode } from "react";
import { History, Loader2, Pencil, Trash2 } from "lucide-react";
import { addContributionAction, deleteContributionAction, deleteGoalAction, saveGoalAction } from "@/actions/goals";
import { useActionForm } from "@/components/ui/use-action-form";
import { DialogTrigger } from "@/components/ui/dialog-trigger";
import { Field, FormError, Input, Label } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import { ColorPicker } from "@/components/ui/pickers";
import { SubmitButton } from "@/components/ui/submit-button";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { RowMenu } from "@/components/ui/row-menu";
import { Avatar } from "@/components/ui/misc";
import { iconFor } from "@/components/category-icon";
import { COLOR_SWATCHES, GOAL_TYPE_ICON, GOAL_TYPE_LABEL } from "@/lib/defaults";
import { formatBRL } from "@/lib/money";
import { formatDate } from "@/lib/dates";
import { OwnerField, type OwnerOptions } from "@/components/family/owner-field";
import { cn } from "@/lib/utils";

type GoalType = keyof typeof GOAL_TYPE_LABEL;

export type GoalInitial = {
  id: string;
  name: string;
  type: GoalType;
  targetCents: number;
  deadline: string | null;
  color: string;
  ownerId: string | null;
};

function localToday() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function GoalForm({ initial, onDone, owners }: { initial?: GoalInitial; onDone?: () => void; owners?: OwnerOptions }) {
  const [state, action, pending] = useActionForm(saveGoalAction, () => onDone?.());
  const [type, setType] = useState<GoalType>(initial?.type ?? "RESERVE");
  const fe = state?.fieldErrors ?? {};
  return (
    <form onSubmit={action} className="space-y-4" noValidate>
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="type" value={type} />
      <div>
        <Label>Tipo de meta</Label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Tipo de meta">
          {(Object.keys(GOAL_TYPE_LABEL) as GoalType[]).map((t) => {
            const Icon = iconFor(GOAL_TYPE_ICON[t]);
            return (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={type === t}
                onClick={() => setType(t)}
                className={cn(
                  "flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-[12px] font-medium transition-colors",
                  type === t ? "border-primary bg-primary-soft text-primary" : "border-border text-muted hover:bg-surface-2 hover:text-fg",
                )}
              >
                <Icon className="size-[18px]" />
                {GOAL_TYPE_LABEL[t]}
              </button>
            );
          })}
        </div>
      </div>
      <Field label="Nome da meta" htmlFor="goal-name" error={fe.name}>
        <Input
          id="goal-name"
          name="name"
          defaultValue={initial?.name}
          placeholder={type === "TRAVEL" ? "Ex.: Férias em Lisboa" : type === "PURCHASE" ? "Ex.: Carro novo" : "Ex.: Reserva de emergência"}
          aria-invalid={!!fe.name}
          autoFocus
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Valor da meta" htmlFor="goal-target" error={fe.target}>
          <MoneyInput id="goal-target" name="target" defaultCents={initial?.targetCents} aria-invalid={!!fe.target} />
        </Field>
        <Field label="Prazo" htmlFor="goal-deadline" error={fe.deadline} hint="Opcional">
          <Input id="goal-deadline" name="deadline" type="date" defaultValue={initial?.deadline ?? ""} />
        </Field>
      </div>
      {!initial ? (
        <Field label="Já guardado" htmlFor="goal-initial" hint="Opcional: quanto você já tem para esta meta.">
          <MoneyInput id="goal-initial" name="initial" />
        </Field>
      ) : null}
      {owners ? <OwnerField id="goal-owner" label="Responsável" owners={owners} value={initial ? initial.ownerId : undefined} /> : null}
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
        <SubmitButton pending={pending} pendingText="Salvando...">{initial ? "Salvar alterações" : "Criar meta"}</SubmitButton>
      </div>
    </form>
  );
}

export function GoalDialog({ trigger, initial, owners }: { trigger: ReactNode; initial?: GoalInitial; owners?: OwnerOptions }) {
  return (
    <DialogTrigger trigger={trigger} title={initial ? "Editar meta" : "Nova meta financeira"}>
      {(close) => <GoalForm initial={initial} onDone={close} owners={owners} />}
    </DialogTrigger>
  );
}

export function ContributionForm({
  goalId,
  savedCents,
  defaultDirection = "deposit",
  onDone,
}: {
  goalId: string;
  savedCents: number;
  defaultDirection?: "deposit" | "withdraw";
  onDone?: () => void;
}) {
  const [state, action, pending] = useActionForm(addContributionAction, () => onDone?.());
  const [direction, setDirection] = useState(defaultDirection);
  const fe = state?.fieldErrors ?? {};
  return (
    <form onSubmit={action} className="space-y-4" noValidate>
      <input type="hidden" name="goalId" value={goalId} />
      <input type="hidden" name="direction" value={direction} />
      <div className="inline-flex w-full rounded-xl bg-surface-2 p-1" role="radiogroup" aria-label="Tipo de movimentação">
        {(["deposit", "withdraw"] as const).map((d) => (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={direction === d}
            onClick={() => setDirection(d)}
            disabled={d === "withdraw" && savedCents <= 0}
            className={cn(
              "flex-1 cursor-pointer rounded-lg py-2 text-[13px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
              direction === d ? "bg-surface text-fg shadow-sm" : "text-muted hover:text-fg",
            )}
          >
            {d === "deposit" ? "Guardar dinheiro" : "Resgatar"}
          </button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_170px]">
        <Field label="Valor" htmlFor="c-amount" error={fe.amount} hint={direction === "withdraw" ? `Guardado: ${formatBRL(savedCents)}` : undefined}>
          <MoneyInput id="c-amount" name="amount" autoFocus aria-invalid={!!fe.amount} />
        </Field>
        <Field label="Data" htmlFor="c-date" error={fe.date}>
          <Input id="c-date" name="date" type="date" defaultValue={localToday()} />
        </Field>
      </div>
      <Field label="Observação" htmlFor="c-note" hint="Opcional">
        <Input id="c-note" name="note" maxLength={120} placeholder="Ex.: 13º salário" />
      </Field>
      {state && !state.ok && !Object.keys(fe).length ? <FormError>{state.error}</FormError> : null}
      <div className="flex justify-end gap-2 pt-1">
        {onDone ? (
          <Button variant="ghost" onClick={onDone}>
            Cancelar
          </Button>
        ) : null}
        <SubmitButton pending={pending} pendingText="Salvando...">{direction === "deposit" ? "Guardar" : "Resgatar"}</SubmitButton>
      </div>
    </form>
  );
}

export function ContributionDialog({ trigger, goalId, goalName, savedCents }: { trigger: ReactNode; goalId: string; goalName: string; savedCents: number }) {
  return (
    <DialogTrigger trigger={trigger} title={goalName} description="Registre quanto foi guardado ou resgatado." size="sm">
      {(close) => <ContributionForm goalId={goalId} savedCents={savedCents} onDone={close} />}
    </DialogTrigger>
  );
}

export type ContributionItem = {
  id: string;
  amountCents: number;
  date: string;
  note: string | null;
  user: { name: string; color: string } | null;
  canDelete: boolean;
};

export function GoalActions({
  goal,
  canEdit,
  contributions,
  locked = false,
  owners,
}: {
  goal: GoalInitial;
  canEdit: boolean;
  contributions: ContributionItem[];
  owners?: OwnerOptions;
  /** Além do limite do plano Grátis: dá para excluir, não editar. */
  locked?: boolean;
}) {
  const [mode, setMode] = useState<"edit" | "delete" | "history" | null>(null);
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <RowMenu
        items={[
          { label: "Histórico", icon: <History />, onSelect: () => setMode("history") },
          { label: "Editar meta", icon: <Pencil />, onSelect: () => setMode("edit"), hidden: !canEdit || locked },
          { label: "Excluir meta", icon: <Trash2 />, danger: true, onSelect: () => setMode("delete"), hidden: !canEdit },
        ]}
      />
      <Modal open={mode === "edit"} onClose={() => setMode(null)} title="Editar meta">
        <GoalForm initial={goal} owners={owners} onDone={() => setMode(null)} />
      </Modal>
      <Modal open={mode === "history"} onClose={() => setMode(null)} title={`Histórico · ${goal.name}`}>
        {contributions.length === 0 ? (
          <p className="text-sm text-muted">Nenhuma movimentação ainda.</p>
        ) : (
          <ul className="-mx-5 -my-2 divide-y divide-border">
            {contributions.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-5 py-3">
                {c.user ? <Avatar name={c.user.name} color={c.user.color} size="sm" className="ring-0" /> : null}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{c.amountCents >= 0 ? "Depósito" : "Resgate"}</p>
                  <p className="truncate text-[12px] text-muted">
                    {formatDate(c.date)}
                    {c.note ? ` · ${c.note}` : ""}
                    {c.user ? ` · ${c.user.name}` : ""}
                  </p>
                </div>
                <span className={cn("tabular text-sm font-semibold", c.amountCents >= 0 ? "text-income" : "text-expense")}>
                  {c.amountCents >= 0 ? "+ " : "− "}
                  {formatBRL(Math.abs(c.amountCents))}
                </span>
                {c.canDelete ? (
                  <button
                    type="button"
                    aria-label="Excluir movimentação"
                    onClick={() => {
                      setBusy(c.id);
                      startTransition(async () => {
                        await deleteContributionAction(c.id);
                        setBusy(null);
                      });
                    }}
                    className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-subtle hover:bg-danger-soft hover:text-danger"
                  >
                    {busy === c.id ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Modal>
      <Modal open={mode === "delete"} onClose={() => setMode(null)} title="Excluir meta" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-muted">
            A meta <strong className="text-fg">{goal.name}</strong> e todo o seu histórico serão excluídos.
          </p>
          <FormError>{error}</FormError>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setMode(null)} disabled={pending}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const res = await deleteGoalAction(goal.id);
                  if (res && !res.ok) return setError(res.error ?? "Erro ao excluir.");
                  setMode(null);
                })
              }
            >
              {pending ? <Loader2 className="animate-spin" /> : null}
              Excluir meta
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
