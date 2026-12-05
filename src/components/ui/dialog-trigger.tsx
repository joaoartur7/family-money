"use client";

import { useState, type ReactNode } from "react";
import { Modal } from "@/components/ui/modal";

/**
 * Abre um modal ao clicar no `trigger`. O conteúdo recebe `close` para fechar
 * ao concluir (ex.: após salvar um formulário).
 */
export function DialogTrigger({
  trigger,
  title,
  description,
  size,
  children,
}: {
  trigger: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  size?: "sm" | "md" | "lg";
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <span className="contents" onClick={() => setOpen(true)}>
        {trigger}
      </span>
      <Modal open={open} onClose={close} title={title} description={description} size={size}>
        {children(close)}
      </Modal>
    </>
  );
}
