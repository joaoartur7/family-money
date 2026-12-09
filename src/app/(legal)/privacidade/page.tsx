import type { Metadata } from "next";
import Link from "next/link";
import { ContactLine, LegalDocument } from "@/components/legal/legal-document";

export const metadata: Metadata = {
  title: "Política de privacidade",
  description: "Como o Prospéra System coleta, usa, compartilha e protege seus dados pessoais.",
};

export default function PrivacyPage() {
  return (
    <LegalDocument
      title="Política de privacidade"
      summary={
        <>
          <strong>Resumo:</strong> usamos seus dados apenas para fazer o Prospéra System funcionar. Não vendemos seus dados,
          não exibimos anúncios e não usamos ferramentas de rastreamento. Seu espaço Pessoal é visto só por você. O que
          você registra numa família é visto pelos membros dessa família. Você pode corrigir, exportar e excluir seus dados
          a qualquer momento.
        </>
      }
    >
      <p>
        Esta política explica como o <strong>Prospéra System</strong> trata dados pessoais, de acordo com a Lei Geral de
        Proteção de Dados Pessoais (LGPD, Lei nº 13.709/2018). Ao criar uma conta ou usar o site, você declara que leu e
        entendeu este documento.
      </p>

      <h2>1. Quem é o responsável</h2>
      <ContactLine />

      <h2>2. Quais dados coletamos</h2>
      <ul>
        <li>
          <strong>Dados de cadastro:</strong> nome, e-mail, senha e cor do avatar. A senha é guardada apenas de forma
          criptografada e irreversível (hash). Nem nós conseguimos vê-la.
        </li>
        <li>
          <strong>Dados financeiros que você registra:</strong> contas e saldos iniciais, nomes de instituições, cartões
          de crédito (nome, bandeira, limite e dias de fechamento e vencimento), receitas, despesas, transferências,
          descrições, observações, categorias, orçamentos, metas e aportes.
        </li>
        <li>
          <strong>Dados de família:</strong> as famílias que você cria ou de que participa, seu papel (host ou membro),
          a data de entrada, os códigos de convite e o membro associado a cada lançamento.
        </li>
        <li>
          <strong>Dados da assinatura Premium:</strong> plano escolhido, situação da assinatura, datas e valores dos
          pagamentos e o identificador do cliente na Stripe. Os dados do cartão ou do Pix são informados diretamente na
          página de pagamento da Stripe: o Prospéra System <strong>não recebe nem guarda</strong> o número do cartão nem o
          código de segurança.
        </li>
        <li>
          <strong>Dados técnicos:</strong> os cookies essenciais descritos na{" "}
          <Link href="/cookies">Política de cookies</Link> e os registros de acesso mantidos pelo provedor de hospedagem
          (como endereço IP, data e hora e tipo de navegador).
        </li>
      </ul>
      <p>
        <strong>Não pedimos</strong> senhas de banco, número completo ou código de segurança de cartões, CPF, documentos
        ou sua localização. O Prospéra System não se conecta ao seu banco: todas as informações são digitadas por você. Se a
        Stripe precisar de algum dado para processar um pagamento (como o CPF no Pix), ele é pedido e tratado
        diretamente por ela.
      </p>

      <h2>3. Para que usamos os dados</h2>
      <ul>
        <li>Criar e manter sua conta e confirmar que é você quem está acessando.</li>
        <li>Calcular e exibir saldos, faturas, orçamentos, metas e relatórios.</li>
        <li>Permitir o compartilhamento das finanças dentro das famílias de que você participa.</li>
        <li>Cobrar a assinatura Premium, liberar o acesso pago, enviar recibos e cumprir obrigações fiscais.</li>
        <li>Manter o site seguro, evitar abusos e corrigir falhas técnicas.</li>
      </ul>
      <p>Não usamos seus dados para publicidade, não os vendemos e não traçamos perfis de consumo.</p>

      <h2>4. Bases legais</h2>
      <ul>
        <li>
          <strong>Execução de contrato</strong> (art. 7º, V, da LGPD): para prestar o serviço que você solicitou ao criar
          a conta.
        </li>
        <li>
          <strong>Legítimo interesse</strong> (art. 7º, IX): para segurança, prevenção de abusos e registros técnicos de
          funcionamento.
        </li>
        <li>
          <strong>Cumprimento de obrigação legal</strong> (art. 7º, II): quando a lei ou uma ordem judicial exigir a
          guarda ou o fornecimento de dados, inclusive registros fiscais de pagamentos.
        </li>
      </ul>

      <h2>5. Com quem compartilhamos</h2>
      <ul>
        <li>
          <strong>Membros da sua família no app:</strong> tudo o que é registrado num espaço de família (inclusive seu
          nome, e-mail e cor) fica visível para todos os membros daquela família. Seu espaço Pessoal é visível apenas
          para você.
        </li>
        <li>
          <strong>Prestadores de serviço:</strong> a Vercel (hospedagem do site) e o Neon (banco de dados) processam os
          dados apenas para prestar esses serviços ao Prospéra System. A Stripe processa os pagamentos do Premium e recebe o
          nome e o e-mail de quem assina, além dos dados de pagamento que a pessoa informa a ela. A Stripe trata esses
          dados também conforme a{" "}
          <a href="https://stripe.com/br/privacy" target="_blank" rel="noreferrer">
            política de privacidade dela
          </a>
          .
        </li>
        <li>
          <strong>Autoridades:</strong> somente quando exigido por lei ou por ordem judicial.
        </li>
      </ul>

      <h2>6. Transferência internacional</h2>
      <p>
        Os servidores da hospedagem, do banco de dados e do processamento de pagamentos (Stripe) ficam fora do Brasil,
        principalmente nos Estados Unidos. Por isso, seus dados são transferidos
        para fora do Brasil, para prestadores que adotam padrões reconhecidos de segurança e proteção de dados, nos
        termos do art. 33 da LGPD.
      </p>

      <h2>7. Como protegemos os dados</h2>
      <ul>
        <li>Toda a comunicação com o site é criptografada (HTTPS).</li>
        <li>Senhas são guardadas apenas como hash, com o algoritmo bcrypt.</li>
        <li>
          A sessão fica num cookie protegido, que o JavaScript da página não consegue ler, e é assinada digitalmente.
        </li>
        <li>
          Cada consulta ao banco é limitada ao espaço (Pessoal ou família) a que você tem acesso, e as permissões de host
          e membro são conferidas no servidor.
        </li>
      </ul>
      <p>
        Nenhum sistema é totalmente imune a falhas. Se ocorrer um incidente de segurança que possa trazer risco ou dano
        relevante, os titulares afetados e a Autoridade Nacional de Proteção de Dados (ANPD) serão comunicados, como
        determina a lei.
      </p>

      <h2>8. Por quanto tempo guardamos</h2>
      <p>
        Seus dados ficam guardados enquanto sua conta existir. Ao excluir a conta, em <strong>Configurações</strong>:
      </p>
      <ul>
        <li>
          Seus dados de cadastro, seu espaço Pessoal e as famílias em que você é o único membro são apagados de forma
          definitiva.
        </li>
        <li>
          Os lançamentos que você registrou em famílias com outros membros continuam na família, porque fazem parte do
          controle financeiro dos demais, mas deixam de ficar ligados à sua conta.
        </li>
        <li>
          Cópias de segurança e registros técnicos dos provedores podem permanecer por um período limitado, até serem
          substituídos automaticamente.
        </li>
        <li>
          Se você tiver uma assinatura ativa como único membro de uma família, ela é cancelada. Os registros de
          pagamentos mantidos pela Stripe são guardados pelo prazo exigido pela legislação fiscal.
        </li>
      </ul>

      <h2>9. Seus direitos</h2>
      <p>Pela LGPD (art. 18), você pode, a qualquer momento:</p>
      <ul>
        <li>confirmar se tratamos seus dados e ter acesso a eles;</li>
        <li>corrigir dados incompletos, inexatos ou desatualizados;</li>
        <li>pedir a anonimização, o bloqueio ou a eliminação de dados desnecessários ou excessivos;</li>
        <li>pedir a portabilidade e a eliminação dos seus dados;</li>
        <li>saber com quem seus dados são compartilhados;</li>
        <li>se opor a um tratamento que considere irregular;</li>
        <li>
          apresentar reclamação à{" "}
          <a href="https://www.gov.br/anpd" target="_blank" rel="noreferrer">
            ANPD
          </a>
          .
        </li>
      </ul>
      <p>Boa parte disso pode ser feita no próprio app:</p>
      <ul>
        <li>
          <strong>Ver e corrigir:</strong> todos os seus dados aparecem nas telas do app. Nome, e-mail e senha são
          alterados em Configurações, e os lançamentos podem ser editados ou excluídos a qualquer momento.
        </li>
        <li>
          <strong>Exportar:</strong> no Premium, o botão “Exportar CSV”, em Relatórios, baixa seus lançamentos numa
          planilha. No plano Grátis, peça uma cópia dos seus dados pelo contato da seção 1: ela é enviada sem custo.
        </li>
        <li>
          <strong>Excluir:</strong> em Configurações, use “Excluir minha conta”. Como membro, você também pode sair de
          uma família a qualquer momento.
        </li>
      </ul>
      <p>Para os demais pedidos, use o contato da seção 1.</p>

      <h2>10. Crianças e adolescentes</h2>
      <p>
        O Prospéra System é pensado para o uso em família. Contas de menores de 18 anos devem ser criadas com a autorização
        e o acompanhamento dos pais ou responsáveis, que normalmente são o host da família.
      </p>

      <h2>11. Cookies</h2>
      <p>
        Usamos apenas cookies essenciais, que mantêm você conectado e lembram o espaço em uso. Os detalhes estão na{" "}
        <Link href="/cookies">Política de cookies</Link>.
      </p>

      <h2>12. Mudanças nesta política</h2>
      <p>
        Esta política pode ser atualizada para refletir mudanças no Prospéra System ou na legislação. A data da última
        atualização fica no topo da página e, se houver mudança relevante, ela será avisada no próprio site.
      </p>
    </LegalDocument>
  );
}
