import { describe, expect, it } from "vitest";
import {
  addInterval,
  nextPrepaidPeriod,
  planFieldsFromSubscription,
  resolveAccess,
  type PlanFields,
} from "@/lib/billing/access";
import { checkoutSessionParams } from "@/lib/billing/checkout";
import { billingMode } from "@/lib/billing/config";
import { PREMIUM, yearlySavingsMonths } from "@/lib/billing/plans";

const NOW = new Date("2026-12-06T15:00:00Z");
const DAY = 86_400_000;

function plan(overrides: Partial<PlanFields> = {}): PlanFields {
  return {
    stripeCustomerId: null,
    stripeSubscriptionId: null,
    status: null,
    interval: null,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    prepaidUntil: null,
    mode: null,
    ...overrides,
  };
}

describe("planos", () => {
  it("anual sai com 2 meses de desconto", () => {
    expect(PREMIUM.priceCents).toEqual({ month: 1490, year: 14900 });
    expect(yearlySavingsMonths()).toBe(2);
  });
});

describe("resolveAccess", () => {
  it("cobrança desligada libera tudo", () => {
    const a = resolveAccess(null, null, NOW);
    expect(a.premium).toBe(true);
    expect(a.source).toBe("unbilled");
  });

  it("sem plano = grátis", () => {
    const a = resolveAccess(null, "test", NOW);
    expect(a).toMatchObject({ premium: false, source: "free", hasSubscription: false, hasCustomer: false });
  });

  it("assinatura ativa, em teste ou com pagamento pendente mantém o Premium", () => {
    for (const status of ["active", "trialing", "past_due"]) {
      const a = resolveAccess(plan({ stripeSubscriptionId: "sub_1", status, interval: "month" }), "test", NOW);
      expect(a.premium, status).toBe(true);
      expect(a.source).toBe("subscription");
      expect(a.interval).toBe("month");
      expect(a.pastDue).toBe(status === "past_due");
    }
  });

  it("assinatura cancelada, não paga ou incompleta não dá Premium", () => {
    for (const status of ["canceled", "unpaid", "incomplete", "incomplete_expired", "paused"]) {
      const a = resolveAccess(plan({ stripeCustomerId: "cus_1", stripeSubscriptionId: "sub_1", status }), "test", NOW);
      expect(a.premium, status).toBe(false);
      expect(a.source).toBe("free");
      expect(a.hasCustomer).toBe(true);
    }
  });

  it("Pix vale até a data paga", () => {
    const until = new Date(NOW.getTime() + 3 * DAY);
    const a = resolveAccess(plan({ prepaidUntil: until }), "test", NOW);
    expect(a).toMatchObject({ premium: true, source: "prepaid", periodEnd: until, prepaidUntil: until });
    expect(resolveAccess(plan({ prepaidUntil: new Date(NOW.getTime() - 1) }), "test", NOW).premium).toBe(false);
  });

  it("assinatura tem prioridade sobre o Pix", () => {
    const a = resolveAccess(
      plan({
        stripeSubscriptionId: "sub_1",
        status: "trialing",
        currentPeriodEnd: new Date(NOW.getTime() + 10 * DAY),
        prepaidUntil: new Date(NOW.getTime() + 10 * DAY),
      }),
      "test",
      NOW,
    );
    expect(a.source).toBe("subscription");
  });

  it("o que foi pago em teste não vale em produção (e vice-versa)", () => {
    const testPlan = plan({
      mode: "test",
      stripeCustomerId: "cus_t",
      stripeSubscriptionId: "sub_t",
      status: "active",
      prepaidUntil: new Date(NOW.getTime() + 10 * DAY),
    });
    expect(resolveAccess(testPlan, "test", NOW).premium).toBe(true);
    const live = resolveAccess(testPlan, "live", NOW);
    expect(live).toMatchObject({ premium: false, source: "free", hasCustomer: false, hasSubscription: false });
    expect(resolveAccess({ ...testPlan, mode: "live" }, "test", NOW).premium).toBe(false);
    // Registros sem modo (antigos) continuam valendo.
    expect(resolveAccess({ ...testPlan, mode: null }, "live", NOW).premium).toBe(true);
  });
});

describe("billingMode", () => {
  it("detecta o modo pela chave", () => {
    const original = process.env.STRIPE_SECRET_KEY;
    try {
      delete process.env.STRIPE_SECRET_KEY;
      expect(billingMode()).toBeNull();
      process.env.STRIPE_SECRET_KEY = "sk_test_abc";
      expect(billingMode()).toBe("test");
      process.env.STRIPE_SECRET_KEY = "rk_live_abc";
      expect(billingMode()).toBe("live");
      process.env.STRIPE_SECRET_KEY = " sk_live_abc ";
      expect(billingMode()).toBe("live");
    } finally {
      if (original === undefined) delete process.env.STRIPE_SECRET_KEY;
      else process.env.STRIPE_SECRET_KEY = original;
    }
  });
});

describe("períodos do Pix", () => {
  it("soma meses sem pular para o mês seguinte", () => {
    expect(addInterval(new Date("2027-01-31T12:00:00Z"), "month").toISOString()).toBe("2027-02-28T12:00:00.000Z");
    expect(addInterval(new Date("2028-01-31T12:00:00Z"), "month").toISOString()).toBe("2028-02-29T12:00:00.000Z");
    expect(addInterval(new Date("2026-12-06T15:00:00Z"), "month").toISOString()).toBe("2027-01-06T15:00:00.000Z");
    expect(addInterval(new Date("2028-02-29T10:00:00Z"), "year").toISOString()).toBe("2029-02-28T10:00:00.000Z");
  });

  it("começa agora ou no fim do acesso que ainda vale", () => {
    expect(nextPrepaidPeriod(null, "month", NOW)).toEqual({ start: NOW, end: new Date("2027-01-06T15:00:00Z") });
    const until = new Date("2027-01-06T15:00:00Z");
    expect(nextPrepaidPeriod(until, "year", NOW)).toEqual({ start: until, end: new Date("2028-01-06T15:00:00Z") });
    const expired = new Date("2026-11-01T00:00:00Z");
    expect(nextPrepaidPeriod(expired, "month", NOW).start).toEqual(NOW);
  });
});

describe("planFieldsFromSubscription", () => {
  const base = {
    id: "sub_123",
    status: "active",
    customer: "cus_9",
    cancel_at_period_end: false,
    cancel_at: null,
    items: { data: [{ current_period_end: 1799236800, price: { recurring: { interval: "year" } } }] },
  };

  it("converte a assinatura da Stripe", () => {
    expect(planFieldsFromSubscription(base)).toEqual({
      stripeSubscriptionId: "sub_123",
      stripeCustomerId: "cus_9",
      status: "active",
      interval: "year",
      currentPeriodEnd: new Date(1799236800 * 1000),
      cancelAtPeriodEnd: false,
    });
  });

  it("cancelamento agendado usa a data em que o acesso termina", () => {
    const fields = planFieldsFromSubscription({ ...base, customer: { id: "cus_9" }, cancel_at: 1790000000 });
    expect(fields.cancelAtPeriodEnd).toBe(true);
    expect(fields.currentPeriodEnd).toEqual(new Date(1790000000 * 1000));
    expect(fields.stripeCustomerId).toBe("cus_9");
  });
});

describe("checkoutSessionParams", () => {
  const input = {
    interval: "month" as const,
    priceId: "price_1",
    customerId: "cus_1",
    spaceId: "space_1",
    spaceName: "Família Souza",
    baseUrl: "https://fm.example",
    now: NOW,
  };

  it("cartão: assinatura com Apple Pay/Google Pay e cupons", () => {
    const p = checkoutSessionParams({ ...input, method: "card" });
    expect(p).toMatchObject({
      mode: "subscription",
      customer: "cus_1",
      client_reference_id: "space_1",
      allowed_payment_method_types: ["card"],
      allow_promotion_codes: true,
      payment_method_collection: "if_required",
      subscription_data: { metadata: { spaceId: "space_1" } },
      metadata: { spaceId: "space_1", kind: "subscription", interval: "month" },
      line_items: [{ price: "price_1", quantity: 1 }],
    });
    expect(p.success_url).toBe("https://fm.example/plano?checkout=sucesso&session_id={CHECKOUT_SESSION_ID}");
    expect(p.subscription_data?.trial_end).toBeUndefined();
    expect(p).not.toHaveProperty("payment_intent_data");
  });

  it("cartão com Pix ainda válido: só cobra quando o período pago acabar", () => {
    const prepaidUntil = new Date(NOW.getTime() + 20 * DAY);
    const p = checkoutSessionParams({ ...input, method: "card", prepaidUntil });
    expect(p.subscription_data?.trial_end).toBe(Math.floor(prepaidUntil.getTime() / 1000));
    expect(p.payment_method_collection).toBe("always");
    // Menos de 48 horas restantes: começa a cobrar já.
    const soon = checkoutSessionParams({ ...input, method: "card", prepaidUntil: new Date(NOW.getTime() + DAY) });
    expect(soon.subscription_data?.trial_end).toBeUndefined();
  });

  it("Pix: pagamento avulso sem renovação", () => {
    const p = checkoutSessionParams({ ...input, method: "pix", interval: "year" });
    expect(p).toMatchObject({
      mode: "payment",
      allowed_payment_method_types: ["pix"],
      metadata: { spaceId: "space_1", kind: "pix", interval: "year" },
      payment_intent_data: { metadata: { spaceId: "space_1", kind: "pix", interval: "year" } },
    });
    expect(p).not.toHaveProperty("subscription_data");
    expect(p).not.toHaveProperty("payment_method_collection");
    expect(p).not.toHaveProperty("allow_promotion_codes");
  });
});
