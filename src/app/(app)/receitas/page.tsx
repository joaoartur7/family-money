import type { Metadata } from "next";
import { TransactionsPage } from "@/components/transactions/transactions-page";

export const metadata: Metadata = { title: "Receitas" };

export default function IncomePage({ searchParams }: PageProps<"/receitas">) {
  return <TransactionsPage type="INCOME" searchParams={searchParams} />;
}
