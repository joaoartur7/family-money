import type { Metadata } from "next";
import Link from "next/link";
import { ContactLine, LegalDocument } from "@/components/legal/legal-document";

export const metadata: Metadata = {
  title: "Política de cookies",
  description: "Quais cookies o Prospéra System usa e por quê.",
};

const COOKIES = [
  {
    name: "fm_session",
    purpose: "Mantém você conectado com segurança. Guarda um identificador da sua sessão, assinado digitalmente.",
    duration: "30 dias, ou até você sair da conta",
  },
  {
    name: "fm_space",
    purpose: "Lembra qual espaço você está usando (Pessoal ou uma família).",
    duration: "1 ano, ou até você sair da conta",
  },
];

export default function CookiesPage() {
  return (
    <LegalDocument
      title="Política de cookies"
      summary={
        <>
          <strong>Resumo:</strong> o Prospéra System usa apenas dois cookies, os dois essenciais para o login funcionar. Não
          usamos cookies de publicidade, de estatísticas ou de redes sociais, nem cookies de outras empresas.
        </>
      }
    >
      <h2>1. O que são cookies</h2>
      <p>
        Cookies são pequenos arquivos de texto que um site guarda no seu navegador para lembrar informações entre uma
        visita e outra, como o fato de você já ter feito login.
      </p>

      <h2>2. Cookies que usamos</h2>
      <p>Todos são cookies próprios (do Prospéra System) e estritamente necessários:</p>
      <div className="space-y-3">
        {COOKIES.map((c) => (
          <div key={c.name} className="rounded-2xl border border-border bg-surface p-4">
            <p className="font-mono text-[13px] font-semibold text-fg">{c.name}</p>
            <p className="mt-1.5 text-[14px]">{c.purpose}</p>
            <p className="mt-2 text-[13px] text-muted">
              <span className="font-medium text-fg">Duração:</span> {c.duration}
            </p>
          </div>
        ))}
      </div>
      <p>
        Os dois cookies só podem ser lidos pelo servidor do Prospéra System (não ficam acessíveis ao JavaScript da página) e
        só trafegam por conexões seguras (HTTPS).
      </p>

      <h2>3. Preferência de tema</h2>
      <p>
        A escolha entre tema claro, escuro ou automático fica guardada no armazenamento local do seu navegador, com o
        nome <code className="font-mono text-[13px]">fm-theme</code>. Essa informação não é enviada ao servidor e não
        identifica você.
      </p>

      <h2>4. O que não usamos</h2>
      <ul>
        <li>Cookies de publicidade ou de remarketing.</li>
        <li>Cookies de estatística ou de análise de comportamento (como Google Analytics).</li>
        <li>Botões, pixels ou rastreadores de redes sociais.</li>
      </ul>
      <p>
        <strong>Pagamentos:</strong> quando você assina o Premium, o pagamento acontece numa página da Stripe
        (checkout.stripe.com), fora do Prospéra System. Essa página usa os próprios cookies da Stripe, inclusive para
        prevenção de fraudes, conforme a{" "}
        <a href="https://stripe.com/br/legal/cookies-policy" target="_blank" rel="noreferrer">
          política de cookies da Stripe
        </a>
        . As páginas do Prospéra System não carregam scripts da Stripe.
      </p>

      <h2>5. Por que não pedimos consentimento</h2>
      <p>
        Os cookies acima são estritamente necessários para o funcionamento do serviço: sem eles não é possível manter seu
        login. Por isso, eles não dependem de consentimento e não há um aviso para aceitá-los. Se algum dia passarmos a
        usar cookies que não sejam essenciais, esta política será atualizada e seu consentimento será pedido antes.
      </p>

      <h2>6. Como gerenciar</h2>
      <p>
        Ao tocar em <strong>Sair</strong>, os dois cookies são apagados. Você também pode apagá-los ou bloqueá-los nas
        configurações do seu navegador, mas, se bloqueá-los, não será possível fazer login no Prospéra System.
      </p>

      <h2>7. Mais informações</h2>
      <p>
        Para saber como tratamos seus dados pessoais, leia a <Link href="/privacidade">Política de privacidade</Link>.
      </p>
      <ContactLine />
    </LegalDocument>
  );
}
