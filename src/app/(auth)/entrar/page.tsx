import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: PageProps<"/entrar">) {
  const { next } = await searchParams;
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Bem-vindo de volta</h1>
      <p className="mb-8 mt-1.5 text-sm text-muted">Entre para acompanhar as finanças da sua família.</p>
      <LoginForm next={typeof next === "string" ? next : undefined} />
    </>
  );
}
