"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Ellipsis } from "lucide-react";
import { cn } from "@/lib/utils";

export type RowMenuItem = {
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  danger?: boolean;
  hidden?: boolean;
};

type Position = { top?: number; bottom?: number; right: number };

/** Altura aproximada de cada item e das bordas do menu, para decidir se abre para cima. */
const ITEM_HEIGHT = 36;
const MENU_PADDING = 10;

/**
 * Menu "⋯" de ações de uma linha. Abre por cima da página (fora do card), para
 * não ser cortado por cards com `overflow-hidden`, e para cima quando não há
 * espaço embaixo.
 */
export function RowMenu({ items, label = "Ações" }: { items: RowMenuItem[]; label?: string }) {
  const [pos, setPos] = useState<Position | null>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const visible = items.filter((i) => !i.hidden);
  const open = pos !== null;

  useEffect(() => {
    if (!open) return;
    const close = () => setPos(null);
    const onDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (buttonRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    // O menu fica fixo na tela: ao rolar ou redimensionar, fecha em vez de ficar fora do lugar.
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  if (visible.length === 0) return null;

  function toggle() {
    if (open) return setPos(null);
    const button = buttonRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const height = visible.length * ITEM_HEIGHT + MENU_PADDING;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < height + 8 && rect.top > spaceBelow;
    const right = Math.max(8, window.innerWidth - rect.right);
    // Dentro de uma janela modal (<dialog>), o menu precisa ficar na mesma camada que ela.
    setHost(button.closest("dialog") ?? document.body);
    setPos(openUp ? { bottom: window.innerHeight - rect.top + 4, right } : { top: rect.bottom + 4, right });
  }

  return (
    <div className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
        className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-subtle hover:bg-surface-2 hover:text-fg"
      >
        <Ellipsis className="size-4" />
      </button>
      {pos && host
        ? createPortal(
            <div
              ref={menuRef}
              role="menu"
              style={{ top: pos.top, bottom: pos.bottom, right: pos.right }}
              onClick={(e) => e.stopPropagation()}
              className="fixed z-[70] min-w-44 overflow-hidden rounded-xl border border-border bg-surface p-1 text-fg shadow-[var(--shadow-pop)]"
            >
              {visible.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setPos(null);
                    item.onSelect();
                  }}
                  className={cn(
                    "flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] [&_svg]:size-4",
                    item.danger ? "text-danger hover:bg-danger-soft" : "text-fg hover:bg-surface-2",
                  )}
                >
                  {item.icon}
                  {item.label}
                </button>
              ))}
            </div>,
            host,
          )
        : null}
    </div>
  );
}
