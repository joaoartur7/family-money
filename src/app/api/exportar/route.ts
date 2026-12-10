import type { NextRequest } from "next/server";
import { getContext, getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { currentMonth, dayRange, isValidMonth, lastDayOfMonth, toISODate } from "@/lib/dates";
import { ACCOUNT_PARAM, isReportDate, periodFileName, resolveAccountFilter } from "@/lib/report/data";
import { MEMBER_PARAM, resolveMemberView } from "@/lib/member-view";
import { fileSlug } from "@/lib/utils";

function csvCell(value: string | number | null | undefined) {
  const s = value == null ? "" : String(value);
  // Evita injeção de fórmulas ao abrir no Excel/Sheets. Números (ex.: "-123,45")
  // passam como estão, para continuarem somáveis na planilha.
  const isNumber = /^-?\d+(?:,\d+)?$/.test(s);
  const safe = /^[=+\-@\t\r]/.test(s) && typeof value === "string" && !isNumber ? `'${s}` : s;
  return /[";\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

const TYPE_LABEL = { INCOME: "Receita", EXPENSE: "Despesa", TRANSFER: "Transferência" } as const;

/**
 * Exporta os lançamentos do período em CSV (separador ";", padrão brasileiro).
 * ?de= e ?ate= aceitam meses (YYYY-MM) ou datas (YYYY-MM-DD), inclusive.
 * Na família, ?membro=<id> exporta só os lançamentos daquele responsável
 * (o anfitrião escolhe qualquer membro; os outros, só a si mesmos).
 * ?conta=<id> exporta só o que sai ou entra naquela conta.
 */
export async function GET(request: NextRequest) {
  if (!(await getCurrentUser())) return new Response("Não autorizado", { status: 401 });
  const ctx = await getContext();
  if (!ctx.premium) {
    return new Response("A exportação em CSV faz parte do Premium. Assine em /plano.", {
      status: 403,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const sp = request.nextUrl.searchParams;
  // Mês vira do dia 1 ao último dia; sem "ate", vai até o fim do mês de "de".
  const asDay = (v: string | null, end: boolean) =>
    isReportDate(v) ? v : isValidMonth(v) && isReportDate(`${v}-01`) ? (end ? lastDayOfMonth(v) : `${v}-01`) : null;
  let from = asDay(sp.get("de"), false) ?? `${currentMonth()}-01`;
  let to = asDay(sp.get("ate"), true) ?? lastDayOfMonth(from.slice(0, 7));
  if (from > to) [from, to] = [to, from];
  const range = dayRange(from, to);
  const view = resolveMemberView(ctx, sp.get(MEMBER_PARAM));
  const { account } = await resolveAccountFilter(ctx.spaceId, sp.get(ACCOUNT_PARAM));

  const rows = await db.transaction.findMany({
    where: {
      spaceId: ctx.spaceId,
      date: { gte: range.start, lt: range.end },
      ...(view.memberId ? { memberId: view.memberId } : {}),
      ...(account ? { OR: [{ accountId: account.id }, { toAccountId: account.id }] } : {}),
    },
    include: { category: true, account: true, toAccount: true, card: true, member: { select: { name: true } } },
    orderBy: { date: "asc" },
  });

  const header = ["Data", "Tipo", "Descrição", "Categoria", "Conta/Cartão", "Destino", "Responsável", "Parcela", "Situação", "Valor"];
  const lines = rows.map((t) =>
    [
      toISODate(t.date).split("-").reverse().join("/"),
      TYPE_LABEL[t.type],
      t.description,
      t.category?.name ?? "",
      t.card ? `Cartão ${t.card.name}` : (t.account?.name ?? ""),
      t.toAccount?.name ?? "",
      t.member?.name ?? "",
      t.installmentTotal ? `${t.installmentNumber}/${t.installmentTotal}` : "",
      t.paid ? "Pago" : "Pendente",
      ((t.type === "EXPENSE" ? -t.amountCents : t.amountCents) / 100).toFixed(2).replace(".", ","),
    ]
      .map(csvCell)
      .join(";"),
  );

  const body = "﻿" + [header.join(";"), ...lines].join("\r\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="prospera-system${view.member ? `_${fileSlug(view.member.name.split(" ")[0])}` : ""}${account ? `_${fileSlug(account.name)}` : ""}_${periodFileName({ key: "", from, to })}.csv"`,
    },
  });
}
