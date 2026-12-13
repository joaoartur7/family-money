import type { NextRequest } from "next/server";
import { getContext, getCurrentUser } from "@/lib/auth";
import { ACCOUNT_PARAM, getCategoryTransactions, loadReportPeriod, resolveAccountFilter } from "@/lib/report/data";
import { NO_CATEGORY } from "@/lib/report/category-groups";
import { MEMBER_PARAM, resolveMemberView } from "@/lib/member-view";

/**
 * Lançamentos de uma linha de "Despesas por categoria" ou "Receitas por origem"
 * nos Relatórios, em JSON. Mesmos parâmetros da página (período, ?membro=,
 * ?conta=), mais ?tipo=despesa|receita e um ou mais ?categoria=<id> ("none" =
 * sem categoria). No plano Grátis, o período fica nos últimos meses, como na página.
 */
export async function GET(request: NextRequest) {
  if (!(await getCurrentUser())) return Response.json({ error: "Não autorizado" }, { status: 401 });
  const ctx = await getContext();
  const sp = request.nextUrl.searchParams;
  const ids = [...new Set(sp.getAll("categoria"))].slice(0, 100).map((v) => (v === NO_CATEGORY ? null : v));
  if (!ids.length) return Response.json({ error: "Escolha uma categoria." }, { status: 400 });

  const period = await loadReportPeriod(
    ctx.spaceId,
    { periodo: sp.get("periodo"), mes: sp.get("mes"), de: sp.get("de"), ate: sp.get("ate") },
    !ctx.premium,
  );
  const view = resolveMemberView(ctx, sp.get(MEMBER_PARAM));
  const { account } = await resolveAccountFilter(ctx.spaceId, sp.get(ACCOUNT_PARAM));
  const type = sp.get("tipo") === "receita" ? "INCOME" : "EXPENSE";

  const data = await getCategoryTransactions(ctx, period, type, ids, view, account);
  return Response.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
