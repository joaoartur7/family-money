"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { FormError, Input } from "@/components/ui/field";
import type { ActionResult } from "@/lib/action";

/** A palavra digitada precisa ser exatamente a exigida, com as mesmas maiúsculas (espaços nas pontas são ignorados). */
export function matchesConfirmation(typed: string, expected: string) {
  return typed.trim() === expected.trim();
}

/** Digitou a palavra certa, mas com maiúsculas/minúsculas diferentes. */
function wrongCase(typed: string, expected: string) {
  return !matchesConfirmation(typed, expected) && typed.trim().toLocaleLowerCase("pt-BR") === expected.trim().toLocaleLowerCase("pt-BR");
}

/**
 * Botão que pede confirmação antes de executar uma Server Action
 * (excluir, remover membro, sair da família...). Com `confirmText`, a pessoa
 * precisa digitar essa palavra para liberar o botão; ela é enviada à action.
 */
export function ConfirmAction({
  trigger,
  title,
  description,
  confirmLabel = "Confirmar",
  danger = true,
  action,
  confirmText,
  children,
}: {
  trigger: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  action: (confirmation?: string) => Promise<ActionResult | void>;
  /** Palavra que precisa ser digitada para confirmar (ex.: "excluir"). */
  confirmText?: string;
  children?: ReactNode;
}) {
  const [open, setOpenState] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [pending, startTransition] = useTransition();
  const confirmed = !confirmText || matchesConfirmation(typed, confirmText);

  function setOpen(value: boolean) {
    setOpenState(value);
    setTyped("");
    setError(null);
  }

  function run() {
    if (!confirmed) return;
    setError(null);
    startTransition(async () => {
      const result = await (confirmText ? action(typed) : action());
      if (result && !result.ok) {
        setError(result.error ?? "Não foi possível concluir a ação.");
        return;
      }
      setOpen(false);
    });
  }

  return (
    <>
      <span className="contents" onClick={() => setOpen(true)}>
        {trigger}
      </span>
      <Modal open={open} onClose={() => setOpen(false)} title={title} size="sm">
        <div className="space-y-4">
          {description ? <p className="text-sm text-muted">{description}</p> : null}
          {children}
          {confirmText ? (
            <div>
              <label htmlFor="confirm-text" className="mb-1.5 block text-[13px] text-fg">
                Para confirmar, digite <strong className="font-semibold">{confirmText}</strong>
                {confirmText === confirmText.toLocaleUpperCase("pt-BR") ? " (tudo em letras maiúsculas)" : ""} abaixo:
              </label>
              <Input
                id="confirm-text"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") run();
                }}
                placeholder={confirmText}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                autoFocus
              />
              {wrongCase(typed, confirmText) ? (
                <p className="mt-1.5 text-[12px] text-danger">Escreva em letras maiúsculas: {confirmText}</p>
              ) : null}
            </div>
          ) : null}
          <FormError>{error}</FormError>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              Cancelar
            </Button>
            <Button variant={danger ? "danger" : "primary"} onClick={run} disabled={pending || !confirmed}>
              {pending ? <Loader2 className="animate-spin" /> : null}
              {confirmLabel}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
