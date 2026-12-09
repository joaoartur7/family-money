"use client";

import { useState, useTransition } from "react";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { deleteCardAction, deleteInvoicePaymentAction } from "@/actions/cards";
import { cancelRecurrenceAction } from "@/actions/transactions";
import { RowMenu } from "@/components/ui/row-menu";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import { CardForm, type CardInitial } from "@/components/cards/card-forms";
import { useRouter } from "next/navigation";

type Opt = { id: string; name: string };

export function CardActions({
  card,
  accounts,
  members,
  isFamily,
  redirectOnDelete,
  locked = false,
}: {
  card: CardInitial;
  accounts: Opt[];
  members: Opt[];
  isFamily: boolean;
  redirectOnDelete?: string;
  /** Além do limite do plano Grátis: dá para excluir, não editar. */
  locked?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  return (
    <>
      <RowMenu
        items={[
          { label: "Editar cartão", icon: <Pencil />, onSelect: () => setEditing(true), hidden: locked },
          { label: "Excluir cartão", icon: <Trash2 />, danger: true, onSelect: () => setDeleting(true) },
        ]}
      />
      <Modal open={editing} onClose={() => setEditing(false)} title="Editar cartão">
        <CardForm initial={card} accounts={accounts} members={members} isFamily={isFamily} onDone={() => setEditing(false)} />
      </Modal>
      <Modal open={deleting} onClose={() => setDeleting(false)} title="Excluir cartão" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-muted">
            O cartão <strong className="text-fg">{card.name}</strong>, suas compras e pagamentos de fatura serão excluídos.
          </p>
          <FormError>{error}</FormError>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDeleting(false)} disabled={pending}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const res = await deleteCardAction(card.id);
                  if (res && !res.ok) return setError(res.error ?? "Erro ao excluir.");
                  setDeleting(false);
                  if (redirectOnDelete) router.push(redirectOnDelete);
                })
              }
            >
              {pending ? <Loader2 className="animate-spin" /> : null}
              Excluir cartão
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

export function DeletePaymentButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      aria-label="Excluir pagamento"
      disabled={pending}
      onClick={() => startTransition(async () => void (await deleteInvoicePaymentAction(id)))}
      className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-subtle hover:bg-danger-soft hover:text-danger"
    >
      {pending ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
    </button>
  );
}

/** Cancela uma assinatura do cartão (pede confirmação). */
export function CancelRecurrenceButton({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
        Cancelar
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Cancelar assinatura" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-muted">
            As próximas cobranças de <strong className="text-fg">{name}</strong> não serão mais lançadas no cartão. As que
            já entraram nas faturas continuam no histórico.
          </p>
          <FormError>{error}</FormError>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              Voltar
            </Button>
            <Button
              variant="danger"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const res = await cancelRecurrenceAction(id);
                  if (res && !res.ok) return setError(res.error ?? "Erro ao cancelar.");
                  setOpen(false);
                })
              }
            >
              {pending ? <Loader2 className="animate-spin" /> : null}
              Cancelar assinatura
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
