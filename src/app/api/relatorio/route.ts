import type { NextRequest } from "next/server";
import { getContext, getCurrentUser } from "@/lib/auth";
import { getReportData, resolveReportPeriod } from "@/lib/report/data";
import { renderReportPdf } from "@/lib/report/pdf";

/**
 * Baixa o relatório do período em PDF (?periodo=3|6|12|ano), o mesmo da
 * página Relatórios. Exportar (PDF ou CSV) é do Premium.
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
  const period = resolveReportPeriod(request.nextUrl.searchParams.get("periodo"), false);

  const report = await getReportData(ctx, period);
  const spaceName = ctx.isFamily ? ctx.space.name : "Pessoal";
  const pdf = await renderReportPdf(report, { spaceName, period });

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="prospera-system_relatorio_${period.from}_${period.to}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
