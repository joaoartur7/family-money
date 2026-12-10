"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  ChartColumn,
  Check,
  ChevronsUpDown,
  CreditCard,
  Landmark,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Menu,
  PiggyBank,
  Plus,
  Settings,
  Sparkles,
  Target,
  User,
  Users,
  X,
  Gem,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { Avatar } from "@/components/ui/misc";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { InstallAppButton } from "@/components/pwa/install-app";
import { switchSpaceAction } from "@/actions/space";
import { logoutAction } from "@/actions/auth";
import { cn } from "@/lib/utils";

export type SidebarSpace = {
  id: string;
  name: string;
  type: "PERSONAL" | "FAMILY";
  role: "HOST" | "MEMBER";
  members: number;
  /** Família sem Premium: o membro não consegue abrir até o host renovar. */
  locked: boolean;
};

type Props = {
  user: { name: string; email: string; color: string };
  spaces: SidebarSpace[];
  activeSpaceId: string;
  /** Mostra o item "Plano" (cobrança ligada). */
  billing: boolean;
};

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/despesas", label: "Despesas", icon: ArrowDownCircle },
  { href: "/receitas", label: "Receitas", icon: ArrowUpCircle },
  { href: "/planejamento", label: "Planejamento", icon: PiggyBank },
  { href: "/contas", label: "Contas", icon: Landmark },
  { href: "/cartoes", label: "Cartões", icon: CreditCard },
  { href: "/patrimonio", label: "Patrimônio", icon: Gem },
  { href: "/metas", label: "Metas", icon: Target },
  { href: "/relatorios", label: "Relatórios", icon: ChartColumn },
  { href: "/familia", label: "Família", icon: Users },
  { href: "/plano", label: "Plano", icon: Sparkles },
];

const navFor = (billing: boolean) => (billing ? NAV : NAV.filter((n) => n.href !== "/plano"));

function SpaceIcon({ type }: { type: SidebarSpace["type"] }) {
  return type === "FAMILY" ? <Users className="size-4" /> : <User className="size-4" />;
}

function SpaceSwitcher({ spaces, activeSpaceId }: { spaces: SidebarSpace[]; activeSpaceId: string }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [target, setTarget] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const active = spaces.find((s) => s.id === activeSpaceId) ?? spaces[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function choose(id: string) {
    if (id === activeSpaceId) return setOpen(false);
    if (spaces.find((s) => s.id === id)?.locked) return;
    setTarget(id);
    startTransition(async () => {
      await switchSpaceAction(id);
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2.5 text-left transition-colors hover:bg-surface-2"
      >
        <span
          className={cn(
            "inline-flex size-8 shrink-0 items-center justify-center rounded-lg",
            active.type === "FAMILY" ? "bg-primary-soft text-primary" : "bg-surface-2 text-muted",
          )}
        >
          <SpaceIcon type={active.type} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold text-fg">{active.name}</span>
          <span className="block truncate text-[11px] text-muted">
            {active.type === "FAMILY"
              ? `Família · ${active.members} ${active.members === 1 ? "membro" : "membros"}`
              : "Conta individual"}
          </span>
        </span>
        {pending ? <Loader2 className="size-4 animate-spin text-muted" /> : <ChevronsUpDown className="size-4 text-subtle" />}
      </button>

      {open ? (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl border border-border bg-surface p-1 shadow-[var(--shadow-pop)]"
        >
          <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-medium uppercase tracking-wide text-subtle">Seus espaços</p>
          {spaces.map((s) => (
            <button
              key={s.id}
              role="option"
              aria-selected={s.id === activeSpaceId}
              type="button"
              onClick={() => choose(s.id)}
              aria-disabled={s.locked || undefined}
              title={s.locked ? "A assinatura desta família acabou. Peça ao host para renovar." : undefined}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px]",
                s.locked ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-surface-2",
              )}
            >
              <span className="text-muted">{s.locked ? <Lock className="size-4" /> : <SpaceIcon type={s.type} />}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-fg">{s.name}</span>
                <span className="block text-[11px] text-muted">
                  {s.locked
                    ? "Aguardando o host renovar o Premium"
                    : s.type === "FAMILY"
                      ? s.role === "HOST"
                        ? "Família · você é host"
                        : "Família · membro"
                      : "Individual"}
                </span>
              </span>
              {pending && target === s.id ? (
                <Loader2 className="size-4 animate-spin text-muted" />
              ) : s.id === activeSpaceId ? (
                <Check className="size-4 text-primary" />
              ) : null}
            </button>
          ))}
          <div className="my-1 h-px bg-border" />
          <Link
            href="/familia"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-primary hover:bg-primary-soft"
          >
            <Plus className="size-4" />
            Criar ou entrar em uma família
          </Link>
        </div>
      ) : null}
    </div>
  );
}

function SidebarContent({ user, spaces, activeSpaceId, billing, onNavigate }: Props & { onNavigate?: () => void }) {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  return (
    <div className="flex h-full flex-col gap-5 px-4 py-5">
      <Link href="/dashboard" onClick={onNavigate} className="px-1.5">
        <Logo />
      </Link>

      <SpaceSwitcher spaces={spaces} activeSpaceId={activeSpaceId} />

      <nav className="-mx-1 flex flex-1 flex-col gap-0.5 overflow-y-auto px-1 scrollbar-thin" aria-label="Principal">
        {navFor(billing).map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2 text-[14px] font-medium transition-colors",
                active ? "bg-primary-soft text-primary" : "text-muted hover:bg-surface-2 hover:text-fg",
              )}
            >
              <Icon className={cn("size-[18px]", active ? "text-primary" : "text-subtle group-hover:text-fg")} />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-3">
        <InstallAppButton className="w-full" />
        <ThemeToggle className="w-full" />
        <div className="flex items-center gap-1 rounded-xl border border-border bg-surface p-2">
          <Link
            href="/configuracoes"
            onClick={onNavigate}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1 hover:bg-surface-2"
            title="Configurações"
          >
            <Avatar name={user.name} color={user.color} size="sm" className="ring-0" />
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-medium text-fg">{user.name}</span>
              <span className="block truncate text-[11px] text-muted">{user.email}</span>
            </span>
          </Link>
          <Link
            href="/configuracoes"
            onClick={onNavigate}
            aria-label="Configurações"
            className={cn(
              "inline-flex size-8 shrink-0 items-center justify-center rounded-lg hover:bg-surface-2 hover:text-fg",
              isActive("/configuracoes") ? "text-primary" : "text-muted",
            )}
          >
            <Settings className="size-4" />
          </Link>
          <form action={logoutAction}>
            <button
              type="submit"
              aria-label="Sair"
              title="Sair"
              className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-danger-soft hover:text-danger"
            >
              <LogOut className="size-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function AppSidebar(props: Props) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const current = NAV.find((n) => pathname.startsWith(n.href));

  return (
    <>
      {/* Desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] border-r border-border bg-bg lg:block">
        <SidebarContent {...props} />
      </aside>

      {/* Mobile: barra superior + gaveta */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-bg/85 px-4 backdrop-blur lg:hidden">
        <Link href="/dashboard" aria-label="Prospéra System">
          <Logo markClassName="size-8" />
        </Link>
        <div className="flex items-center gap-2">
          {current ? <span className="text-[13px] font-medium text-muted">{current.label}</span> : null}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menu"
            className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-fg hover:bg-surface-2"
          >
            <Menu className="size-5" />
          </button>
        </div>
      </header>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-[86%] max-w-[300px] bg-bg shadow-[var(--shadow-pop)]">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Fechar menu"
              className="absolute right-3 top-5 z-10 inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-surface-2"
            >
              <X className="size-4" />
            </button>
            <SidebarContent {...props} onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      ) : null}
    </>
  );
}
