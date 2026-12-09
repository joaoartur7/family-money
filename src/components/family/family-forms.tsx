"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Crown, Link2, Loader2, RefreshCw, UserMinus, XCircle } from "lucide-react";
import {
  createFamilyAction,
  disableInviteAction,
  joinFamilyAction,
  regenerateInviteAction,
  removeMemberAction,
  renameFamilyAction,
  transferHostAction,
} from "@/actions/family";
import { switchSpaceAction } from "@/actions/space";
import { useActionForm } from "@/components/ui/use-action-form";
import { DialogTrigger } from "@/components/ui/dialog-trigger";
import { Field, FormError, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { RowMenu } from "@/components/ui/row-menu";

export function CreateFamilyForm() {
  const router = useRouter();
  const [state, action, pending] = useActionForm(createFamilyAction, () => router.refresh());
  const fe = state?.fieldErrors ?? {};
  return (
    <form onSubmit={action} className="space-y-3" noValidate>
      <Field label="Nome da família" htmlFor="family-name" error={fe.name}>
        <Input id="family-name" name="name" placeholder="Ex.: Família Silva" aria-invalid={!!fe.name} />
      </Field>
      {state && !state.ok && !Object.keys(fe).length ? <FormError>{state.error}</FormError> : null}
      <SubmitButton pending={pending} className="w-full" pendingText="Criando...">
        Criar família
      </SubmitButton>
    </form>
  );
}

export function JoinFamilyForm({ defaultCode }: { defaultCode?: string }) {
  const router = useRouter();
  const [state, action, pending] = useActionForm(joinFamilyAction, () => router.push("/dashboard"));
  const fe = state?.fieldErrors ?? {};
  return (
    <form onSubmit={action} className="space-y-3" noValidate>
      <Field label="Código de convite" htmlFor="join-code" error={fe.code}>
        <Input
          id="join-code"
          name="code"
          defaultValue={defaultCode}
          placeholder="XXXX-XXXX"
          className="uppercase tracking-[0.2em]"
          autoComplete="off"
          aria-invalid={!!fe.code}
        />
      </Field>
      {state && !state.ok && !Object.keys(fe).length ? <FormError>{state.error}</FormError> : null}
      <SubmitButton pending={pending} variant="outline" className="w-full" pendingText="Entrando...">
        Entrar na família
      </SubmitButton>
    </form>
  );
}

export function RenameFamilyDialog({ trigger, name }: { trigger: ReactNode; name: string }) {
  return (
    <DialogTrigger trigger={trigger} title="Renomear família" size="sm">
      {(close) => <RenameForm name={name} onDone={close} />}
    </DialogTrigger>
  );
}

function RenameForm({ name, onDone }: { name: string; onDone: () => void }) {
  const [state, action, pending] = useActionForm(renameFamilyAction, onDone);
  const fe = state?.fieldErrors ?? {};
  return (
    <form onSubmit={action} className="space-y-4" noValidate>
      <Field label="Nome" htmlFor="rename" error={fe.name}>
        <Input id="rename" name="name" defaultValue={name} autoFocus aria-invalid={!!fe.name} />
      </Field>
      {state && !state.ok && !Object.keys(fe).length ? <FormError>{state.error}</FormError> : null}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
        <SubmitButton pending={pending}>Salvar</SubmitButton>
      </div>
    </form>
  );
}

export function InviteCode({ code, isHost }: { code: string | null; isHost: boolean }) {
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const [pending, startTransition] = useTransition();

  async function copy(text: string, kind: "code" | "link") {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      /* navegador sem permissão de área de transferência */
    }
  }

  if (!code) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted">Os convites estão desativados.</p>
        {isHost ? (
          <Button disabled={pending} onClick={() => startTransition(async () => void (await regenerateInviteAction()))}>
            {pending ? <Loader2 className="animate-spin" /> : <RefreshCw />}
            Gerar código de convite
          </Button>
        ) : null}
      </div>
    );
  }

  const link = typeof window !== "undefined" ? `${window.location.origin}/convite/${code}` : `/convite/${code}`;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-border-strong bg-surface-2 px-4 py-3.5">
        <span className="tabular font-mono text-xl font-semibold tracking-[0.25em] text-fg">{code}</span>
        <Button size="sm" variant="outline" onClick={() => copy(code, "code")}>
          {copied === "code" ? <Check /> : <Copy />}
          {copied === "code" ? "Copiado" : "Copiar"}
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => copy(link, "link")}>
          {copied === "link" ? <Check /> : <Link2 />}
          {copied === "link" ? "Link copiado" : "Copiar link de convite"}
        </Button>
        {isHost ? (
          <>
            <Button
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() => startTransition(async () => void (await regenerateInviteAction()))}
            >
              {pending ? <Loader2 className="animate-spin" /> : <RefreshCw />}
              Gerar novo
            </Button>
            <Button
              size="sm"
              variant="danger-ghost"
              disabled={pending}
              onClick={() => startTransition(async () => void (await disableInviteAction()))}
            >
              <XCircle />
              Desativar
            </Button>
          </>
        ) : null}
      </div>
    </div>
  );
}

export function MemberActions({ userId, name, billing = false }: { userId: string; name: string; billing?: boolean }) {
  const [mode, setMode] = useState<"host" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run() {
    setError(null);
    startTransition(async () => {
      const res = mode === "host" ? await transferHostAction(userId) : await removeMemberAction(userId);
      if (res && !res.ok) return setError(res.error ?? "Erro.");
      setMode(null);
    });
  }

  return (
    <>
      <RowMenu
        label={`Ações para ${name}`}
        items={[
          { label: "Tornar host", icon: <Crown />, onSelect: () => setMode("host") },
          { label: "Remover da família", icon: <UserMinus />, danger: true, onSelect: () => setMode("remove") },
        ]}
      />
      <Modal open={!!mode} onClose={() => setMode(null)} title={mode === "host" ? "Transferir papel de host" : "Remover membro"} size="sm">
        <div className="space-y-4">
          <p className="text-sm text-muted">
            {mode === "host" ? (
              <>
                <strong className="text-fg">{name}</strong> passará a ser o host da família e você se tornará membro. Só o host gerencia convites e membros.
                {billing ? (
                  <>
                    {" "}
                    A família passa a usar o Premium de <strong className="text-fg">{name}</strong>: se essa pessoa não tiver o
                    Premium, os outros membros (incluindo você) ficam sem acesso até ela assinar.
                  </>
                ) : null}
              </>
            ) : (
              <>
                <strong className="text-fg">{name}</strong> perderá o acesso aos dados da família. Os lançamentos feitos por essa pessoa continuam no histórico.
              </>
            )}
          </p>
          <FormError>{error}</FormError>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setMode(null)} disabled={pending}>
              Cancelar
            </Button>
            <Button variant={mode === "remove" ? "danger" : "primary"} onClick={run} disabled={pending}>
              {pending ? <Loader2 className="animate-spin" /> : null}
              {mode === "host" ? "Transferir" : "Remover"}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

export function OpenSpaceButton({ spaceId, label = "Abrir" }: { spaceId: string; label?: string }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await switchSpaceAction(spaceId);
          router.refresh();
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" /> : null}
      {label}
    </Button>
  );
}
