import type { ReactNode } from "react";
import { SITE } from "@/lib/site";

/** Estrutura e tipografia das páginas de política. */
export function LegalDocument({ title, summary, children }: { title: string; summary: ReactNode; children: ReactNode }) {
  return (
    <article>
      <p className="text-[13px] text-muted">Última atualização: {SITE.policiesUpdatedAt}</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-fg">{title}</h1>
      <div className="mt-5 rounded-2xl border border-border bg-surface p-5 text-[14px] leading-relaxed text-fg">{summary}</div>
      <div className="mt-8 space-y-4 text-[15px] leading-relaxed text-fg [&_a]:font-medium [&_a]:text-primary [&_a:hover]:underline [&_h2]:pt-6 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:tracking-tight [&_li]:pl-1 [&_strong]:font-semibold [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
        {children}
      </div>
    </article>
  );
}

/** Frase de contato com o responsável, com o e-mail quando configurado. */
export function ContactLine() {
  return (
    <p>
      O responsável pelo Prospéra System e pelo tratamento dos seus dados é <strong>{SITE.developer}</strong>.
      {SITE.contactEmail ? (
        <>
          {" "}
          Para dúvidas ou solicitações sobre seus dados, escreva para{" "}
          <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>.
        </>
      ) : (
        <> Para dúvidas ou solicitações sobre seus dados, entre em contato diretamente com ele.</>
      )}
    </p>
  );
}
