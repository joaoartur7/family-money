"use client";

import { useState, useTransition } from "react";
import { Archive, ArchiveRestore, Loader2, Pencil, Trash2 } from "lucide-react";
import { deleteAccountAction, toggleArchiveAccountAction } from "@/actions/accounts";
import { RowMenu } from "@/components/ui/row-menu";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import { AccountForm, type AccountInitial } from "@/components/accounts/account-forms";

export function AccountActions({ account, archived }: { account: AccountInitial; archived: boolean }) {
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <>
      {pending && !deleting ? (
        <Loader2 className="size-4 animate-spin text-muted" />
      ) : (
        <RowMenu
          items={[
            { label: "Editar", icon: <Pencil />, onSelect: () => setEditing(true) },
            {
              label: archived ? "Reativar" : "Arquivar",
              icon: archived ? <ArchiveRestore /> : <Archive />,
              onSelect: () => startTransition(async () => void (await toggleArchiveAccountAction(account.id))),
            },
            { label: "Excluir", icon: <Trash2 />, danger: true, onSelect: () => setDeleting(true) },
          ]}
        />
      )}
      <Modal open={editing} onClose={() => setEditing(false)} title="Editar conta">
        <AccountForm initial={account} onDone={() => setEditing(false)} />
      </Modal>
      <Modal open={deleting} onClose={() => setDeleting(false)} title="Excluir conta" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-muted">
            A conta <strong className="text-fg">{account.name}</strong> e <strong className="text-fg">todos os lançamentos</strong> ligados
            a ela serão excluídos. Se quiser apenas ocultá-la, prefira arquivar.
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
                  const res = await deleteAccountAction(account.id);
                  if (res && !res.ok) return setError(res.error ?? "Erro ao excluir.");
                  setDeleting(false);
                })
              }
            >
              {pending ? <Loader2 className="animate-spin" /> : null}
              Excluir conta
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
