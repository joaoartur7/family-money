"use client";

import { useState, useTransition } from "react";
import { Archive, ArchiveRestore, Loader2, Pencil, Trash2 } from "lucide-react";
import { deleteAccountAction, toggleArchiveAccountAction } from "@/actions/accounts";
import { RowMenu } from "@/components/ui/row-menu";
import { Modal } from "@/components/ui/modal";
import { Button, ButtonLink } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import { AccountForm, type AccountInitial } from "@/components/accounts/account-forms";
import type { OwnerOptions } from "@/components/family/owner-field";

export function AccountActions({
  account,
  archived,
  locked = false,
  owners,
}: {
  account: AccountInitial;
  archived: boolean;
  owners?: OwnerOptions;
  /** Além do limite do plano Grátis: dá para arquivar ou excluir, não editar. */
  locked?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <>
      {pending && !deleting ? (
        <Loader2 className="size-4 animate-spin text-muted" />
      ) : (
        <RowMenu
          items={[
            { label: "Editar", icon: <Pencil />, onSelect: () => setEditing(true), hidden: locked },
            {
              label: archived ? "Reativar" : "Arquivar",
              icon: archived ? <ArchiveRestore /> : <Archive />,
              onSelect: () =>
                startTransition(async () => {
                  const res = await toggleArchiveAccountAction(account.id);
                  if (res && !res.ok) setNotice(res.error ?? "Não foi possível alterar a conta.");
                }),
            },
            { label: "Excluir", icon: <Trash2 />, danger: true, onSelect: () => setDeleting(true) },
          ]}
        />
      )}
      <Modal open={editing} onClose={() => setEditing(false)} title="Editar conta">
        <AccountForm initial={account} owners={owners} onDone={() => setEditing(false)} />
      </Modal>
      <Modal open={notice !== null} onClose={() => setNotice(null)} title="Não deu para reativar" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-muted">{notice}</p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setNotice(null)}>
              Fechar
            </Button>
            <ButtonLink href="/plano">Ver o Premium</ButtonLink>
          </div>
        </div>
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
