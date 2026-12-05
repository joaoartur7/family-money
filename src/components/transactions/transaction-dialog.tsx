"use client";

import type { ReactNode } from "react";
import { DialogTrigger } from "@/components/ui/dialog-trigger";
import { TransactionForm, type TransactionInitial } from "@/components/transactions/transaction-form";
import type { FormOptions } from "@/lib/options";

export function TransactionDialog({
  type,
  options,
  trigger,
  initial,
  defaultSource,
}: {
  type: "INCOME" | "EXPENSE";
  options: FormOptions;
  trigger: ReactNode;
  initial?: TransactionInitial;
  defaultSource?: string;
}) {
  const title = initial
    ? type === "EXPENSE"
      ? "Editar despesa"
      : "Editar receita"
    : type === "EXPENSE"
      ? "Nova despesa"
      : "Nova receita";
  return (
    <DialogTrigger trigger={trigger} title={title}>
      {(close) => (
        <TransactionForm type={type} options={options} initial={initial} defaultSource={defaultSource} onDone={close} />
      )}
    </DialogTrigger>
  );
}
