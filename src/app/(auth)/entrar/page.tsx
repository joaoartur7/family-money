import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: PageProps<"/entrar">) {
  const { next, conta } = await searchParams;
  return (
    <>
      {conta === "excluida" ? (
        <p role="status" className="mb-6 rounded-xl bg-success-soft px-4 py-3 text-[13px] font-medium text-success">
          Sua conta e seus dados foram excluídos.
        </p>
      ) : null}
      <h1 className="text-2xl font-semibold tracking-tight">Bem-vindo de volta</h1>
      <p className="mb-8 mt-1.5 text-sm text-muted">Entre para acompanhar as finanças da sua família.</p>
      <LoginForm next={typeof next === "string" ? next : undefined} />
    </>
  );
}
