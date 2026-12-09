import type { Metadata } from "next";
import Link from "next/link";
import { ContactLine, LegalDocument } from "@/components/legal/legal-document";
import { FREE_LIMITS, PREMIUM } from "@/lib/billing/plans";
import { formatBRL } from "@/lib/money";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Termos de uso",
  description: "Regras de uso do Prospéra System, planos, pagamentos, cancelamento e reembolso.",
};

export default function TermsPage() {
  const monthly = formatBRL(PREMIUM.priceCents.month);
  const yearly = formatBRL(PREMIUM.priceCents.year);
  return (
    <LegalDocument
      title="Termos de uso"
      summary={
        <>
          <strong>Resumo:</strong> o Prospéra System organiza as finanças pessoais e da família. O plano Grátis tem limites. O
          Premium é uma assinatura individual: quem assina fica sem limites e pode criar a família, e os membros usam sem
          limites e sem pagar. Você pode cancelar quando quiser e, em
          até 7 dias da contratação, pedir o reembolso integral. O app ajuda a organizar, mas não movimenta dinheiro e não
          é consultoria financeira.
        </>
      }
    >
      <p>
        Estes termos regem o uso do <strong>Prospéra System</strong>, oferecido por <strong>{SITE.developer}</strong>. Ao
        criar uma conta ou assinar um plano, você declara que leu e concorda com eles e com a{" "}
        <Link href="/privacidade">Política de privacidade</Link>.
      </p>

      <h2>1. O serviço</h2>
      <p>
        O Prospéra System é uma ferramenta on-line para registrar e acompanhar receitas, despesas, contas, cartões de
        crédito, orçamentos e metas, sozinho ou em família. O app <strong>não é um banco</strong>, não se conecta à sua
        conta bancária, não faz pagamentos ou transferências em seu nome e não oferece recomendação de investimento. As
        informações são digitadas por você, que é responsável pelo que registra.
      </p>

      <h2>2. Sua conta</h2>
      <ul>
        <li>Informe dados verdadeiros e mantenha sua senha em segredo. Cada conta é pessoal.</li>
        <li>
          Menores de 18 anos só podem usar o app com autorização e acompanhamento dos pais ou responsáveis, que
          normalmente são o host da família.
        </li>
        <li>Você pode excluir sua conta a qualquer momento em Configurações.</li>
      </ul>

      <h2>3. Famílias</h2>
      <ul>
        <li>
          Criar uma família é um recurso do Premium. Quem cria a família é o <strong>host</strong>: convida e remove
          membros e transfere o papel de host. Os <strong>membros</strong> veem os dados da família e registram
          lançamentos.
        </li>
        <li>
          A família usa o Premium do host. Se o papel de host passar para outra pessoa, a família passa a depender do
          Premium dela.
        </li>
        <li>Tudo o que é registrado numa família fica visível para todos os membros dela.</li>
        <li>Só convide pessoas que você conhece e com quem deseja compartilhar essas informações.</li>
      </ul>

      <h2>4. Planos e preços</h2>
      <ul>
        <li>
          <strong>Grátis:</strong> sem prazo para acabar, com lançamentos, faturas e orçamento sem limite, mas com até{" "}
          {FREE_LIMITS.accounts} contas ativas, {FREE_LIMITS.cards} cartão de crédito e {FREE_LIMITS.goals} meta, somando
          o espaço Pessoal e as famílias de que você é host. Os relatórios mostram os últimos {FREE_LIMITS.reportMonths}{" "}
          meses, e a exportação (PDF e CSV) não está incluída. No plano Grátis não é possível criar famílias nem cadastrar
          gastos e receitas fixos ou financiamentos.
        </li>
        <li>
          <strong>Premium:</strong> assinatura individual que tira todos os limites, libera os gastos e receitas fixos e
          os financiamentos e permite criar famílias, convidar membros e compartilhar os dados. Os membros das famílias de quem assina também ficam sem limites, na família e
          no espaço Pessoal de cada um, sem pagar nada. Custa {monthly} por mês ou {yearly} por ano.
        </li>
      </ul>
      <p>
        Contas e cartões arquivados não entram na conta do limite. Se você tiver mais itens do que o plano Grátis
        permite (por exemplo, depois que o Premium acaba), os mais antigos continuam liberados e os demais ficam
        bloqueados: aparecem só para consulta, sem novos lançamentos nem edição, até você assinar o Premium ou arquivar
        ou excluir o que sobra.
      </p>
      <p>
        O preço final é sempre mostrado antes do pagamento. Se o preço mudar, avisaremos com pelo menos 30 dias de
        antecedência. A mudança não afeta o período que você já pagou, e você pode cancelar antes da nova cobrança.
      </p>

      <h2>5. Pagamento</h2>
      <p>
        Os pagamentos são processados pela <strong>Stripe</strong>, numa página segura dela. O Prospéra System não recebe
        nem guarda os dados do seu cartão.
      </p>
      <ul>
        <li>
          <strong>Cartão de crédito, Apple Pay ou Google Pay:</strong> a assinatura é renovada e cobrada automaticamente a
          cada mês ou ano, conforme o plano escolhido, até você cancelar.
        </li>
        <li>
          <strong>Pix:</strong> paga um período (1 mês ou 1 ano) de uma vez, <strong>sem renovação automática</strong>.
          Para continuar no Premium depois, é preciso pagar novamente.
        </li>
        <li>O Premium é liberado assim que a Stripe confirma o pagamento. Os recibos são enviados pela Stripe por e-mail.</li>
        <li>
          Se a cobrança da renovação falhar, a Stripe tenta de novo nos dias seguintes. Se o pagamento não for feito, o
          Premium é encerrado.
        </li>
      </ul>

      <h2>6. Cancelamento</h2>
      <p>
        Quem assina pode cancelar a assinatura a qualquer momento, sem multa, na página <strong>Plano → Gerenciar
        assinatura</strong>. O cancelamento impede as próximas cobranças, e o Premium continua até o fim do período já
        pago. Fora do prazo de arrependimento, não há reembolso proporcional do período restante, salvo quando a lei
        exigir.
      </p>

      <h2>7. Direito de arrependimento (7 dias)</h2>
      <p>
        Como a contratação é feita pela internet, você pode desistir em até <strong>7 dias corridos</strong> a partir do
        pagamento da primeira assinatura ou de um período pago com Pix, conforme o art. 49 do Código de Defesa do
        Consumidor. O valor é devolvido integralmente, pelo mesmo meio de pagamento. Para pedir, escreva para o contato da
        seção 13 informando o e-mail da conta e o nome da família.
      </p>

      <h2>8. Quando o Premium acaba</h2>
      <p>
        <strong>Nenhum dado é apagado.</strong> Você continua usando as famílias que criou, mas não pode criar novas. Os
        demais membros ficam sem acesso a elas, e os convites deixam de funcionar, até você renovar. O espaço Pessoal de
        cada pessoa continua funcionando sempre. Todos voltam aos limites do plano Grátis (seção 4): o que passar deles
        fica bloqueado, só para consulta. Os gastos e receitas fixos e os financiamentos ficam pausados (os meses
        seguintes não são lançados) e voltam a ser lançados quando você assinar de novo.
      </p>

      <h2>9. Uso adequado</h2>
      <p>Não é permitido:</p>
      <ul>
        <li>usar o Prospéra System para atividades ilegais ou para registrar dados de terceiros sem autorização;</li>
        <li>tentar acessar contas ou famílias de outras pessoas, ou burlar as permissões e os limites dos planos;</li>
        <li>sobrecarregar, atacar ou tentar interromper o funcionamento do site.</li>
      </ul>
      <p>
        Contas que violarem estas regras podem ser suspensas ou encerradas. Quando possível, você será avisado antes e
        poderá exportar seus dados.
      </p>

      <h2>10. Disponibilidade e responsabilidade</h2>
      <p>
        Trabalhamos para manter o Prospéra System sempre no ar e seguro, mas podem ocorrer interrupções para manutenção ou
        por falhas de provedores. Recomendamos guardar uma cópia dos seus lançamentos de vez em quando (no Premium, em
        Relatórios → Exportar CSV; no plano Grátis, pedindo pelo contato da seção 13). Os
        números exibidos dependem do que você registra, e as decisões financeiras tomadas com base neles são suas. Nada
        nestes termos limita os direitos que o Código de Defesa do Consumidor garante a você.
      </p>

      <h2>11. Encerramento do serviço</h2>
      <p>
        Se o Prospéra System deixar de funcionar, avisaremos com pelo menos 30 dias de antecedência, para que você exporte
        seus dados, e devolveremos o valor proporcional dos períodos pagos e não usados.
      </p>

      <h2>12. Mudanças nestes termos</h2>
      <p>
        Estes termos podem ser atualizados. A data da última atualização fica no topo da página. Mudanças relevantes serão
        avisadas no site com antecedência e, se você não concordar, poderá cancelar a assinatura e excluir a conta.
      </p>

      <h2>13. Contato, lei e foro</h2>
      <ContactLine />
      <p>
        Estes termos seguem as leis do Brasil. Eventuais conflitos podem ser resolvidos no foro do seu domicílio, como
        prevê o Código de Defesa do Consumidor.
      </p>
    </LegalDocument>
  );
}
