"use client";

import Link from "next/link";
import { useState } from "react";
import { Users } from "lucide-react";
import { registerAction } from "@/actions/auth";
import { Field, FormError, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useActionForm } from "@/components/ui/use-action-form";

export function RegisterForm({ invite }: { invite?: string }) {
  const [state, action, pending] = useActionForm(registerAction);
  const [showInvite, setShowInvite] = useState(!!invite);
  const fe = state?.fieldErrors ?? {};
  return (
    <form onSubmit={action} className="space-y-4" noValidate>
      <Field label="Nome" htmlFor="name" error={fe.name}>
        <Input id="name" name="name" autoComplete="name" placeholder="Como você quer ser chamado" required aria-invalid={!!fe.name} />
      </Field>
      <Field label="E-mail" htmlFor="email" error={fe.email}>
        <Input id="email" name="email" type="email" autoComplete="email" placeholder="voce@email.com" required aria-invalid={!!fe.email} />
      </Field>
      <Field label="Senha" htmlFor="password" error={fe.password} hint="Mínimo de 8 caracteres, com letras e números.">
        <Input id="password" name="password" type="password" autoComplete="new-password" placeholder="••••••••" required aria-invalid={!!fe.password} />
      </Field>

      {showInvite ? (
        <Field label="Código de convite da família" htmlFor="inviteCode" error={fe.inviteCode} hint="Você entrará como membro da família.">
          <Input
            id="inviteCode"
            name="inviteCode"
            defaultValue={invite}
            placeholder="XXXX-XXXX"
            className="uppercase tracking-widest"
            aria-invalid={!!fe.inviteCode}
          />
        </Field>
      ) : (
        <button
          type="button"
          onClick={() => setShowInvite(true)}
          className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-medium text-primary hover:underline"
        >
          <Users className="size-4" />
          Tenho um código de convite da família
        </button>
      )}

      {state && !state.ok && !Object.keys(fe).length ? <FormError>{state.error}</FormError> : null}
      <SubmitButton pending={pending} className="w-full" size="lg" pendingText="Criando conta...">
        Criar conta
      </SubmitButton>
      <p className="text-center text-[12px] leading-relaxed text-subtle">
        Ao criar sua conta, você concorda com os{" "}
        <Link href="/termos" className="underline hover:text-fg">
          Termos de uso
        </Link>
        , a{" "}
        <Link href="/privacidade" className="underline hover:text-fg">
          Política de privacidade
        </Link>{" "}
        e a{" "}
        <Link href="/cookies" className="underline hover:text-fg">
          Política de cookies
        </Link>
        .
      </p>
      <p className="text-center text-sm text-muted">
        Já tem conta?{" "}
        <Link href="/entrar" className="font-medium text-primary hover:underline">
          Entrar
        </Link>
      </p>
    </form>
  );
}
