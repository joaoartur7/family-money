/** Resultado padrão das Server Actions usadas em formulários. */
export type ActionResult = {
  ok: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  /** Mensagem opcional de sucesso. */
  message?: string;
} | null;

export const ok = (message?: string): ActionResult => ({ ok: true, message });
export const fail = (error: string, fieldErrors?: Record<string, string>): ActionResult => ({
  ok: false,
  error,
  fieldErrors,
});

/** Converte erros do Zod em { campo: mensagem }. */
export function zodFieldErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
