import type { NextRequest } from "next/server";
import { getContext, getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { currentMonth, isValidMonth, monthRange, toISODate } from "@/lib/dates";
import { MEMBER_PARAM, resolveMemberView } from "@/lib/member-view";
import { fileSlug } from "@/lib/utils";

function csvCell(value: string | number | null | undefined) {
  const s = value == null ? "" : String(value);
  // Evita injeção de fórmulas ao abrir no Excel/Sheets.
  const safe = /^[=+\-@\t\r]/.test(s) && typeof value === "string" ? `'${s}` : s;
  return /[";\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

const TYPE_LABEL = { INCOME: "Receita", EXPENSE: "Despesa", TRANSFER: "Transferência" } as const;

/**
 * Exporta os lançamentos do período em CSV (separador ";", padrão brasileiro).
 * Na família, ?membro=<id> exporta só os lançamentos daquele responsável
 * (o anfitrião escolhe qualquer membro; os outros, só a si mesmos).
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
  const from = isValidMonth(sp.get("de")) ? sp.get("de")! : currentMonth();
  const to = isValidMonth(sp.get("ate")) ? sp.get("ate")! : from;
  const view = resolveMemberView(ctx, sp.get(MEMBER_PARAM));

  const rows = await db.transaction.findMany({
    where: {
      spaceId: ctx.spaceId,
      date: { gte: monthRange(from).start, lt: monthRange(to).end },
      ...(view.memberId ? { memberId: view.memberId } : {}),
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
      "Content-Disposition": `attachment; filename="prospera-system${view.member ? `_${fileSlug(view.member.name.split(" ")[0])}` : ""}_${from}_${to}.csv"`,
    },
  });
}
