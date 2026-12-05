import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = { title: "Criar conta" };

export default async function RegisterPage({ searchParams }: PageProps<"/cadastro">) {
  const { convite } = await searchParams;
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Crie sua conta</h1>
      <p className="mb-8 mt-1.5 text-sm text-muted">Comece pelo controle pessoal e convide a família quando quiser.</p>
      <RegisterForm invite={typeof convite === "string" ? convite : undefined} />
    </>
  );
}
