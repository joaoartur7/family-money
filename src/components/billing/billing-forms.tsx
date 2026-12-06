"use client";

import Link from "next/link";
import { useState } from "react";
import { CreditCard, ExternalLink, Loader2, QrCode, Settings2 } from "lucide-react";
import { openBillingPortalAction, startCheckoutAction } from "@/actions/billing";
import { useActionForm } from "@/components/ui/use-action-form";
import { FormError } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { formatBRL } from "@/lib/money";
import { INTERVAL_LABEL, PREMIUM, yearlySavingsMonths, type BillingInterval } from "@/lib/billing/plans";
import { cn } from "@/lib/utils";

export function IntervalToggle({
  value,
  onChange,
}: {
  value: BillingInterval;
  onChange: (value: BillingInterval) => void;
}) {
  const savings = yearlySavingsMonths();
  return (
    <div role="radiogroup" aria-label="Período" className="inline-flex rounded-xl bg-surface-2 p-1">
      {(["month", "year"] as const).map((interval) => (
        <button
          key={interval}
          type="button"
          role="radio"
          aria-checked={value === interval}
          onClick={() => onChange(interval)}
          className={cn(
            "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[13px] font-medium transition-colors",
            value === interval ? "bg-surface text-fg shadow-sm" : "text-muted hover:text-fg",
          )}
        >
          {INTERVAL_LABEL[interval].adjective}
          {interval === "year" && savings > 0 ? (
            <span className="rounded-full bg-primary-soft px-1.5 py-px text-[10px] font-semibold text-primary">
              {savings} meses grátis
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

export function PriceTag({ interval, className }: { interval: BillingInterval; className?: string }) {
  const cents = PREMIUM.priceCents[interval];
  return (
    <div className={className}>
      <p className="tabular flex items-baseline gap-1">
        <span className="text-[34px] font-semibold tracking-tight text-fg">{formatBRL(cents)}</span>
        <span className="text-sm text-muted">{INTERVAL_LABEL[interval].period}</span>
      </p>
      <p className="text-[12px] text-muted">
        {interval === "year"
          ? `Equivale a ${formatBRL(Math.round(cents / 12))} por mês`
          : `Ou ${formatBRL(PREMIUM.priceCents.year)} por ano no plano anual`}
      </p>
    </div>
  );
}

/** Escolha de período + botões de pagamento (cartão/Apple Pay/Google Pay ou Pix). */
export function CheckoutOptions({ prepaidUntil }: { prepaidUntil?: string | null }) {
  const [interval, setPeriod] = useState<BillingInterval>("month");
  const [method, setMethod] = useState<"card" | "pix" | null>(null);
  const [state, onSubmit, pending] = useActionForm(startCheckoutAction);
  const label = INTERVAL_LABEL[interval];

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <input type="hidden" name="interval" value={interval} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PriceTag interval={interval} />
        <IntervalToggle value={interval} onChange={setPeriod} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="submit"
          name="method"
          value="card"
          disabled={pending}
          onClick={() => setMethod("card")}
          className="group flex cursor-pointer items-start gap-3 rounded-2xl bg-primary p-4 text-left text-primary-fg shadow-sm transition-colors hover:bg-primary-hover disabled:cursor-wait disabled:opacity-70"
        >
          <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
            {pending && method === "card" ? <Loader2 className="size-4 animate-spin" /> : <CreditCard className="size-4" />}
          </span>
          <span>
            <span className="block text-[15px] font-semibold">Assinar com cartão</span>
            <span className="mt-0.5 block text-[12px] opacity-85">
              Cartão de crédito, Apple Pay ou Google Pay. Renova sozinho {interval === "month" ? "todo mês" : "todo ano"}.
            </span>
          </span>
        </button>
        <button
          type="submit"
          name="method"
          value="pix"
          disabled={pending}
          onClick={() => setMethod("pix")}
          className="group flex cursor-pointer items-start gap-3 rounded-2xl border border-border bg-surface p-4 text-left transition-colors hover:bg-surface-2 disabled:cursor-wait disabled:opacity-70"
        >
          <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            {pending && method === "pix" ? <Loader2 className="size-4 animate-spin" /> : <QrCode className="size-4" />}
          </span>
          <span>
            <span className="block text-[15px] font-semibold text-fg">Pagar com Pix</span>
            <span className="mt-0.5 block text-[12px] text-muted">
              {label.noun} de acesso por {formatBRL(PREMIUM.priceCents[interval])}. Sem renovação automática.
            </span>
          </span>
        </button>
      </div>

      {prepaidUntil ? (
        <p className="text-[12px] text-muted">
          Você já tem acesso pago até {prepaidUntil}. Um novo Pix soma mais tempo; a assinatura com cartão só começa a
          cobrar quando esse período acabar.
        </p>
      ) : null}

      <FormError>{state?.error}</FormError>

      <p className="text-[12px] leading-relaxed text-subtle">
        Pagamento processado pela Stripe. Cancele quando quiser. Ao continuar, você concorda com os{" "}
        <Link href="/termos" className="underline underline-offset-2 hover:text-fg">
          Termos de Uso
        </Link>
        , incluindo o direito de arrependimento de 7 dias.
      </p>
    </form>
  );
}

/** Abre o portal da Stripe (trocar cartão, mudar plano, cancelar, faturas). */
export function ManageSubscriptionButton({ className, label = "Gerenciar assinatura" }: { className?: string; label?: string }) {
  const [state, onSubmit, pending] = useActionForm(openBillingPortalAction);
  return (
    <form onSubmit={onSubmit} className={cn("space-y-2", className)}>
      <Button type="submit" variant="outline" disabled={pending} className="w-full sm:w-auto">
        {pending ? <Loader2 className="animate-spin" /> : <Settings2 />}
        {label}
        <ExternalLink className="text-subtle" />
      </Button>
      <FormError>{state?.error}</FormError>
    </form>
  );
}
