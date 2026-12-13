/**
 * Dados de demonstração do Prospéra System.
 *
 * Cria a "Família Souza" com 3 membros e ~6 meses de histórico realista
 * (contas, cartões com parcelas, orçamento e metas), sempre relativo à data atual.
 *
 *   npm run db:seed
 *
 * Logins (senha: demo1234):
 *   ana@prosperasystem.app    → host da família
 *   carlos@prosperasystem.app → membro
 *   julia@prosperasystem.app  → membro
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { defaultCategoriesFor } from "../src/lib/defaults";
import {
  addMonths,
  addMonthsToISODate,
  currentMonth,
  daysInMonth,
  dateFromISO,
  invoiceDates,
  invoiceMonthFor,
  monthsBetween,
  splitMonth,
  todayISO,
} from "../src/lib/dates";
import { splitInstallments } from "../src/lib/money";
import { directDatabaseUrl } from "../src/lib/database-url";

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: directDatabaseUrl() }),
});

const DEMO_EMAILS = ["ana@prosperasystem.app", "carlos@prosperasystem.app", "julia@prosperasystem.app"];

// PRNG determinístico (mulberry32) para dados reproduzíveis.
let seed = 20261205;
function rand() {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (min: number, max: number) => Math.round((min + rand() * (max - min)) * 100); // reais -> centavos
const pick = <T,>(items: T[]) => items[Math.floor(rand() * items.length)];
const pad = (n: number) => String(n).padStart(2, "0");
const dayOf = (month: string, day: number) => {
  const { year, month: m } = splitMonth(month);
  return `${month}-${pad(Math.min(day, daysInMonth(year, m)))}`;
};

async function reset() {
  const users = await db.user.findMany({ where: { email: { in: DEMO_EMAILS } }, include: { memberships: true } });
  const spaceIds = [...new Set(users.flatMap((u) => u.memberships.map((m) => m.spaceId)))];
  if (spaceIds.length) await db.space.deleteMany({ where: { id: { in: spaceIds } } });
  if (users.length) await db.user.deleteMany({ where: { id: { in: users.map((u) => u.id) } } });
}

async function main() {
  await reset();
  const today = todayISO();
  const month = currentMonth();
  const months = monthsBetween(addMonths(month, -5), month);
  const passwordHash = await bcrypt.hash("demo1234", 10);

  /* ---------------- Usuários e espaços ---------------- */
  const [ana, carlos, julia] = await Promise.all([
    db.user.create({ data: { name: "Ana Souza", email: DEMO_EMAILS[0], passwordHash, color: "#0d9488" } }),
    db.user.create({ data: { name: "Carlos Souza", email: DEMO_EMAILS[1], passwordHash, color: "#257de0" } }),
    db.user.create({ data: { name: "Júlia Souza", email: DEMO_EMAILS[2], passwordHash, color: "#6a4ce2" } }),
  ]);

  for (const u of [ana, carlos, julia]) {
    const personal = await db.space.create({
      data: { name: "Pessoal", type: "PERSONAL", memberships: { create: { userId: u.id, role: "HOST" } } },
    });
    await db.category.createMany({ data: defaultCategoriesFor(personal.id) });
  }

  const family = await db.space.create({
    data: {
      name: "Família Souza",
      type: "FAMILY",
      inviteCode: "SOUZ-AFAM",
      createdAt: dateFromISO(`${months[0]}-01`),
      memberships: {
        create: [
          { userId: ana.id, role: "HOST", joinedAt: dateFromISO(`${months[0]}-01`) },
          { userId: carlos.id, role: "MEMBER", joinedAt: dateFromISO(`${months[0]}-02`) },
          { userId: julia.id, role: "MEMBER", joinedAt: dateFromISO(`${months[0]}-03`) },
        ],
      },
    },
  });
  const spaceId = family.id;
  await db.category.createMany({ data: defaultCategoriesFor(spaceId) });
  const cats = await db.category.findMany({ where: { spaceId } });
  const cat = (name: string) => cats.find((c) => c.name === name)!.id;

  /* ---------------- Contas ---------------- */
  // ownerId: titular da conta (sem titular = da família toda).
  const acc = async (name: string, type: "CHECKING" | "SAVINGS" | "INVESTMENT" | "WALLET" | "CASH" | "PIGGY_BANK", institution: string | null, initial: number, color: string, ownerId: string | null = null) =>
    db.account.create({
      data: { spaceId, name, type, institution, initialBalanceCents: initial * 100, color, ownerId, createdById: ana.id, createdAt: dateFromISO(`${months[0]}-01`) },
    });
  const conjunta = await acc("Conta conjunta", "CHECKING", "Itaú", 4200, "#f47230");
  const nubankConta = await acc("Conta Ana", "CHECKING", "Nubank", 1500, "#6a4ce2", ana.id);
  const poupanca = await acc("Poupança", "SAVINGS", "Caixa", 12000, "#257de0");
  const invest = await acc("Investimentos", "INVESTMENT", "XP", 45000, "#0d9488");
  await acc("Carteira", "WALLET", null, 300, "#008a17", carlos.id);
  await acc("Dinheiro em casa", "CASH", "Cofre do quarto", 800, "#d97706");
  await acc("Cofrinho da Júlia", "PIGGY_BANK", null, 150, "#db2777", julia.id);

  /* ---------------- Cartões ---------------- */
  const roxinho = await db.creditCard.create({
    data: { spaceId, name: "Nubank", brand: "MASTERCARD", limitCents: 900000, closingDay: 3, dueDay: 10, color: "#4c1d95", paymentAccountId: conjunta.id, holderId: ana.id, createdById: ana.id },
  });
  const itauCard = await db.creditCard.create({
    data: { spaceId, name: "Itaú Click", brand: "VISA", limitCents: 1200000, closingDay: 25, dueDay: 5, color: "#c2410c", paymentAccountId: conjunta.id, holderId: carlos.id, createdById: carlos.id },
  });

  /* ---------------- Lançamentos ---------------- */
  type Tx = {
    type: "INCOME" | "EXPENSE" | "TRANSFER";
    description: string;
    amountCents: number;
    date: string;
    categoryId?: string;
    accountId?: string;
    toAccountId?: string;
    cardId?: string;
    memberId: string;
    invoiceMonth?: string;
    installmentGroupId?: string;
    installmentNumber?: number;
    installmentTotal?: number;
  };
  const txs: Tx[] = [];
  const cards = { [roxinho.id]: roxinho, [itauCard.id]: itauCard };

  const income = (description: string, amountCents: number, date: string, category: string, accountId: string, memberId: string) =>
    txs.push({ type: "INCOME", description, amountCents, date, categoryId: cat(category), accountId, memberId });
  const expense = (description: string, amountCents: number, date: string, category: string, source: { accountId?: string; cardId?: string }, memberId: string) => {
    const t: Tx = { type: "EXPENSE", description, amountCents, date, categoryId: cat(category), memberId, ...source };
    if (source.cardId) {
      const c = cards[source.cardId];
      t.invoiceMonth = invoiceMonthFor(date, c.closingDay, c.dueDay);
    }
    txs.push(t);
  };
  const transfer = (description: string, amountCents: number, date: string, from: string, to: string, memberId: string) =>
    txs.push({ type: "TRANSFER", description, amountCents, date, accountId: from, toAccountId: to, memberId });

  for (const m of months) {
    const isCurrent = m === month;
    // Receitas
    income("Salário Ana", 850000, dayOf(m, 5), "Salário", conjunta.id, ana.id);
    income("Salário Carlos", 620000, dayOf(m, 5), "Salário", conjunta.id, carlos.id);
    income("Rendimento CDB", between(360, 440), dayOf(m, 28), "Rendimentos", invest.id, ana.id);
    if (rand() > 0.45) income("Freela de design", between(500, 950), dayOf(m, 12 + Math.floor(rand() * 10)), "Freelance", nubankConta.id, julia.id);
    if (m.endsWith("-12")) income("13º salário Ana", 425000, dayOf(m, 18), "Salário", conjunta.id, ana.id);

    // Moradia e contas fixas
    expense("Aluguel", 280000, dayOf(m, 10), "Moradia", { accountId: conjunta.id }, ana.id);
    expense("Condomínio", 65000, dayOf(m, 10), "Moradia", { accountId: conjunta.id }, ana.id);
    expense("Energia elétrica", between(170, 265), dayOf(m, 15), "Contas da casa", { accountId: conjunta.id }, carlos.id);
    expense("Água", between(85, 120), dayOf(m, 17), "Contas da casa", { accountId: conjunta.id }, carlos.id);
    expense("Internet fibra", 11990, dayOf(m, 20), "Contas da casa", { accountId: conjunta.id }, carlos.id);
    expense("Escola da Júlia", 110000, dayOf(m, 8), "Educação", { accountId: conjunta.id }, ana.id);
    expense("Academia", 12990, dayOf(m, 6), "Saúde", { cardId: itauCard.id }, carlos.id);
    expense("Netflix", 5590, dayOf(m, 14), "Assinaturas", { cardId: roxinho.id }, ana.id);
    expense("Spotify Família", 3490, dayOf(m, 16), "Assinaturas", { cardId: roxinho.id }, julia.id);

    // Variáveis
    for (const d of [3, 10, 17, 24]) {
      expense(pick(["Supermercado Pão de Açúcar", "Supermercado Carrefour", "Atacadão"]), between(240, 520), dayOf(m, d + Math.floor(rand() * 2)), "Alimentação", pick([{ cardId: roxinho.id }, { accountId: conjunta.id }]), pick([ana.id, carlos.id]));
    }
    for (let i = 0; i < 4; i++) {
      expense(pick(["Restaurante japonês", "Padaria", "iFood", "Pizzaria", "Almoço fora", "Cafeteria"]), between(35, 230), dayOf(m, 1 + Math.floor(rand() * 27)), "Alimentação", pick([{ cardId: roxinho.id }, { cardId: itauCard.id }]), pick([ana.id, carlos.id, julia.id]));
    }
    expense("Combustível", between(210, 290), dayOf(m, 7), "Transporte", { cardId: itauCard.id }, carlos.id);
    expense("Combustível", between(190, 280), dayOf(m, 21), "Transporte", { cardId: itauCard.id }, carlos.id);
    if (rand() > 0.4) expense("Uber", between(25, 70), dayOf(m, 1 + Math.floor(rand() * 27)), "Transporte", { cardId: roxinho.id }, julia.id);
    expense("Farmácia", between(45, 160), dayOf(m, 1 + Math.floor(rand() * 27)), "Saúde", { cardId: roxinho.id }, ana.id);
    expense("Ração e petshop", between(150, 210), dayOf(m, 12), "Pets", { cardId: roxinho.id }, julia.id);
    expense(pick(["Cinema", "Parque", "Show", "Passeio de fim de semana"]), between(90, 280), dayOf(m, 1 + Math.floor(rand() * 27)), "Lazer", { cardId: itauCard.id }, pick([ana.id, carlos.id, julia.id]));
    if (rand() > 0.3) expense(pick(["Roupas", "Tênis", "Presente de aniversário", "Utilidades para casa"]), between(120, 420), dayOf(m, 1 + Math.floor(rand() * 27)), "Compras", { cardId: roxinho.id }, pick([ana.id, julia.id]));
    if (isCurrent) expense("Presentes de Natal", 68000, dayOf(m, 3), "Compras", { cardId: roxinho.id }, ana.id);

    // Transferências mensais
    transfer("Reserva do mês", 100000, dayOf(m, 6), conjunta.id, poupanca.id, ana.id);
    transfer("Aporte em investimentos", 200000, dayOf(m, 6), conjunta.id, invest.id, carlos.id);
    transfer("Mesada da Júlia", 30000, dayOf(m, 5), conjunta.id, nubankConta.id, ana.id);
  }

  // Compras parceladas
  const parcel = (description: string, total: number, date: string, category: string, cardId: string, memberId: string, n: number) => {
    const c = cards[cardId];
    const first = invoiceMonthFor(date, c.closingDay, c.dueDay);
    const groupId = `seed-${description}-${date}`;
    splitInstallments(total, n).forEach((amountCents, i) =>
      txs.push({
        type: "EXPENSE",
        description,
        amountCents,
        date: addMonthsToISODate(date, i),
        categoryId: cat(category),
        cardId,
        memberId,
        invoiceMonth: addMonths(first, i),
        installmentGroupId: groupId,
        installmentNumber: i + 1,
        installmentTotal: n,
      }),
    );
  };
  parcel("Geladeira Brastemp", 360000, dayOf(months[0], 14), "Moradia", roxinho.id, ana.id, 12);
  parcel("Notebook da Júlia", 480000, dayOf(months[2], 9), "Educação", itauCard.id, carlos.id, 10);
  parcel("Passagens para Gramado", 186000, dayOf(month, 2), "Lazer", roxinho.id, ana.id, 6);

  // Só lançamentos até hoje são "pagos"; o restante do mês fica pendente.
  // Parcelas futuras do cartão aparecem nos meses seguintes.
  await db.transaction.createMany({
    data: txs
      .filter((t) => t.date <= today || t.installmentGroupId || (t.date.slice(0, 7) === month && !t.cardId))
      .filter((t) => !(t.cardId && !t.installmentGroupId && t.date > today))
      .map((t) => ({
        ...t,
        spaceId,
        date: dateFromISO(t.date),
        paid: t.cardId ? true : t.date <= today,
        createdById: t.memberId,
      })),
  });

  /* ---------------- Pagamentos de fatura ---------------- */
  for (const c of [roxinho, itauCard]) {
    const groups = await db.transaction.groupBy({
      by: ["invoiceMonth"],
      where: { cardId: c.id },
      _sum: { amountCents: true },
    });
    for (const g of groups) {
      if (!g.invoiceMonth) continue;
      const { dueISO } = invoiceDates(g.invoiceMonth, c.closingDay, c.dueDay);
      if (dueISO >= today) continue; // faturas futuras ou ainda não vencidas ficam em aberto
      await db.invoicePayment.create({
        data: { spaceId, cardId: c.id, month: g.invoiceMonth, amountCents: g._sum.amountCents ?? 0, accountId: conjunta.id, date: dateFromISO(dueISO), createdById: ana.id },
      });
    }
  }

  /* ---------------- Orçamento ---------------- */
  const limits: [string, number][] = [
    ["Alimentação", 2400],
    ["Moradia", 3800],
    ["Transporte", 800],
    ["Lazer", 700],
    ["Compras", 600],
    ["Contas da casa", 500],
    ["Educação", 1700],
    ["Saúde", 350],
    ["Assinaturas", 120],
    ["Pets", 220],
  ];
  for (const m of [addMonths(month, -1), month]) {
    await db.budget.createMany({
      data: limits.map(([name, v]) => ({ spaceId, categoryId: cat(name), month: m, limitCents: v * 100, createdById: ana.id })),
    });
  }

  /* ---------------- Metas ---------------- */
  const goal = async (
    name: string,
    type: "RESERVE" | "TRAVEL" | "PURCHASE" | "OTHER",
    target: number,
    deadline: string | null,
    color: string,
    contributions: [number, string, string, string?][],
    ownerId: string | null = null,
  ) =>
    db.goal.create({
      data: {
        spaceId,
        name,
        type,
        targetCents: target * 100,
        deadline: deadline ? dateFromISO(deadline) : null,
        color,
        ownerId,
        createdById: ana.id,
        contributions: {
          create: contributions.map(([v, date, userId, note]) => ({ amountCents: v * 100, date: dateFromISO(date), userId, note: note ?? null })),
        },
      },
    });

  const y = Number(month.slice(0, 4));
  await goal("Reserva de emergência", "RESERVE", 60000, `${y + 1}-12-31`, "#0d9488", [
    [25000, dayOf(months[0], 2), ana.id, "Valor inicial"],
    ...months.map((m, i): [number, string, string] => [1500, dayOf(m, 6), i % 2 ? carlos.id : ana.id]),
  ]);
  await goal("Viagem para Gramado", "TRAVEL", 12000, `${y + 1}-07-15`, "#257de0", [
    [2000, dayOf(months[1], 10), ana.id, "Início"],
    ...months.slice(2).map((m): [number, string, string] => [850, dayOf(m, 11), carlos.id]),
  ]);
  await goal("Carro novo", "PURCHASE", 80000, `${y + 2}-06-30`, "#6a4ce2", [
    [15000, dayOf(months[0], 5), carlos.id, "Venda do carro antigo"],
    [1000, dayOf(months[3], 5), carlos.id],
    [1000, dayOf(months[4], 5), carlos.id],
  ], carlos.id);
  await goal("Bicicleta da Júlia", "PURCHASE", 1800, null, "#f47230", [
    [600, dayOf(months[1], 20), julia.id, "Mesada guardada"],
    [700, dayOf(months[3], 20), julia.id],
    [500, dayOf(months[5], 1), ana.id, "Presente"],
  ], julia.id);

  /* ---------------- Patrimônio: bens e itens de valor ---------------- */
  await db.asset.createMany({
    data: [
      { name: "Casa", kind: "PROPERTY" as const, valueCents: 520000_00, acquiredAt: "2019-03-15", ownerId: null, notes: "Escritura no cartório central" },
      { name: "Carro da família", kind: "VEHICLE" as const, valueCents: 68000_00, acquiredAt: "2022-08-01", ownerId: carlos.id, notes: null },
      { name: "Anel de noivado", kind: "JEWELRY" as const, valueCents: 9000_00, acquiredAt: "2015-12-24", ownerId: ana.id, notes: null },
      { name: "Notebook", kind: "ELECTRONICS" as const, valueCents: 4500_00, acquiredAt: null, ownerId: julia.id, notes: null },
    ].map((a) => ({ ...a, spaceId, acquiredAt: a.acquiredAt ? dateFromISO(a.acquiredAt) : null, createdById: ana.id })),
  });

  /* ---------------- Espaço pessoal da Ana (exemplo de conta individual) ---------------- */
  const anaPersonal = await db.space.findFirstOrThrow({ where: { type: "PERSONAL", memberships: { some: { userId: ana.id } } } });
  const pCats = await db.category.findMany({ where: { spaceId: anaPersonal.id } });
  const pCat = (n: string) => pCats.find((c) => c.name === n)!.id;
  const pAcc = await db.account.create({
    data: { spaceId: anaPersonal.id, name: "Conta pessoal", institution: "Inter", type: "CHECKING", initialBalanceCents: 230000, color: "#f47230", createdById: ana.id },
  });
  const personalTx = months.flatMap((m) => [
    { type: "INCOME" as const, description: "Consultoria", amountCents: between(900, 1600), date: dayOf(m, 15), categoryId: pCat("Freelance") },
    { type: "EXPENSE" as const, description: "Curso de inglês", amountCents: 29000, date: dayOf(m, 9), categoryId: pCat("Educação") },
    { type: "EXPENSE" as const, description: "Salão de beleza", amountCents: between(90, 180), date: dayOf(m, 22), categoryId: pCat("Outros") },
  ]).filter((t) => t.date <= today);
  await db.transaction.createMany({
    data: personalTx.map((t) => ({ ...t, spaceId: anaPersonal.id, accountId: pAcc.id, date: dateFromISO(t.date), paid: true, memberId: ana.id, createdById: ana.id })),
  });

  const count = await db.transaction.count({ where: { spaceId } });
  console.log(`✔ Família Souza criada com ${count} lançamentos (${months[0]} → ${month}).`);
  console.log("  Logins (senha demo1234): ana@prosperasystem.app (host), carlos@prosperasystem.app, julia@prosperasystem.app");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
