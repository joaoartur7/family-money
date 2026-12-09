"use client";

import { useMemo, useState } from "react";
import { saveFixedExpenseAction } from "@/actions/fixed-expenses";
import { useActionForm } from "@/components/ui/use-action-form";
import { Field, FormError, Input, Label, Select, Textarea } from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import { SubmitButton } from "@/components/ui/submit-button";
import { Button } from "@/components/ui/button";
import { formatBRL, parseMoneyToCents } from "@/lib/money";
import { addMonths, formatDate, monthLabel } from "@/lib/dates";
import {
  amountAt,
  installmentNumberAt,
  parsePercentToBp,
  remainingFrom,
  sacMonthlyDecrease,
  suggestedPaidBefore,
} from "@/lib/recurrence-math";
import { cn } from "@/lib/utils";
import type { FormOptions } from "@/lib/options";
import type { AssetKind, FixedInitial, InstallmentKind } from "@/lib/fixed-expenses";

/** Atalhos de contas do mês: preenchem o nome e a categoria. */
const BILL_PRESETS: { label: string; category: string }[] = [
  { label: "Água", category: "Contas da casa" },
  { label: "Luz", category: "Contas da casa" },
  { label: "Internet", category: "Contas da casa" },
  { label: "Aluguel", category: "Moradia" },
  { label: "Condomínio", category: "Moradia" },
  { label: "Celular", category: "Contas da casa" },
  { label: "Gás", category: "Contas da casa" },
  { label: "Plano de saúde", category: "Saúde" },
  { label: "Escola", category: "Educação" },
  { label: "Academia", category: "Saúde" },
];

/** Atalhos de receitas fixas. */
const INCOME_PRESETS: { label: string; category: string }[] = [
  { label: "Salário", category: "Salário" },
  { label: "Aluguel recebido", category: "Outras receitas" },
  { label: "Pensão", category: "Outras receitas" },
  { label: "Freelance", category: "Freelance" },
  { label: "Rendimentos", category: "Rendimentos" },
];

export const ASSETS: { value: AssetKind; label: string; name: string; category: string }[] = [
  { value: "HOUSE", label: "Casa ou apartamento", name: "Financiamento da casa", category: "Moradia" },
  { value: "CAR", label: "Carro", name: "Financiamento do carro", category: "Transporte" },
  { value: "MOTORCYCLE", label: "Moto", name: "Financiamento da moto", category: "Transporte" },
  { value: "LAND", label: "Terreno", name: "Financiamento do terreno", category: "Moradia" },
  { value: "OTHER", label: "Outro", name: "Financiamento", category: "Outros" },
];

export const MODES: { value: InstallmentKind; label: string; description: string }[] = [
  { value: "FIXED", label: "Fixas", description: "Mesmo valor todo mês (comum em carro e moto)." },
  { value: "SAC", label: "Diminuem todo mês (SAC)", description: "Começam maiores e caem um pouco a cada mês (comum em casa)." },
  { value: "ADJUSTABLE", label: "Reajustadas", description: "Mudam com um índice (IPCA, INCC...). Você atualiza o valor quando mudar." },
];

function localToday() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const toInt = (v: string) => {
  const n = Number(v.replace(/\D/g, ""));
  return Number.isFinite(n) ? n : 0;
};

export function FixedExpenseForm({
  kind,
  type = "EXPENSE",
  options,
  initial,
  onDone,
  onBack,
}: {
  kind: "BILL" | "FINANCING" | "SUBSCRIPTION";
  /** Receita fixa (salário, aluguel recebido...) ou gasto fixo. */
  type?: "INCOME" | "EXPENSE";
  options: FormOptions;
  initial?: FixedInitial;
  onDone?: () => void;
  onBack?: () => void;
}) {
  const [state, action, pending] = useActionForm(saveFixedExpenseAction, () => onDone?.());
  const fe = state?.fieldErrors ?? {};
  const editing = !!initial;
  const financing = kind === "FINANCING";
  const income = type === "INCOME";
  const presets = income ? INCOME_PRESETS : BILL_PRESETS;
  const categories = options.categories.filter((c) => c.kind === type);
  const categoryByName = (name: string) => categories.find((c) => c.name.toLowerCase() === name.toLowerCase())?.id ?? "";
  const today = localToday();
  const thisMonth = today.slice(0, 7);
  const nextMonth = addMonths(thisMonth, 1);

  const [description, setDescription] = useState(initial?.description ?? "");
  const [nameTouched, setNameTouched] = useState(editing);
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? "");
  const firstAccount = options.accounts[0] ? `acc:${options.accounts[0].id}` : "";
  const [source, setSource] = useState(initial?.source ?? firstAccount);
  const [dueDay, setDueDay] = useState(String(initial?.dueDay ?? Number(today.slice(8, 10))));
  const [startMonth, setStartMonth] = useState(thisMonth);

  // Financiamento
  const [assetType, setAssetType] = useState<AssetKind | "">(initial?.assetType ?? "");
  const [mode, setMode] = useState<InstallmentKind>(initial?.installmentMode ?? "FIXED");
  const [totalText, setTotalText] = useState("");
  const [downText, setDownText] = useState("");
  const [amountText, setAmountText] = useState("");
  const [installmentsText, setInstallmentsText] = useState("");
  const [paidCountText, setPaidCountText] = useState("0");
  const [rateText, setRateText] = useState(initial?.annualRateBp ? String(initial.annualRateBp / 100).replace(".", ",") : "");
  const [nextDueDate, setNextDueDate] = useState(today);

  const isCard = source.startsWith("card:");
  const sourceAccounts = options.accounts;
  const sourceCards = financing || income ? [] : options.cards;

  function pickAsset(value: AssetKind) {
    setAssetType(value);
    const asset = ASSETS.find((a) => a.value === value)!;
    if (!nameTouched) setDescription(asset.name);
    if (!editing) setCategoryId(categoryByName(asset.category));
  }

  // Prévia do financiamento: número da próxima parcela, quanto falta e quanto já foi pago.
  const preview = useMemo(() => {
    if (!financing || editing) return null;
    const total = toInt(installmentsText);
    const paidCount = toInt(paidCountText);
    const amount = parseMoneyToCents(amountText) ?? 0;
    const totalValue = parseMoneyToCents(totalText) ?? 0;
    const down = parseMoneyToCents(downText) ?? 0;
    const rate = parsePercentToBp(rateText) ?? 0;
    const decrease = mode === "SAC" ? sacMonthlyDecrease(totalValue - down, total, rate) : 0;
    if (!total || !amount || paidCount >= total) return { decrease, ready: false as const, paidCount, total };
    const rule = { amountCents: amount, installmentMode: mode, monthlyDecreaseCents: decrease, installmentTotal: total, paidInstallmentsBefore: paidCount };
    return {
      ready: true as const,
      decrease,
      total,
      paidCount,
      next: installmentNumberAt(paidCount, 0),
      remaining: total - paidCount,
      remainingCents: remainingFrom(rule, paidCount + 1),
      last: amountAt(rule, total - paidCount - 1),
      paidSuggestion: suggestedPaidBefore({ downPaymentCents: down, paidInstallments: paidCount, nextAmountCents: amount, monthlyDecreaseCents: decrease }),
    };
  }, [financing, editing, installmentsText, paidCountText, amountText, totalText, downText, rateText, mode]);

  const noAccounts = sourceAccounts.length === 0 && sourceCards.length === 0;
  if (noAccounts) {
    return (
      <div className="space-y-4 text-sm text-muted">
        <p>
          Cadastre primeiro uma <strong className="text-fg">conta</strong> para registrar {income ? "receitas fixas" : "gastos fixos"}.
        </p>
        <div className="flex justify-end">
          {onDone ? (
            <Button variant="ghost" onClick={onDone}>
              Fechar
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={action} className="space-y-4" noValidate>
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="type" value={type} />

      {financing ? (
        <div>
          <Label>O que você está financiando?</Label>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="O que você está financiando?">
            {ASSETS.map((a) => (
              <button
                key={a.value}
                type="button"
                role="radio"
                aria-checked={assetType === a.value}
                onClick={() => pickAsset(a.value)}
                className={cn(
                  "h-8 cursor-pointer rounded-full border px-3 text-[13px] font-medium transition-colors",
                  assetType === a.value
                    ? "border-primary bg-primary-soft text-primary"
                    : "border-border text-muted hover:border-border-strong hover:text-fg",
                )}
              >
                {a.label}
              </button>
            ))}
          </div>
          <input type="hidden" name="assetType" value={assetType} />
          {fe.assetType ? <p className="mt-1.5 text-[12px] text-danger">{fe.assetType}</p> : null}
        </div>
      ) : !editing ? (
        <div>
          <Label>Atalhos</Label>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                aria-pressed={description === p.label}
                onClick={() => {
                  setDescription(p.label);
                  setCategoryId(categoryByName(p.category));
                }}
                className={cn(
                  "h-8 cursor-pointer rounded-full border px-3 text-[13px] font-medium transition-colors",
                  description === p.label
                    ? "border-primary bg-primary-soft text-primary"
                    : "border-border text-muted hover:border-border-strong hover:text-fg",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <Field label="Nome" htmlFor="fx-desc" error={fe.description}>
        <Input
          id="fx-desc"
          name="description"
          value={description}
          onChange={(e) => {
            setDescription(e.target.value);
            setNameTouched(true);
          }}
          placeholder={financing ? "Ex.: Financiamento do carro" : income ? "Ex.: Salário" : "Ex.: Conta de luz"}
          maxLength={120}
          aria-invalid={!!fe.description}
        />
      </Field>

      {financing ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Valor total do bem" htmlFor="fx-total" error={fe.totalValue}>
              <MoneyInput
                id="fx-total"
                name="totalValue"
                defaultCents={initial?.totalValueCents}
                aria-invalid={!!fe.totalValue}
                onBlur={(e) => setTotalText(e.target.value)}
              />
            </Field>
            <Field label="Entrada (opcional)" htmlFor="fx-down" error={fe.downPayment}>
              <MoneyInput
                id="fx-down"
                name="downPayment"
                defaultCents={initial?.downPaymentCents}
                aria-invalid={!!fe.downPayment}
                onBlur={(e) => setDownText(e.target.value)}
              />
            </Field>
          </div>

          {editing ? (
            <p className="rounded-xl bg-surface-2 px-3.5 py-2.5 text-[12px] text-muted">
              {initial?.installmentTotal} parcelas · {initial?.paidInstallmentsBefore ?? 0} já pagas no cadastro ·{" "}
              {MODES.find((m) => m.value === initial?.installmentMode)?.label.toLowerCase()} · vencimento todo dia{" "}
              {initial?.dueDay}. Para mudar isso, encerre e cadastre de novo.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Número de parcelas" htmlFor="fx-installments" error={fe.installmentTotal}>
                  <Input
                    id="fx-installments"
                    name="installmentTotal"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="Ex.: 48"
                    value={installmentsText}
                    onChange={(e) => setInstallmentsText(e.target.value.replace(/\D/g, "").slice(0, 3))}
                    aria-invalid={!!fe.installmentTotal}
                  />
                </Field>
                <Field label="Parcelas já pagas" htmlFor="fx-paid-count" error={fe.paidInstallments}>
                  <Input
                    id="fx-paid-count"
                    name="paidInstallments"
                    inputMode="numeric"
                    autoComplete="off"
                    value={paidCountText}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setPaidCountText(e.target.value.replace(/\D/g, "").slice(0, 3))}
                    aria-invalid={!!fe.paidInstallments}
                  />
                </Field>
              </div>

              <div>
                <Label>Como funcionam as parcelas?</Label>
                <div className="grid gap-2" role="radiogroup" aria-label="Como funcionam as parcelas?">
                  {MODES.map((m) => (
                    <button
                      key={m.value}
                      type="button"
                      role="radio"
                      aria-checked={mode === m.value}
                      onClick={() => setMode(m.value)}
                      className={cn(
                        "flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors",
                        mode === m.value ? "border-primary bg-primary-soft/60" : "border-border hover:border-border-strong",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full border",
                          mode === m.value ? "border-primary" : "border-border-strong",
                        )}
                      >
                        {mode === m.value ? <span className="size-2 rounded-full bg-primary" /> : null}
                      </span>
                      <span>
                        <span className="block text-[13px] font-medium text-fg">{m.label}</span>
                        <span className="block text-[12px] text-muted">{m.description}</span>
                      </span>
                    </button>
                  ))}
                </div>
                <input type="hidden" name="installmentMode" value={mode} />
              </div>
            </>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label={editing ? "Valor da parcela deste mês" : mode === "FIXED" ? "Valor da parcela" : "Valor da próxima parcela"}
              htmlFor="fx-amount"
              error={fe.amount}
              hint={mode === "ADJUSTABLE" ? "Quando o valor mudar, é só editar aqui." : undefined}
            >
              <MoneyInput
                id="fx-amount"
                name="amount"
                defaultCents={initial?.amountCents}
                aria-invalid={!!fe.amount}
                onBlur={(e) => setAmountText(e.target.value)}
              />
            </Field>
            {editing ? null : (
              <Field label="Vencimento da próxima parcela" htmlFor="fx-next" error={fe.nextDueDate}>
                <Input
                  id="fx-next"
                  name="nextDueDate"
                  type="date"
                  value={nextDueDate}
                  onChange={(e) => setNextDueDate(e.target.value)}
                  aria-invalid={!!fe.nextDueDate}
                />
              </Field>
            )}
          </div>

          {mode === "SAC" ? (
            <Field
              label="Juros ao ano (%)"
              htmlFor="fx-rate"
              error={fe.annualRate}
              hint={
                preview?.decrease
                  ? `Com isso, a parcela cai cerca de ${formatBRL(preview.decrease)} por mês.`
                  : "Está no contrato (ex.: 9,5). Com ele calculamos quanto a parcela cai por mês."
              }
            >
              <Input
                id="fx-rate"
                name="annualRate"
                inputMode="decimal"
                autoComplete="off"
                placeholder="Ex.: 9,5"
                value={rateText}
                onChange={(e) => setRateText(e.target.value.replace(/[^\d.,]/g, "").slice(0, 6))}
                aria-invalid={!!fe.annualRate}
              />
            </Field>
          ) : null}

          <Field
            label="Quanto você já pagou até hoje"
            htmlFor="fx-paid-before"
            error={fe.paidBefore}
            hint={
              editing
                ? "Entrada + parcelas pagas antes do cadastro. As que você marcar como pagas aqui somam sozinhas."
                : preview?.ready
                  ? `Se deixar vazio, usamos ${formatBRL(preview.paidSuggestion)} (entrada + parcelas pagas).`
                  : "Entrada + parcelas já pagas. Se deixar vazio, calculamos para você."
            }
          >
            <MoneyInput id="fx-paid-before" name="paidBefore" defaultCents={initial?.paidBeforeCents} aria-invalid={!!fe.paidBefore} />
          </Field>
        </>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          <Field
            label="Valor"
            htmlFor="fx-amount"
            error={fe.amount}
            className="col-span-2 sm:col-span-1"
            hint={editing ? undefined : income ? "Se muda todo mês, coloque uma média." : "Se muda todo mês (água, luz), coloque uma média."}
          >
            <MoneyInput id="fx-amount" name="amount" defaultCents={initial?.amountCents} aria-invalid={!!fe.amount} />
          </Field>
          <Field label={income ? "Entra todo dia" : "Vence todo dia"} htmlFor="fx-day" error={fe.dueDay} className="col-span-2 sm:col-span-1">
            <Select id="fx-day" name="dueDay" value={dueDay} onChange={(e) => setDueDay(e.target.value)}>
              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Categoria" htmlFor="fx-category" error={fe.categoryId}>
          <Select id="fx-category" name="categoryId" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">Sem categoria</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={income ? "Recebido em" : financing ? "Pago com a conta" : "Pago com"} htmlFor="fx-source" error={fe.source}>
          <Select id="fx-source" name="source" value={source} onChange={(e) => setSource(e.target.value)}>
            {sourceAccounts.length ? (
              <optgroup label="Contas">
                {sourceAccounts.map((a) => (
                  <option key={a.id} value={`acc:${a.id}`}>
                    {a.name}
                  </option>
                ))}
              </optgroup>
            ) : null}
            {sourceCards.length ? (
              <optgroup label="Cartões de crédito">
                {sourceCards.map((c) => (
                  <option key={c.id} value={`card:${c.id}`}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            ) : null}
          </Select>
        </Field>
      </div>

      <div className={cn("grid gap-4", !financing && !editing && options.isFamily && "sm:grid-cols-2")}>
        {!financing && !editing ? (
          <Field label="Começa em" htmlFor="fx-start">
            <Select id="fx-start" name="startMonth" value={startMonth} onChange={(e) => setStartMonth(e.target.value)}>
              <option value={thisMonth}>{monthLabel(thisMonth)}</option>
              <option value={nextMonth}>{monthLabel(nextMonth)}</option>
            </Select>
          </Field>
        ) : null}
        {options.isFamily ? (
          <Field label="Responsável" htmlFor="fx-member">
            <Select id="fx-member" name="memberId" defaultValue={initial?.memberId ?? options.currentUserId}>
              {options.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
      </div>

      {initial?.notes ? (
        <Field label="Observações" htmlFor="fx-notes" error={fe.notes}>
          <Textarea id="fx-notes" name="notes" defaultValue={initial.notes} maxLength={500} rows={2} />
        </Field>
      ) : null}

      {financing && preview?.ready ? (
        <div className="rounded-xl bg-surface-2 px-3.5 py-2.5 text-[12px] text-muted">
          A parcela <strong className="text-fg">{preview.next}</strong> de {preview.total} vence em{" "}
          <strong className="text-fg">{formatDate(nextDueDate || today)}</strong>. Faltam {preview.remaining}{" "}
          {preview.remaining === 1 ? "parcela" : "parcelas"}, cerca de{" "}
          <strong className="text-fg">{formatBRL(preview.remainingCents)}</strong>
          {mode === "SAC" && preview.decrease ? <> (a última fica perto de {formatBRL(preview.last)})</> : null}. Todo mês a
          parcela aparece em Despesas como <strong className="text-fg">a pagar</strong> até você marcar como paga.
        </div>
      ) : !financing && !editing ? (
        <div className="rounded-xl bg-surface-2 px-3.5 py-2.5 text-[12px] text-muted">
          {isCard ? (
            <>
              Todo dia <strong className="text-fg">{dueDay}</strong> a cobrança entra na fatura do cartão, a partir de{" "}
              {monthLabel(startMonth)}.
            </>
          ) : income ? (
            <>
              Todo dia <strong className="text-fg">{dueDay}</strong> aparece em Receitas como{" "}
              <strong className="text-fg">a receber</strong>, a partir de {monthLabel(startMonth)}, até você marcar como recebida.
            </>
          ) : (
            <>
              Todo dia <strong className="text-fg">{dueDay}</strong> aparece em Despesas como{" "}
              <strong className="text-fg">a pagar</strong>, a partir de {monthLabel(startMonth)}, até você marcar como paga.
            </>
          )}
        </div>
      ) : null}

      {state && !state.ok && !Object.keys(fe).length ? <FormError>{state.error}</FormError> : null}

      <div className="flex items-center justify-between gap-2 pt-1">
        {onBack && !editing ? (
          <Button variant="ghost" onClick={onBack}>
            Voltar
          </Button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          {onDone ? (
            <Button variant="ghost" onClick={onDone}>
              Cancelar
            </Button>
          ) : null}
          <SubmitButton pending={pending} pendingText="Salvando...">
            {editing ? "Salvar alterações" : financing ? "Cadastrar financiamento" : income ? "Criar receita fixa" : "Criar gasto fixo"}
          </SubmitButton>
        </div>
      </div>
    </form>
  );
}
