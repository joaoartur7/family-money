import type { NextRequest } from "next/server";
import { getContext, getCurrentUser } from "@/lib/auth";
import { ACCOUNT_PARAM, accountLabel, getReportData, loadReportPeriod, periodFileName, resolveAccountFilter } from "@/lib/report/data";
import { renderReportPdf } from "@/lib/report/pdf";
import { MEMBER_PARAM, resolveMemberView } from "@/lib/member-view";
import { fileSlug } from "@/lib/utils";

/**
 * Baixa o relatório do período em PDF, o mesmo da página Relatórios:
 * ?periodo=3|6|12|ano|total, ?periodo=mes&mes=YYYY-MM ou
 * ?periodo=personalizado&de=YYYY-MM-DD&ate=YYYY-MM-DD. Na família, ?membro=<id> faz o relatório de um membro
 * (o anfitrião vê qualquer um; os outros, só o próprio). ?conta=<id> faz o
 * relatório de uma conta. Exportar (PDF ou
 * CSV) é do Premium.
 */
export async function GET(request: NextRequest) {
  if (!(await getCurrentUser())) return new Response("Não autorizado", { status: 401 });
  const ctx = await getContext();
  if (!ctx.premium) {
    return new Response("O relatório em PDF faz parte do Premium. Assine em /plano.", {
      status: 403,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  const sp = request.nextUrl.searchParams;
  const period = await loadReportPeriod(
    ctx.spaceId,
    { periodo: sp.get("periodo"), mes: sp.get("mes"), de: sp.get("de"), ate: sp.get("ate") },
    false,
  );
  const view = resolveMemberView(ctx, sp.get(MEMBER_PARAM));
  const { account } = await resolveAccountFilter(ctx.spaceId, sp.get(ACCOUNT_PARAM));

  const report = await getReportData(ctx, period, view, account);
  const spaceName = [
    !ctx.isFamily ? "Pessoal" : ctx.space.name,
    view.member?.name,
    account ? accountLabel(account.name) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const pdf = await renderReportPdf(report, { spaceName, period });
  const who = (view.member ? `_${fileSlug(view.member.name.split(" ")[0])}` : "") + (account ? `_${fileSlug(account.name)}` : "");

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="prospera-system_relatorio${who}_${periodFileName(period)}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
