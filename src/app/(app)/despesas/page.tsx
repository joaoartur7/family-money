import type { Metadata } from "next";
import { TransactionsPage } from "@/components/transactions/transactions-page";

export const metadata: Metadata = { title: "Despesas" };

export default function ExpensesPage({ searchParams }: PageProps<"/despesas">) {
  return <TransactionsPage type="EXPENSE" searchParams={searchParams} />;
}
