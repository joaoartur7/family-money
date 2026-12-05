/**
 * Utilitários de dinheiro. Todos os valores trafegam em centavos (inteiros).
 */

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const brlCompact = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

const plain = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 123456 -> "R$ 1.234,56" */
export function formatBRL(cents: number) {
  // Intl usa espaço não separável; normalizamos para espaço comum.
  return brl.format(cents / 100).replace(/ /g, " ");
}

/** 123456789 -> "R$ 1,2 mi" (para eixos e espaços curtos) */
export function formatBRLCompact(cents: number) {
  const value = cents / 100;
  if (Math.abs(value) < 10_000) return formatBRL(Math.round(value) * 100).replace(",00", "");
  return brlCompact.format(value).replace(/ /g, " ");
}

/** 123456 -> "1.234,56" (para preencher campos de formulário) */
export function centsToInput(cents: number) {
  return plain.format(cents / 100);
}

/**
 * Converte texto digitado pelo usuário em centavos.
 * Aceita "1.234,56", "1234,56", "1234.56", "R$ 1.234,56", "1234".
 * Retorna null quando não é um número válido.
 */
export function parseMoneyToCents(input: string | null | undefined): number | null {
  if (input == null) return null;
  let s = String(input).trim().replace(/R\$\s?/i, "").replace(/\s/g, "");
  if (!s) return null;

  const negative = s.startsWith("-");
  s = s.replace(/^-/, "");

  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");

  if (lastComma > -1 && lastDot > -1) {
    // O último separador é o decimal.
    if (lastComma > lastDot) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (lastComma > -1) {
    s = s.replace(/\./g, "").replace(",", ".");
  } else if (lastDot > -1) {
    // Apenas pontos: "1.234" (milhar) ou "12.5" (decimal)
    const decimals = s.length - lastDot - 1;
    const dotCount = (s.match(/\./g) ?? []).length;
    if (dotCount > 1 || decimals === 3) s = s.replace(/\./g, "");
  }

  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const cents = Math.round(parseFloat(s) * 100);
  if (!Number.isFinite(cents)) return null;
  return negative ? -cents : cents;
}

/** Divide um total em N parcelas inteiras; o resto vai para a primeira. */
export function splitInstallments(totalCents: number, count: number): number[] {
  const n = Math.max(1, Math.floor(count));
  const base = Math.floor(totalCents / n);
  const remainder = totalCents - base * n;
  return Array.from({ length: n }, (_, i) => (i === 0 ? base + remainder : base));
}

/** Maior valor aceito por lançamento (R$ 20 milhões). */
export const MAX_CENTS = 2_000_000_000;
