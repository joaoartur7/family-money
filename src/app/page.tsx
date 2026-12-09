import Link from "next/link";
import {
  ArrowDownCircle,
  ArrowRight,
  ArrowUpCircle,
  ChartColumn,
  Check,
  CreditCard,
  Landmark,
  LayoutDashboard,
  MonitorSmartphone,
  PiggyBank,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { InstallAppButton } from "@/components/pwa/install-app";
import { SiteFooter } from "@/components/site-footer";
import { ButtonLink } from "@/components/ui/button";
import { billingEnabled } from "@/lib/billing/config";
import { FREE_FEATURES, PREMIUM, PREMIUM_FEATURES, yearlySavingsMonths } from "@/lib/billing/plans";
import { formatBRL } from "@/lib/money";

const FEATURES = [
  { icon: LayoutDashboard, title: "Dashboard", text: "Saldo total, receitas, despesas e patrimônio em uma única tela." },
  { icon: ArrowDownCircle, title: "Controle de gastos", text: "Registre e categorize despesas em segundos." },
  { icon: ArrowUpCircle, title: "Receitas", text: "Salários, rendimentos e todas as outras entradas." },
  { icon: PiggyBank, title: "Planejamento mensal", text: "Orçamento por categoria com alertas de limite." },
  { icon: Landmark, title: "Contas bancárias", text: "Corrente, poupança, investimentos e carteira." },
  { icon: CreditCard, title: "Cartões de crédito", text: "Faturas, parcelas, limites e vencimentos." },
  { icon: Target, title: "Metas financeiras", text: "Reservas, viagens e compras com progresso visível." },
  { icon: Users, title: "Gestão familiar", text: "Um host, vários membros e acesso compartilhado." },
  { icon: ChartColumn, title: "Relatórios", text: "Gráficos, histórico, relatório em PDF e exportação em CSV." },
];

function Preview() {
  const bars = [
    [62, 48],
    [70, 55],
    [58, 61],
    [75, 50],
    [68, 57],
    [80, 52],
  ];
  return (
    <div className="relative mx-auto mt-16 max-w-4xl" aria-hidden>
      <div className="absolute -inset-x-10 -top-10 bottom-0 -z-10 rounded-[40px] bg-gradient-to-b from-primary/15 to-transparent blur-2xl" />
      <div className="rounded-3xl border border-border bg-surface p-4 shadow-[var(--shadow-pop)] sm:p-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Saldo em contas", "R$ 18.240"],
            ["Receitas", "R$ 14.500"],
            ["Despesas", "R$ 9.873"],
            ["Patrimônio", "R$ 86.410"],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-border p-4 text-left">
              <p className="text-[11px] text-muted">{label}</p>
              <p className="mt-2 text-lg font-semibold tracking-tight">{value}</p>
            </div>
          ))}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-[1.6fr_1fr]">
          <div className="rounded-2xl border border-border p-4">
            <p className="text-left text-[12px] font-medium">Fluxo de caixa</p>
            <div className="mt-4 flex h-32 items-end justify-between gap-3 border-b border-border px-2">
              {bars.map(([a, b], i) => (
                <div key={i} className="flex h-full flex-1 items-end justify-center gap-0.5">
                  <span className="w-3 rounded-t-[4px]" style={{ height: `${a}%`, background: "var(--chart-income)" }} />
                  <span className="w-3 rounded-t-[4px]" style={{ height: `${b}%`, background: "var(--chart-expense)" }} />
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-border p-4 text-left">
            <p className="text-[12px] font-medium">Metas</p>
            {[
              ["Reserva de emergência", 72, "#0d9488"],
              ["Viagem em família", 45, "#257de0"],
              ["Carro novo", 23, "#6a4ce2"],
            ].map(([name, pct, color]) => (
              <div key={name as string} className="mt-3">
                <div className="flex justify-between text-[11px]">
                  <span>{name}</span>
                  <span className="text-muted">{pct}%</span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-surface-2">
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color as string }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function PlanFeature({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-2.5 text-sm">
      <Check className="mt-0.5 size-4 shrink-0 text-primary" />
      <span>{children}</span>
    </li>
  );
}

function Pricing() {
  return (
    <section id="planos" className="border-t border-border">
      <div className="mx-auto max-w-4xl px-6 py-20">
        <h2 className="text-center text-2xl font-semibold tracking-tight sm:text-3xl">Comece grátis. Assine quando precisar de mais.</h2>
        <p className="mx-auto mt-3 max-w-lg text-center text-muted">
          Use grátis para sempre, com limites. Quem assina o Premium cria a família, e todos usam sem limites sem pagar nada.
        </p>
        <div className="mt-12 grid gap-4 md:grid-cols-2">
          <div className="flex flex-col rounded-2xl border border-border bg-surface p-7">
            <h3 className="font-semibold">Grátis</h3>
            <p className="tabular mt-3 text-4xl font-semibold tracking-tight">R$ 0</p>
            <p className="text-sm text-muted">para sempre</p>
            <ul className="mb-7 mt-6 space-y-2.5">
              {FREE_FEATURES.map((f) => (
                <PlanFeature key={f}>{f}</PlanFeature>
              ))}
            </ul>
            <ButtonLink href="/cadastro" variant="outline" size="lg" className="mt-auto">
              Criar conta grátis
            </ButtonLink>
          </div>
          <div className="relative flex flex-col rounded-2xl border-2 border-primary bg-surface p-7 shadow-sm">
            <span className="absolute -top-3 left-7 inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-semibold text-primary-fg">
              <Sparkles className="size-3" /> Para a família
            </span>
            <h3 className="font-semibold">Premium</h3>
            <p className="tabular mt-3 text-4xl font-semibold tracking-tight">
              {formatBRL(PREMIUM.priceCents.month)}
              <span className="text-base font-normal text-muted">/mês</span>
            </p>
            <p className="text-sm text-muted">
              ou {formatBRL(PREMIUM.priceCents.year)}/ano ({yearlySavingsMonths()} meses grátis) · família inclusa
            </p>
            <ul className="mb-7 mt-6 space-y-2.5">
              <PlanFeature>Tudo do plano Grátis</PlanFeature>
              {PREMIUM_FEATURES.map((f) => (
                <PlanFeature key={f}>{f}</PlanFeature>
              ))}
            </ul>
            <ButtonLink href="/cadastro" size="lg" className="mt-auto">
              Começar agora
              <ArrowRight />
            </ButtonLink>
            <p className="mt-3 text-center text-[12px] text-muted">Cartão, Apple Pay, Google Pay ou Pix · cancele quando quiser</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function LandingPage() {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          <ButtonLink href="/entrar" variant="ghost">
            Entrar
          </ButtonLink>
          <ButtonLink href="/cadastro">Criar conta</ButtonLink>
        </nav>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-6 pb-20 pt-14 text-center sm:pt-20">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-[12px] font-medium text-muted">
            <span className="size-1.5 rounded-full bg-primary" />
            Contas individuais e familiares
          </span>
          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-semibold leading-[1.1] tracking-tight sm:text-6xl">
            O dinheiro da família, <span className="text-primary">finalmente organizado.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-[17px] text-muted">
            Receitas, despesas, cartões, orçamento e metas em uma plataforma simples — para você e para todos da sua casa.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <ButtonLink href="/cadastro" size="lg">
              Começar gratuitamente
              <ArrowRight />
            </ButtonLink>
            <ButtonLink href="/entrar" size="lg" variant="outline">
              Já tenho conta
            </ButtonLink>
          </div>
          <div className="mt-5 flex flex-col items-center gap-3">
            <p className="flex items-center justify-center gap-1.5 text-[13px] text-muted">
              <MonitorSmartphone className="size-4 shrink-0" />
              Use no navegador ou instale o app no celular e no computador.
            </p>
            <InstallAppButton variant="outline" size="sm" />
            <Link href="/baixar" className="text-[13px] font-medium text-primary hover:underline">
              Ver todas as versões
            </Link>
          </div>
          <Preview />
        </section>

        <section className="border-t border-border bg-surface/60">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <h2 className="text-center text-2xl font-semibold tracking-tight sm:text-3xl">Tudo o que a sua família precisa</h2>
            <p className="mx-auto mt-3 max-w-lg text-center text-muted">Do cafezinho ao financiamento, cada real no lugar certo.</p>
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <div key={title} className="rounded-2xl border border-border bg-surface p-6">
                  <span className="inline-flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="mt-4 font-semibold">{title}</h3>
                  <p className="mt-1 text-sm text-muted">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {billingEnabled() ? <Pricing /> : null}
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto max-w-6xl px-6 py-8">
          <div className="flex flex-col items-center justify-between gap-3 text-[13px] text-muted sm:flex-row">
            <Logo markClassName="size-7" />
            <p>© {new Date().getFullYear()} Prospéra System · Feito para famílias brasileiras.</p>
            <Link href="/cadastro" className="font-medium text-primary hover:underline">
              Criar conta
            </Link>
          </div>
          <SiteFooter className="mt-6 border-t border-border pt-6" />
        </div>
      </footer>
    </div>
  );
}
