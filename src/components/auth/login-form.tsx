"use client";

import Link from "next/link";
import { loginAction } from "@/actions/auth";
import { Field, FormError, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { useActionForm } from "@/components/ui/use-action-form";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionForm(loginAction);
  const fe = state?.fieldErrors ?? {};
  return (
    <form onSubmit={action} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="E-mail" htmlFor="email" error={fe.email}>
        <Input id="email" name="email" type="email" autoComplete="email" placeholder="voce@email.com" required aria-invalid={!!fe.email} />
      </Field>
      <Field label="Senha" htmlFor="password" error={fe.password}>
        <Input id="password" name="password" type="password" autoComplete="current-password" placeholder="••••••••" required aria-invalid={!!fe.password} />
      </Field>
      {state && !state.ok && !Object.keys(fe).length ? <FormError>{state.error}</FormError> : null}
      <SubmitButton pending={pending} className="w-full" size="lg" pendingText="Entrando...">
        Entrar
      </SubmitButton>
      <p className="text-center text-sm text-muted">
        Ainda não tem conta?{" "}
        <Link href="/cadastro" className="font-medium text-primary hover:underline">
          Criar conta
        </Link>
      </p>
    </form>
  );
}
