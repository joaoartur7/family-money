import Link from "next/link";
import { ChartPie, ShieldCheck, Target, Users } from "lucide-react";
import { Logo } from "@/components/logo";
import { SiteFooter } from "@/components/site-footer";

const highlights = [
  { icon: Users, title: "Finanças em família", text: "Um host convida os membros e todos acompanham o mesmo orçamento." },
  { icon: ChartPie, title: "Clareza total", text: "Receitas, despesas, cartões e patrimônio em um só lugar." },
  { icon: Target, title: "Metas que se cumprem", text: "Reserva de emergência, viagens e grandes compras com progresso visível." },
  { icon: ShieldCheck, title: "Pessoal continua pessoal", text: "Sua conta individual fica separada da conta da família." },
];

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-[#0b1f1d] p-12 text-white lg:flex lg:flex-col">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-40 -top-40 size-[520px] rounded-full opacity-40 blur-3xl"
          style={{ background: "radial-gradient(circle, #14b8a6 0%, transparent 65%)" }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-48 -left-32 size-[460px] rounded-full opacity-25 blur-3xl"
          style={{ background: "radial-gradient(circle, #2dd4bf 0%, transparent 65%)" }}
        />
        <Link href="/" className="relative">
          <span className="inline-flex items-center gap-2.5">
            <Logo className="[&>span:last-child]:text-white [&>span:last-child>span]:text-teal-300" />
          </span>
        </Link>
        <div className="relative mt-auto max-w-md">
          <h2 className="text-[34px] font-semibold leading-tight tracking-tight">
            O dinheiro da casa, organizado para todos.
          </h2>
          <p className="mt-3 text-[15px] text-white/65">
            Controle individual e familiar com o visual limpo que você merece.
          </p>
          <ul className="mt-10 space-y-5">
            {highlights.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3.5">
                <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-teal-300">
                  <Icon className="size-4" />
                </span>
                <span>
                  <span className="block text-sm font-medium">{title}</span>
                  <span className="block text-[13px] text-white/60">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative mt-12 text-[12px] text-white/40">© {new Date().getFullYear()} Prospéra System</p>
      </aside>
      <main className="flex flex-col px-6 py-10 sm:px-10">
        <div className="lg:hidden">
          <Link href="/">
            <Logo />
          </Link>
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">{children}</div>
        <SiteFooter layout="stack" />
      </main>
    </div>
  );
}
