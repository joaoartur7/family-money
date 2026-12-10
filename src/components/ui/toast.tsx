"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { CheckCircle2, X } from "lucide-react";
import { FLASH_COOKIE } from "@/lib/flash-cookie";

/**
 * Avisos rápidos ("Despesa criada.") que aparecem no canto da tela e somem
 * sozinhos. Chame `toast("...")` de qualquer componente do cliente; o
 * <Toaster /> fica no layout raiz.
 *
 * Também mostra a mensagem deixada pelo servidor no cookie de aviso (ver
 * src/lib/flash.ts), para ações que terminam num redirecionamento, como o
 * cadastro.
 */

type ToastItem = { id: number; message: string; leaving: boolean };

const DURATION = 4200;
const LEAVE_MS = 180;
let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const EMPTY: ToastItem[] = [];

function emit() {
  for (const l of listeners) l();
}

function dismiss(id: number) {
  if (!items.some((t) => t.id === id && !t.leaving)) return;
  items = items.map((t) => (t.id === id ? { ...t, leaving: true } : t));
  emit();
  setTimeout(() => {
    items = items.filter((t) => t.id !== id);
    emit();
  }, LEAVE_MS);
}

export function toast(message: string) {
  const text = message.trim();
  if (!text) return;
  const id = nextId++;
  // No máximo 3 na tela: o mais antigo sai.
  items = [...items.filter((t) => !t.leaving).slice(-2), { id, message: text, leaving: false }];
  emit();
  setTimeout(() => dismiss(id), DURATION);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Lê e apaga o aviso deixado pelo servidor. */
function takeFlash() {
  const match = document.cookie.split("; ").find((c) => c.startsWith(`${FLASH_COOKIE}=`));
  if (!match) return null;
  document.cookie = `${FLASH_COOKIE}=; Max-Age=0; path=/`;
  try {
    return decodeURIComponent(match.slice(FLASH_COOKIE.length + 1));
  } catch {
    return null;
  }
}

export function Toaster() {
  const list = useSyncExternalStore(subscribe, () => items, () => EMPTY);
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);

  // A cada página (inclusive depois de um redirecionamento), procura o aviso do servidor.
  useEffect(() => {
    const message = takeFlash();
    if (message) toast(message);
  }, [pathname]);

  // Fica na camada do topo (acima de janelas abertas) onde o navegador permite.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof el.showPopover !== "function") return;
    try {
      if (list.length && !el.matches(":popover-open")) el.showPopover();
      if (!list.length && el.matches(":popover-open")) el.hidePopover();
    } catch {
      /* navegador sem suporte completo: fica como camada fixa comum */
    }
  }, [list.length]);

  const latest = list.filter((t) => !t.leaving).at(-1)?.message ?? "";

  return (
    <>
      <div className="sr-only" role="status" aria-live="polite">
        {latest}
      </div>
      <div
        ref={ref}
        popover="manual"
        className="toaster pointer-events-none fixed inset-x-0 top-auto bottom-0 z-[100] m-0 flex h-auto w-full max-w-none flex-col items-center gap-2 overflow-visible border-0 bg-transparent p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:items-end sm:p-6"
      >
        {list.map((t) => (
          <div
            key={t.id}
            data-leaving={t.leaving || undefined}
            className="toast pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-sm text-fg shadow-lg"
          >
            <CheckCircle2 className="size-5 shrink-0 text-success" aria-hidden />
            <p className="min-w-0 flex-1 font-medium">{t.message}</p>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="-mr-1 inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg"
              aria-label="Fechar aviso"
            >
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
