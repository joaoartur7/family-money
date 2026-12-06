"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { changePasswordAction, deleteAccountAction, updateProfileAction } from "@/actions/profile";
import { deleteCategoryAction, saveCategoryAction } from "@/actions/categories";
import { useActionForm } from "@/components/ui/use-action-form";
import { DialogTrigger } from "@/components/ui/dialog-trigger";
import { Field, FormError, Input } from "@/components/ui/field";
import { ColorPicker, IconPicker } from "@/components/ui/pickers";
import { SubmitButton } from "@/components/ui/submit-button";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { RowMenu } from "@/components/ui/row-menu";
import { CATEGORY_ICON_KEYS, COLOR_SWATCHES, PALETTE } from "@/lib/defaults";

function SuccessNote({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <p role="status" className="text-[13px] font-medium text-success">
      {children}
    </p>
  );
}

export function ProfileForm({ name, email, color }: { name: string; email: string; color: string }) {
  const [state, action, pending] = useActionForm(updateProfileAction);
  const fe = state?.fieldErrors ?? {};
  return (
    <form onSubmit={action} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome" htmlFor="p-name" error={fe.name}>
          <Input id="p-name" name="name" defaultValue={name} aria-invalid={!!fe.name} />
        </Field>
        <Field label="E-mail" htmlFor="p-email" error={fe.email}>
          <Input id="p-email" name="email" type="email" defaultValue={email} aria-invalid={!!fe.email} />
        </Field>
      </div>
      <Field label="Cor do avatar">
        <ColorPicker name="color" colors={["#0d9488", ...PALETTE]} defaultValue={color} />
      </Field>
      {state && !state.ok && !Object.keys(fe).length ? <FormError>{state.error}</FormError> : null}
      <div className="flex items-center justify-end gap-3">
        <SuccessNote>{state?.ok ? state.message : null}</SuccessNote>
        <SubmitButton pending={pending} pendingText="Salvando...">Salvar perfil</SubmitButton>
      </div>
    </form>
  );
}

export function PasswordForm() {
  const [key, setKey] = useState(0);
  const [state, action, pending] = useActionForm(changePasswordAction, () => setKey((k) => k + 1));
  const fe = state?.fieldErrors ?? {};
  return (
    <form key={key} onSubmit={action} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Senha atual" htmlFor="pw-current" error={fe.current}>
          <Input id="pw-current" name="current" type="password" autoComplete="current-password" aria-invalid={!!fe.current} />
        </Field>
        <Field label="Nova senha" htmlFor="pw-next" error={fe.next} hint="Mínimo de 8 caracteres, com letras e números.">
          <Input id="pw-next" name="next" type="password" autoComplete="new-password" aria-invalid={!!fe.next} />
        </Field>
      </div>
      {state && !state.ok && !Object.keys(fe).length ? <FormError>{state.error}</FormError> : null}
      <div className="flex items-center justify-end gap-3">
        <SuccessNote>{state?.ok ? state.message : null}</SuccessNote>
        <SubmitButton pending={pending} variant="outline" pendingText="Alterando...">
          Alterar senha
        </SubmitButton>
      </div>
    </form>
  );
}

type CategoryInitial = { id: string; name: string; kind: "INCOME" | "EXPENSE"; icon: string; color: string };

function CategoryForm({ kind, initial, onDone }: { kind: "INCOME" | "EXPENSE"; initial?: CategoryInitial; onDone: () => void }) {
  const [state, action, pending] = useActionForm(saveCategoryAction, onDone);
  const [color, setColor] = useState(initial?.color ?? COLOR_SWATCHES[1]);
  const fe = state?.fieldErrors ?? {};
  return (
    <form onSubmit={action} className="space-y-4" noValidate>
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="kind" value={kind} />
      <Field label="Nome" htmlFor="cat-name" error={fe.name}>
        <Input id="cat-name" name="name" defaultValue={initial?.name} autoFocus maxLength={40} aria-invalid={!!fe.name} />
      </Field>
      <Field label="Cor">
        <ColorPicker name="color" colors={COLOR_SWATCHES} defaultValue={initial?.color ?? COLOR_SWATCHES[1]} onChange={setColor} />
      </Field>
      <Field label="Ícone">
        <IconPicker name="icon" icons={CATEGORY_ICON_KEYS} defaultValue={initial?.icon ?? "tag"} color={color} />
      </Field>
      {state && !state.ok && !Object.keys(fe).length ? <FormError>{state.error}</FormError> : null}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
        <SubmitButton pending={pending} pendingText="Salvando...">{initial ? "Salvar" : "Criar categoria"}</SubmitButton>
      </div>
    </form>
  );
}

export function CategoryDialog({ trigger, kind }: { trigger: ReactNode; kind: "INCOME" | "EXPENSE" }) {
  return (
    <DialogTrigger trigger={trigger} title={kind === "EXPENSE" ? "Nova categoria de despesa" : "Nova categoria de receita"}>
      {(close) => <CategoryForm kind={kind} onDone={close} />}
    </DialogTrigger>
  );
}

export function CategoryActions({ category }: { category: CategoryInitial }) {
  const [mode, setMode] = useState<"edit" | "delete" | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <>
      <RowMenu
        items={[
          { label: "Editar", icon: <Pencil />, onSelect: () => setMode("edit") },
          { label: "Excluir", icon: <Trash2 />, danger: true, onSelect: () => setMode("delete") },
        ]}
      />
      <Modal open={mode === "edit"} onClose={() => setMode(null)} title="Editar categoria">
        <CategoryForm kind={category.kind} initial={category} onDone={() => setMode(null)} />
      </Modal>
      <Modal open={mode === "delete"} onClose={() => setMode(null)} title="Excluir categoria" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-muted">
            Os lançamentos de <strong className="text-fg">{category.name}</strong> ficarão &quot;Sem categoria&quot; e os limites de orçamento dela serão removidos.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setMode(null)} disabled={pending}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  await deleteCategoryAction(category.id);
                  setMode(null);
                })
              }
            >
              {pending ? <Loader2 className="animate-spin" /> : null}
              Excluir
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Exclusão de conta                                                    */
/* ------------------------------------------------------------------ */

export function DeleteAccountDialog({ trigger }: { trigger: ReactNode }) {
  return (
    <DialogTrigger trigger={trigger} title="Excluir minha conta" size="sm">
      {() => <DeleteAccountForm />}
    </DialogTrigger>
  );
}

function DeleteAccountForm() {
  const [state, action, pending] = useActionForm(deleteAccountAction);
  const fe = state?.fieldErrors ?? {};
  return (
    <form onSubmit={action} className="space-y-4" noValidate>
      <div className="space-y-2 rounded-xl bg-danger-soft p-4 text-[13px] leading-relaxed text-fg">
        <p className="font-semibold text-danger">Esta ação não pode ser desfeita.</p>
        <ul className="list-disc space-y-1 pl-4">
          <li>Seu cadastro e seu espaço Pessoal serão apagados.</li>
          <li>Famílias em que você é o único membro também serão apagadas.</li>
          <li>Nas famílias com outros membros, seus lançamentos continuam lá, sem ligação com sua conta.</li>
        </ul>
      </div>
      <Field label="Confirme com sua senha" htmlFor="delete-password" error={fe.password}>
        <Input
          id="delete-password"
          name="password"
          type="password"
          autoComplete="current-password"
          autoFocus
          aria-invalid={!!fe.password}
        />
      </Field>
      {state && !state.ok && !Object.keys(fe).length ? <FormError>{state.error}</FormError> : null}
      <div className="flex justify-end">
        <SubmitButton pending={pending} variant="danger" pendingText="Excluindo...">
          Excluir minha conta
        </SubmitButton>
      </div>
    </form>
  );
}
