"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { saveTransactionAction } from "@/actions/transactions";
import { useActionForm } from "@/components/ui/use-action-form";
import { Field, FormError, Input, Label, Select, Textarea } from "@/components/ui/field";
import { AccountOptgroups } from "@/components/accounts/account-optgroups";
import { MoneyInput } from "@/components/ui/money-input";
import { SubmitButton } from "@/components/ui/submit-button";
import { Button } from "@/components/ui/button";
import { iconFor } from "@/components/category-icon";
import { formatBRL, parseMoneyToCents, splitInstallments } from "@/lib/money";
import { addMonthsToISODate, formatDate, invoiceMonthFor, monthLabel } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { defaultFirstDue } from "@/lib/pix-installments";
import type { FormOptions } from "@/lib/options";

export type TransactionInitial = {
  id: string;
  type: "INCOME" | "EXPENSE";
  description: string;
  amountCents: number;
  date: string; // YYYY-MM-DD
  categoryId: string | null;
  accountId: string | null;
  cardId: string | null;
  paid: boolean;
  memberId: string | null;
  notes: string | null;
  installmentNumber: number | null;
  installmentTotal: number | null;
  /** Cobrança de um gasto fixo ativo (assinatura, conta do mês ou financiamento). */
  recurrenceKind?: "SUBSCRIPTION" | "BILL" | "FINANCING" | null;
};

const MAX_INSTALLMENTS = 48;

function clampInstallments(n: number) {
  return Math.min(MAX_INSTALLMENTS, Math.max(1, Math.round(n)));
}

function localToday() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Botões de escolha lado a lado (ex.: Parcelado | Assinatura). */
function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex h-10 items-center rounded-xl bg-surface-2 p-1">
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={cn(
            "h-8 cursor-pointer rounded-lg px-3.5 text-[13px] font-medium whitespace-nowrap transition-colors",
            value === v ? "bg-surface text-fg shadow-sm" : "text-muted hover:text-fg",
          )}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/** Número de parcelas com − e +. */
function InstallmentStepper({ id, text, setText, min = 1 }: { id: string; text: string; setText: (v: string) => void; min?: number }) {
  const n = Math.max(min, clampInstallments(Number(text) || min));
  return (
    <div className="flex items-center gap-2">
      <div className="flex h-10 items-center rounded-xl border border-border bg-surface focus-within:border-primary focus-within:ring-4 focus-within:ring-[var(--ring)]">
        <button
          type="button"
          aria-label="Menos uma parcela"
          disabled={n <= min}
          onClick={() => setText(String(Math.max(min, n - 1)))}
          className="flex size-10 cursor-pointer items-center justify-center text-muted hover:text-fg disabled:cursor-default disabled:opacity-40"
        >
          <Minus className="size-4" />
        </button>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          aria-label="Número de parcelas"
          value={text}
          onChange={(e) => setText(e.target.value.replace(/\D/g, "").slice(0, 2))}
          onBlur={() => setText(String(n))}
          onFocus={(e) => e.target.select()}
          className="tabular h-full w-10 bg-transparent text-center text-sm font-medium text-fg outline-none"
        />
        <button
          type="button"
          aria-label="Mais uma parcela"
          disabled={n >= MAX_INSTALLMENTS}
          onClick={() => setText(String(clampInstallments(n + 1)))}
          className="flex size-10 cursor-pointer items-center justify-center text-muted hover:text-fg disabled:cursor-default disabled:opacity-40"
        >
          <Plus className="size-4" />
        </button>
      </div>
      <span className="text-[13px] text-muted">{n === 1 ? "À vista" : "parcelas"}</span>
    </div>
  );
}

export function TransactionForm({
  type,
  options,
  initial,
  defaultSource,
  onDone,
}: {
  type: "INCOME" | "EXPENSE";
  options: FormOptions;
  initial?: TransactionInitial;
  defaultSource?: string;
  onDone?: () => void;
}) {
  const [state, action, pending] = useActionForm(saveTransactionAction, () => onDone?.());
  const fe = state?.fieldErrors ?? {};
  const isExpense = type === "EXPENSE";
  const editing = !!initial;

  const categories = options.categories.filter((c) => c.kind === type);
  const firstSource = options.accounts[0] ? `acc:${options.accounts[0].id}` : isExpense && options.cards[0] ? `card:${options.cards[0].id}` : "";
  const initialSource = initial
    ? initial.cardId
      ? `card:${initial.cardId}`
      : `acc:${initial.accountId}`
    : defaultSource ?? firstSource;

  const [source, setSource] = useState(initialSource);
  const [date, setDate] = useState(initial?.date ?? localToday());
  const [paid, setPaid] = useState(initial?.paid ?? true);
  const [paidTouched, setPaidTouched] = useState(editing);
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? "");
  // Parcelado (a pessoa digita o número de parcelas) ou assinatura (repete todo mês até cancelar).
  const [plan, setPlan] = useState<"parcelado" | "assinatura">("parcelado");
  const [installmentsText, setInstallmentsText] = useState("1");
  const subscription = plan === "assinatura";
  const installments = clampInstallments(Number(installmentsText) || 1);
  const [amountText, setAmountText] = useState("");
  // Pix parcelado: despesa paga com conta, dividida em parcelas mensais "a pagar".
  const [pixPlan, setPixPlan] = useState<"vista" | "parcelado">("vista");
  // Vencimento da 1ª parcela: segue a data da compra (+1 mês) até a pessoa escolher outro.
  const [firstDueChoice, setFirstDueChoice] = useState<string | null>(null);
  const [showNotes, setShowNotes] = useState(!!initial?.notes);

  const isCard = source.startsWith("card:");
  const card = isCard ? options.cards.find((c) => `card:${c.id}` === source) : undefined;
  const pixParcelado = !isCard && isExpense && !editing && pixPlan === "parcelado";
  const pixCount = Math.max(2, installments);

  // Datas futuras começam como pendentes (até o usuário marcar manualmente).
  const effectivePaid = paidTouched ? paid : date <= localToday();

  const preview = useMemo(() => {
    if (!card || !date) return null;
    const invoice = invoiceMonthFor(date, card.closingDay, card.dueDay);
    const cents = parseMoneyToCents(amountText);
    const parts = cents && !subscription && installments > 1 ? splitInstallments(cents, installments) : null;
    return { invoice, parts, cents };
  }, [card, date, amountText, installments, subscription]);

  const firstDue = firstDueChoice ?? (date ? defaultFirstDue(date) : "");
  const firstDueBeforePurchase = !!firstDue && !!date && firstDue < date;

  const pixPreview = useMemo(() => {
    if (!pixParcelado || !firstDue || firstDueBeforePurchase) return null;
    const cents = parseMoneyToCents(amountText);
    return {
      parts: cents ? splitInstallments(cents, pixCount) : null,
      first: firstDue,
      last: addMonthsToISODate(firstDue, pixCount - 1),
    };
  }, [pixParcelado, firstDue, firstDueBeforePurchase, amountText, pixCount]);

  const noSources = options.accounts.length === 0 && (!isExpense || options.cards.length === 0);

  if (noSources) {
    return (
      <div className="space-y-4 text-sm text-muted">
        <p>
          Cadastre primeiro uma <strong className="text-fg">conta</strong>
          {isExpense ? <> ou um <strong className="text-fg">cartão</strong></> : null} para registrar lançamentos.
        </p>
        <div className="flex gap-2">
          <Link href="/contas" className="font-medium text-primary hover:underline">
            Ir para Contas
          </Link>
          {isExpense ? (
            <Link href="/cartoes" className="font-medium text-primary hover:underline">
              Ir para Cartões
            </Link>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={action}
      className="space-y-4"
      noValidate
      onInput={(e) => {
        const t = e.target as HTMLInputElement;
        if (t.name === "amount") setAmountText(t.value);
      }}
    >
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="categoryId" value={categoryId} />

      <div className="grid gap-4 sm:grid-cols-[1fr_170px]">
        <Field label="Valor" htmlFor="tx-amount" error={fe.amount}>
          <MoneyInput
            id="tx-amount"
            name="amount"
            defaultCents={initial?.amountCents}
            autoFocus
            aria-invalid={!!fe.amount}
            onBlur={(e) => setAmountText(e.target.value)}
          />
        </Field>
        <Field label={pixParcelado ? "Data da compra" : "Data"} htmlFor="tx-date" error={fe.date}>
          <Input id="tx-date" name="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </Field>
      </div>

      <Field label="Descrição" htmlFor="tx-desc" error={fe.description}>
        <Input
          id="tx-desc"
          name="description"
          defaultValue={initial?.description}
          placeholder={isExpense ? "Ex.: Supermercado, aluguel, farmácia" : "Ex.: Salário, rendimento, venda"}
          maxLength={120}
          aria-invalid={!!fe.description}
        />
      </Field>

      <div>
        <Label>Categoria</Label>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Categoria">
          {categories.map((c) => {
            const Icon = iconFor(c.icon);
            const selected = categoryId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setCategoryId(selected ? "" : c.id)}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[12px] font-medium transition-colors [&_svg]:size-3.5",
                  selected ? "border-transparent text-fg" : "border-border text-muted hover:bg-surface-2 hover:text-fg",
                )}
                style={selected ? { background: `color-mix(in srgb, ${c.color} 16%, transparent)` } : undefined}
              >
                <Icon style={{ color: c.color }} />
                {c.name}
              </button>
            );
          })}
        </div>
        {fe.categoryId ? <p className="mt-1.5 text-[12px] text-danger">{fe.categoryId}</p> : null}
      </div>

      <div className={cn("grid gap-4", options.isFamily && "sm:grid-cols-2")}>
        <Field label={isExpense ? "Pago com" : "Recebido em"} htmlFor="tx-source" error={fe.source}>
          <Select id="tx-source" name="source" value={source} onChange={(e) => setSource(e.target.value)}>
            <AccountOptgroups accounts={options.accounts} />
            {isExpense && options.cards.length ? (
              <optgroup label="Cartões de crédito">
                {options.cards.map((c) => (
                  <option key={c.id} value={`card:${c.id}`}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            ) : null}
          </Select>
        </Field>
        {options.isFamily ? (
          <Field label="Responsável" htmlFor="tx-member">
            <Select id="tx-member" name="memberId" defaultValue={initial?.memberId ?? options.currentUserId}>
              {options.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
      </div>

      {isCard && !editing ? (
        <div>
          <Label htmlFor={subscription ? undefined : "tx-installments"}>Parcelamento</Label>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              label="Tipo de compra"
              value={plan}
              onChange={setPlan}
              options={[
                ["parcelado", "Parcelado"],
                ["assinatura", "Assinatura"],
              ]}
            />
            {/* O valor enviado já vem corrigido (1 a 48), mesmo se a pessoa enviar sem sair do campo. */}
            <input type="hidden" name="installments" value={subscription ? "assinatura" : installments} />
            {subscription ? null : <InstallmentStepper id="tx-installments" text={installmentsText} setText={setInstallmentsText} />}
          </div>
          {!subscription && Number(installmentsText) > MAX_INSTALLMENTS ? (
            <p className="mt-1.5 text-[12px] text-muted">O máximo é {MAX_INSTALLMENTS} parcelas.</p>
          ) : null}
        </div>
      ) : null}

      {isCard && preview ? (
        <div className="rounded-xl bg-surface-2 px-3.5 py-2.5 text-[12px] text-muted">
          {subscription ? (
            <>
              {preview.cents ? <strong className="text-fg">{formatBRL(preview.cents)}</strong> : "O valor"} todo mês no cartão, a
              partir da fatura de <strong className="text-fg">{monthLabel(preview.invoice)}</strong>, até você cancelar a
              assinatura.
            </>
          ) : preview.parts ? (
            <>
              {preview.parts.length}x de <strong className="text-fg">{formatBRL(preview.parts[1] ?? preview.parts[0])}</strong>
              {preview.parts[0] !== preview.parts[1] ? <> (1ª de {formatBRL(preview.parts[0])})</> : null}, a partir da fatura de{" "}
              <strong className="text-fg">{monthLabel(preview.invoice)}</strong>.
            </>
          ) : (
            <>
              Entra na fatura de <strong className="text-fg">{monthLabel(preview.invoice)}</strong>.
            </>
          )}
        </div>
      ) : null}

      {!isCard && isExpense && !editing ? (
        <div>
          <Label htmlFor={pixParcelado ? "tx-pix-installments" : undefined}>Pagamento</Label>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              label="Forma de pagamento"
              value={pixPlan}
              onChange={(v) => {
                setPixPlan(v);
                if (v === "parcelado" && installments < 2) setInstallmentsText("2");
              }}
              options={[
                ["vista", "À vista"],
                ["parcelado", "Parcelado no Pix"],
              ]}
            />
            {pixParcelado ? (
              <>
                <input type="hidden" name="installments" value={pixCount} />
                <InstallmentStepper id="tx-pix-installments" text={installmentsText} setText={setInstallmentsText} min={2} />
              </>
            ) : null}
          </div>
          {pixParcelado ? (
            <Field
              className="mt-3 sm:max-w-[260px]"
              label="Vencimento da 1ª parcela"
              htmlFor="tx-first-due"
              error={fe.firstDue ?? (firstDueBeforePurchase ? "O 1º vencimento não pode ser antes da compra." : undefined)}
              hint="As outras vencem no mesmo dia dos meses seguintes."
            >
              <Input
                id="tx-first-due"
                name="firstDue"
                type="date"
                value={firstDue}
                min={date || undefined}
                onChange={(e) => setFirstDueChoice(e.target.value || null)}
                aria-invalid={!!fe.firstDue || firstDueBeforePurchase}
              />
            </Field>
          ) : null}
          {pixParcelado && Number(installmentsText) > MAX_INSTALLMENTS ? (
            <p className="mt-1.5 text-[12px] text-muted">O máximo é {MAX_INSTALLMENTS} parcelas.</p>
          ) : null}
        </div>
      ) : null}

      {pixPreview ? (
        <div className="rounded-xl bg-surface-2 px-3.5 py-2.5 text-[12px] text-muted">
          {pixPreview.parts ? (
            <>
              {pixPreview.parts.length}x de <strong className="text-fg">{formatBRL(pixPreview.parts[1] ?? pixPreview.parts[0])}</strong>
              {pixPreview.parts[0] !== pixPreview.parts[1] ? <> (1ª de {formatBRL(pixPreview.parts[0])})</> : null}
            </>
          ) : (
            <>{pixCount} parcelas</>
          )}
          , de <strong className="text-fg">{formatDate(pixPreview.first)}</strong> a{" "}
          <strong className="text-fg">{formatDate(pixPreview.last)}</strong>. Cada parcela entra como “a pagar” no mês dela (as
          que vencem até hoje já entram como pagas). Se o banco cobra juros, coloque no valor o total com juros.
        </div>
      ) : null}

      {!isCard && !pixParcelado ? (
        <label className="flex cursor-pointer items-center gap-2.5 text-sm">
          <input
            type="checkbox"
            name="paid"
            checked={effectivePaid}
            onChange={(e) => {
              setPaid(e.target.checked);
              setPaidTouched(true);
            }}
            className="size-4 cursor-pointer accent-[var(--primary)]"
          />
          {isExpense ? "Já foi pago" : "Já foi recebido"}
          <span className="text-[12px] text-muted">
            {effectivePaid ? "(entra no saldo da conta)" : "(fica como pendente)"}
          </span>
        </label>
      ) : null}

      {showNotes ? (
        <Field label="Observações" htmlFor="tx-notes" error={fe.notes}>
          <Textarea id="tx-notes" name="notes" defaultValue={initial?.notes ?? ""} maxLength={500} rows={2} />
        </Field>
      ) : (
        <button
          type="button"
          onClick={() => setShowNotes(true)}
          className="cursor-pointer text-[13px] font-medium text-primary hover:underline"
        >
          + Adicionar observação
        </button>
      )}

      {editing && initial?.recurrenceKind === "SUBSCRIPTION" ? (
        <p className="text-[12px] text-muted">
          Esta compra é uma assinatura: as próximas cobranças também vão usar estes dados.
        </p>
      ) : null}

      {editing && initial?.recurrenceKind === "BILL" ? (
        <p className="text-[12px] text-muted">
          {isExpense ? "Este é um gasto fixo" : "Esta é uma receita fixa"}: os próximos meses também vão usar estes dados.
        </p>
      ) : null}

      {editing && initial?.recurrenceKind === "FINANCING" ? (
        <p className="text-[12px] text-muted">
          Parcela {initial.installmentNumber}/{initial.installmentTotal} de um financiamento: a mudança vale só para esta
          parcela.
        </p>
      ) : editing && initial?.installmentTotal ? (
        <p className="text-[12px] text-muted">
          Editando a parcela {initial.installmentNumber}/{initial.installmentTotal}. As demais parcelas não mudam.
        </p>
      ) : null}

      {state && !state.ok && !Object.keys(fe).length ? <FormError>{state.error}</FormError> : null}

      <div className="flex justify-end gap-2 pt-1">
        {onDone ? (
          <Button variant="ghost" onClick={onDone}>
            Cancelar
          </Button>
        ) : null}
        <SubmitButton pending={pending} pendingText="Salvando...">{editing ? "Salvar alterações" : isExpense ? "Adicionar despesa" : "Adicionar receita"}</SubmitButton>
      </div>
    </form>
  );
}
