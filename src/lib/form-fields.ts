import * as z from "zod";
import { MAX_CENTS, parseMoneyToCents } from "@/lib/money";
import { isValidISODate } from "@/lib/dates";

/** Valor em reais digitado ("1.234,56") convertido para centavos; precisa ser maior que zero. */
export const moneyField = z.string().transform((v, ctx) => {
  const cents = parseMoneyToCents(v);
  if (cents == null || cents <= 0) {
    ctx.addIssue({ code: "custom", message: "Informe um valor maior que zero." });
    return z.NEVER;
  }
  if (cents > MAX_CENTS) {
    ctx.addIssue({ code: "custom", message: "Valor muito alto." });
    return z.NEVER;
  }
  return cents;
});

/** Valor opcional (vazio vira null); zero é aceito. */
export const optionalMoneyField = z
  .string()
  .optional()
  .transform((v, ctx) => {
    if (!v || !v.trim()) return null;
    const cents = parseMoneyToCents(v);
    if (cents == null || cents < 0) {
      ctx.addIssue({ code: "custom", message: "Informe um valor válido." });
      return z.NEVER;
    }
    if (cents > MAX_CENTS) {
      ctx.addIssue({ code: "custom", message: "Valor muito alto." });
      return z.NEVER;
    }
    return cents;
  });

export const dateField = z.string().refine(isValidISODate, { message: "Informe uma data válida." });

