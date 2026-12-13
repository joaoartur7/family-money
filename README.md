<p align="center">
  <img src="public/logo-mark.svg" width="72" height="72" alt="Prospéra System" />
</p>

<h1 align="center">Prospéra System</h1>

<p align="center">
  Uma plataforma financeira completa, com contas individuais e familiares.
</p>

<p align="center">
  <img src="docs/dashboard.webp" alt="Dashboard do Prospéra System" width="900" />
</p>

---

## Funcionalidades

| Módulo | O que faz |
| --- | --- |
| **Dashboard** | Saldo em contas, receitas e despesas do mês (com variação contra o mês anterior), patrimônio líquido, fluxo de caixa de 6 meses, gastos por categoria, últimas movimentações, próximos vencimentos, orçamento e metas. |
| **Despesas** | Registro e categorização de gastos, pagos com conta ou cartão, com status pago/a pagar, **Pix parcelado** (paga com a conta em 2 a 48 parcelas mensais, com o vencimento da 1ª escolhido pela pessoa), filtros (categoria, conta/cartão, status, busca) e resumo por categoria. Visão do **mês**, do **total** (todos os lançamentos da conta, sem começo nem fim, inclusive os futuros) ou de um período **personalizado** (de/até). Aba **Falta pagar**, com o que ainda está pendente (vencidas primeiro). **Pagar uma parte**: registra só parte do valor como paga e o resto continua a pagar. **Gastos fixos** (Premium): contas do mês (água, luz, internet, aluguel) que aparecem todo mês como "a pagar" até serem marcadas como pagas, e financiamentos (casa, carro) com valor total, entrada, parcelas fixas, SAC ou reajustadas, parcelas já pagas e quanto falta. |
| **Receitas** | Salários, rendimentos, freelas e outras entradas, com recebido/a receber. As mesmas visões de Despesas (mês, total ou personalizado), a aba **Falta receber** e **Receber uma parte**. **Receitas fixas** (Premium; salário, aluguel recebido, pensão) aparecem todo mês como "a receber" até serem marcadas como recebidas. |
| **Planejamento** | Orçamento mensal com limite por categoria, alertas de atenção (≥ 80%) e estouro, "copiar mês anterior" e lista de gastos sem limite. |
| **Contas** | Conta corrente, poupança, investimentos e outras; saldo calculado a partir dos lançamentos, transferências entre contas e arquivamento. Uma área **Dinheiro** separa o dinheiro em espécie (**carteira** e **cofrinho**), com o total à parte; dá para pagar e receber com ele e transferir de uma conta para ele (um saque, por exemplo). |
| **Cartões** | Limite, limite disponível, dia de fechamento e de vencimento, faturas mês a mês (aberta, fechada, vencida, paga), compras parceladas em até 48x, assinaturas (streaming, academia...) que entram na fatura todo mês até serem canceladas, e pagamento de fatura. |
| **Patrimônio** | Tudo o que é seu em um lugar: as **contas** entram sozinhas, com o saldo de hoje; os **financiamentos** entram sozinhos quando a última parcela é paga (com o valor do bem informado no cadastro); e dá para adicionar **itens de valor** (imóveis, veículos, joias, eletrônicos, arte, investimentos fora do app e outros). Mostra também os financiamentos ainda em andamento e quanto falta. |
| **Metas** | Reserva de emergência, viagens, compras e outras; aportes e resgates, prazo, quanto guardar por mês e histórico. |
| **Família** | Espaço compartilhado com um **host** e **membros**, convite por código ou link, troca de host, remoção de membros e gastos por pessoa. |
| **Relatórios** | Receitas x despesas, evolução do patrimônio, despesas por categoria, receitas por origem (cada categoria ou origem abre os lançamentos que formam o valor dela, com data, conta ou cartão, responsável e parcela, e um link para a lista já filtrada), gastos por membro, histórico em tabela, maiores despesas, relatório em PDF para baixar e exportação em CSV. **Filtro por conta:** escolhendo uma conta, os números contam só o que entrou e saiu dela (sem as compras no cartão) e o gráfico mostra o saldo dela; o PDF e o CSV seguem o filtro. Período de **1 mês** (qualquer mês), 3, 6 ou 12 meses, o ano atual, o **total** (a conta inteira, do primeiro lançamento até o mês atual; no quadro A pagar / A receber entra também o que vence depois) ou **personalizado** (qualquer data inicial e final); em períodos de até 45 dias, os gráficos e o histórico vão dia a dia. Os totais, gráficos e tabelas contam **só o que já foi recebido ou pago** (num pagamento parcial, só a parte paga); o que falta aparece à parte, no quadro **A receber / A pagar**, com link para a lista. |
| **Visual** | Interface moderna e minimalista, tema claro/escuro/sistema e layout responsivo (celular, tablet e desktop). |
| **App** | Botão **Instalar o app**: no celular (Android e iPhone) instala pelo navegador; no computador baixa o instalador para Windows (.exe), Mac (.dmg) ou Linux (.deb e AppImage). Janela própria, ícone e aviso quando não há internet. |

<p align="center">
  <img src="docs/cartoes.webp" alt="Cartões de crédito" width="440" />
  <img src="docs/relatorios-escuro.webp" alt="Relatórios no tema escuro" width="440" />
</p>

## Contas individuais e familiares

Cada pessoa tem um **espaço Pessoal**, privado, criado no cadastro. Ela também pode criar ou entrar em **espaços de Família**. Todo dado financeiro (contas, cartões, lançamentos, orçamentos, metas e categorias) pertence a um espaço. O seletor no topo da barra lateral alterna entre eles.

| Ação | Host | Membro |
| --- | :---: | :---: |
| Ver todos os dados da família | ✅ | ✅ |
| Filtrar por membro (despesas, receitas, contas, cartões, metas e relatórios) | qualquer membro | só ele mesmo |
| Baixar relatório (PDF/CSV) de um membro | qualquer membro | só ele mesmo |
| Registrar despesas, receitas, contas, cartões, metas e limites | ✅ | ✅ |
| Editar ou excluir o que **ele mesmo** criou | ✅ | ✅ |
| Editar ou excluir o que **outros** criaram | ✅ | — |
| Editar e excluir categorias | ✅ | — |
| Convidar (gerar, renovar ou desativar o código) e remover membros | ✅ | — |
| Transferir o papel de host | ✅ | — |
| Renomear ou excluir a família | ✅ | — |
| Sair da família | depois de transferir o host | ✅ |

Para convidar alguém, o host compartilha o código (ex.: `SOUZ-AFAM`) ou o link `/convite/CÓDIGO`. Quem não tem conta pode se cadastrar já com o código e cai direto no espaço da família. Em lançamentos da família é possível indicar **de quem** é o gasto ou a receita, e isso alimenta os relatórios por membro.

**Avisos.** Ao criar ou editar uma conta, cartão, despesa, receita, meta, categoria ou limite, e ao criar a conta no cadastro, aparece um aviso rápido ("Despesa criada.") que some sozinho.

**Pagamento parcial.** Em um lançamento a pagar (ou a receber), **Pagar uma parte** divide o valor: a parte paga vira um lançamento pago, com o selo **Parcial**, e o original fica só com o que falta, mostrando quanto já foi pago. O total do mês não muda. Excluir a parte devolve o valor ao original. Nos gastos fixos, o valor do mês continua cheio, com "já pago" e "falta".

**Filtro por membro.** Na família, o seletor **Ver** no topo de Despesas, Receitas, Contas, Cartões, Patrimônio, Metas e Relatórios alterna entre **Família toda** e um membro. O host escolhe qualquer membro; os outros só veem **Família toda** ou **Só eu**. O que conta para cada membro:

- **Despesas e receitas:** o responsável do lançamento.
- **Contas:** o **Titular** da conta (campo no cadastro da conta). Contas sem titular são **da família** e só aparecem em Família toda.
- **Cartões:** o titular do cartão.
- **Metas:** o **Responsável** da meta. Metas sem responsável são da família.
- **Patrimônio:** as contas de que ele é titular e os bens de que ele é **Dono**. Bens sem dono são da família.
- **Relatórios:** os números do membro; no lugar do patrimônio, o saldo das contas de que ele é titular. O PDF e o CSV baixados seguem o mesmo filtro.

<p align="center">
  <img src="docs/familia-escuro.webp" alt="Gestão familiar" width="900" />
</p>

## Stack

- **Next.js 16** (App Router, Server Components, Server Actions e `proxy.ts`) com **React 19** e **TypeScript**
- **Tailwind CSS 4** com tokens de design para o tema claro e o escuro
- **Prisma 7** com **PostgreSQL** (`@prisma/adapter-pg`), pronto para **Neon**
- Autenticação própria: senha com **bcrypt** e sessão em **JWT** (`jose`) num cookie `httpOnly`
- **Zod** para validar os formulários, **Recharts** para os gráficos e **lucide** para os ícones
- **Vitest** para os testes unitários
- Publicação na **Vercel** (as migrações do banco rodam automaticamente a cada deploy)

## Publicar na internet (Vercel + Neon)

É o jeito recomendado de usar o Prospéra System: cada membro da família acessa pelo próprio celular, de qualquer lugar. Os dois serviços têm plano gratuito e tudo pode ser feito pelo navegador, inclusive no celular.

1. Crie uma conta na [Vercel](https://vercel.com) entrando com o GitHub e importe este repositório (**Add New → Project**).
2. Antes de publicar, em **Environment Variables**, adicione `SESSION_SECRET` com um texto aleatório de pelo menos 32 caracteres (um gerador de senhas serve).
3. No projeto da Vercel, abra **Storage** e conecte um banco **Neon**. A integração cria sozinha as variáveis `DATABASE_URL` e `DATABASE_URL_UNPOOLED`. Escolha a região do banco perto da região das funções da Vercel (por padrão, Washington, D.C., EUA).
4. Publique (ou use **Redeploy** se a primeira tentativa foi antes de conectar o banco). O `vercel.json` roda `prisma migrate deploy` antes do build, então as tabelas são criadas e atualizadas sozinhas.
5. Abra o endereço do app, crie sua conta e, em **Família**, crie a família e envie o link de convite para os outros membros.

Em produção, **não** rode o seed: ele cria as contas de demonstração, com senha pública.

## Vender o Premium (Stripe)

O Prospéra System já vem pronto para cobrar uma assinatura **Premium por pessoa**, que inclui criar a família e convidar membros (que não pagam nada):

| | Grátis | Premium |
|---|---|---|
| Lançamentos, faturas e orçamento | ✓ sem limite | ✓ sem limite |
| Contas ativas (arquivadas não contam) | até 2 | ilimitadas |
| Cartões de crédito | 1 | ilimitados |
| Metas | 1 | ilimitadas |
| Relatórios | últimos 3 meses | completos |
| Exportação em PDF e CSV | — | ✓ |
| Gastos e receitas fixos, financiamentos | — | ✓ |
| Criar família e convidar membros | — | ✓ ilimitados |
| Preço | R$ 0 | R$ 27,90/mês ou R$ 279,00/ano |

- **O Premium é de cada pessoa** e é assinado na página **Plano**, sem precisar de família. A assinatura fica guardada no espaço Pessoal de quem assina. Só quem tem o Premium cria famílias, e uma família é Premium quando o host dela tem o Premium: os membros usam sem limites e sem pagar, inclusive no próprio espaço Pessoal. Se o papel de host mudar de pessoa, a família passa a depender do Premium do novo host.
- **Os limites do Grátis somam todos os espaços da pessoa** (o Pessoal e as famílias sem Premium de que ela é host).
- **O que passar do limite fica bloqueado, não é apagado:** os itens mais antigos continuam liberados e os demais ficam só para consulta (sem editar nem lançar), até a pessoa assinar ou arquivar/excluir o excesso. Os valores ficam em `FREE_LIMITS`, em `src/lib/billing/plans.ts`, e as regras em `src/lib/limits.ts`.

- **Cartão de crédito, Apple Pay e Google Pay:** assinatura que renova sozinha (mensal ou anual). O host troca o cartão, muda o plano e cancela em **Plano → Gerenciar assinatura** (portal da Stripe).
- **Pix:** paga 1 mês ou 1 ano de uma vez, sem renovação automática. Um novo Pix soma tempo ao que ainda resta. Quem pagou com Pix e depois assina com cartão só começa a ser cobrado quando o período pago acaba.
- **Quando o Premium acaba**, nada é apagado: o host continua usando as famílias que criou (mas não cria novas), os outros membros ficam bloqueados e os convites param até a renovação. Todos voltam aos limites do Grátis. Os gastos e receitas fixos e os financiamentos ficam pausados e voltam a ser lançados (inclusive os meses pausados) quando a pessoa assina de novo. As assinaturas no cartão continuam no Grátis.
- **Enquanto `STRIPE_SECRET_KEY` não estiver configurada, a cobrança fica desligada** e tudo continua liberado, sem limites.

### Antes de começar

- **Conta na Stripe Brasil**, com CPF (pessoa física) ou CNPJ (MEI/empresa) e uma conta corrente no mesmo CPF ou CNPJ para receber os repasses.
- **Vercel Pro**: o plano gratuito (Hobby) da Vercel é só para uso pessoal e não comercial.
- Vale conversar com um contador sobre a emissão de notas e os impostos.

### Configurar (comece no modo de teste)

1. No painel da Stripe, ative o **modo de teste**, abra **Desenvolvedores → Chaves de API** e copie a **chave secreta** (`sk_test_...`).
2. Na Vercel, em **Settings → Environment Variables**, crie `STRIPE_SECRET_KEY` com essa chave (marque como *Sensitive*).
3. Na Stripe, em **Desenvolvedores → Webhooks → Adicionar destino**, use o endereço `https://SEU-SITE/api/stripe/webhook` e selecione os eventos:
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused` e `customer.subscription.resumed`.
4. Copie o **segredo de assinatura** do webhook (`whsec_...`) para a variável `STRIPE_WEBHOOK_SECRET` na Vercel.
5. Na Stripe, em **Configurações → Formas de pagamento**, ative **Cartões**, **Apple Pay**, **Google Pay** e **Pix**.
6. Na Vercel, faça um **Redeploy** para as variáveis valerem.
7. Teste: abra **Plano** e assine com o cartão de teste `4242 4242 4242 4242` (qualquer validade futura e qualquer CVC). Depois crie a família em **Família**.

O produto, os preços e a configuração do portal são criados automaticamente na Stripe na primeira compra. Para mudar o preço, altere `src/lib/billing/plans.ts`: os novos clientes pagam o novo valor, e quem já assina continua no preço antigo.

Para **vender de verdade**, conclua a ativação da conta na Stripe, repita os passos 1 a 6 no modo de produção (chave `sk_live_...` e um novo webhook) e faça um novo deploy. O que foi assinado ou pago no modo de teste não vale em produção: cada pessoa começa do zero na primeira compra real.

**Trocar de conta da Stripe:** na conta nova, siga os passos 1 a 5 (chave secreta, webhook, segredo do webhook e formas de pagamento), troque `STRIPE_SECRET_KEY` e `STRIPE_WEBHOOK_SECRET` na Vercel e faça o **Redeploy**. Na conta antiga, apague o webhook do site. O produto, os preços e o portal são criados sozinhos na conta nova; cupons e códigos promocionais precisam ser criados de novo. Assinaturas não passam de uma conta para a outra: se alguém tinha cliente na conta antiga, o app percebe isso na próxima compra (ou em **Gerenciar assinatura**) e a pessoa começa do zero na conta nova.

**Famílias que já existem** ficam sem Premium quando a cobrança é ligada, até o host assinar. Para deixar você mesmo (ou alguém) com o Premium sem custo, crie na Stripe um **cupom de 100% com duração "para sempre"** e um **código promocional**, e use o código no checkout. Nesse caso o cartão nem é pedido.

## Rodar no computador

Pré-requisitos: **Node.js 20.19+** (recomendado o 22 LTS) e um **PostgreSQL**. O jeito mais simples de ter o banco é com Docker:

```bash
docker run -d --name prospera-system-db -e POSTGRES_PASSWORD=postgres -p 5432:5432 postgres:17
```

Também dá para usar um banco gratuito do Neon: basta colocar a URL dele no `DATABASE_URL` do `.env`.

```bash
npm install                 # instala dependências e gera o cliente Prisma
cp .env.example .env        # configurações locais (já apontam para o Postgres do Docker)
npm run setup               # cria as tabelas e carrega os dados de demonstração
npm run dev                 # http://localhost:3000
```

Para começar com o banco vazio, troque `npm run setup` por `npm run db:deploy`.

### Contas de demonstração

O seed cria a **Família Souza** com 6 meses de histórico, relativo à data em que for executado. Todos usam a senha `demo1234`.

| Pessoa | E-mail | Papel |
| --- | --- | --- |
| Ana Souza | `ana@prosperasystem.app` | host da família |
| Carlos Souza | `carlos@prosperasystem.app` | membro |
| Júlia Souza | `julia@prosperasystem.app` | membro |

Código de convite da família: `SOUZ-AFAM`. Rodar o seed de novo recria apenas os dados de demonstração.

### Scripts

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` / `npm start` | Build e servidor de produção |
| `npm test` | Testes unitários (Vitest) |
| `npm run lint` | ESLint |
| `npm run typecheck` | Verificação de tipos (gera os tipos de rota antes) |
| `npm run db:deploy` | Aplica as migrações pendentes (mantém os dados) |
| `npm run db:migrate` | Cria uma nova migração a partir do `schema.prisma` |
| `npm run db:seed` | Recarrega os dados de demonstração |
| `npm run db:reset` | Apaga o banco, reaplica as migrações e roda o seed |
| `npm run db:studio` | Abre o Prisma Studio |

## Regras de negócio

- **Valores** são guardados em centavos (inteiros) e exibidos em reais (`R$ 1.234,56`). Os campos aceitam `1.234,56`, `1234,56` ou `1234.56`.
- **Saldo da conta** = saldo inicial + receitas recebidas − despesas pagas ± transferências − pagamentos de fatura. Lançamentos "a pagar" e "a receber" não alteram o saldo até serem marcados como pagos.
- **Patrimônio líquido** = saldo de todas as contas (inclusive investimentos) − limite usado nos cartões.
- **Patrimônio** (página) = saldo das contas ativas (e das arquivadas que ainda têm saldo) + valor dos bens e itens de valor. Dívidas não são descontadas. Um financiamento vira bem quando as parcelas pagas (as do cadastro + as marcadas como pagas no app) chegam ao total; o valor é o do bem informado no financiamento (sem ele, o total pago) e pode ser editado. **Remover do patrimônio** (bem vendido, doado ou perdido) apaga o item; se ele veio de um financiamento, fica só marcado como removido para não voltar sozinho.
- **Faturas** são identificadas pelo mês de vencimento. Compras feitas a partir do dia de fechamento entram na fatura seguinte. Se o vencimento cai antes do fechamento no calendário (ex.: fecha dia 25, vence dia 5), a fatura vence no mês seguinte ao fechamento. Dias inexistentes no mês, como 31 em fevereiro, viram o último dia.
- **Parcelamentos** dividem o valor em N parcelas inteiras (os centavos que sobram vão para a 1ª), uma por fatura. Cada parcela pode ser editada separadamente, e dá para excluir uma parcela ou a compra inteira.
- **Pix parcelado** divide o valor do mesmo jeito, mas cada parcela é uma despesa da conta. A 1ª vence na data escolhida (padrão: um mês depois da compra, nunca antes dela) e as outras no mesmo dia dos meses seguintes (dia 31 vira o último dia dos meses mais curtos). As parcelas que vencem até hoje entram como pagas; as outras ficam "a pagar" até serem marcadas como pagas.
- **Limite usado** do cartão = todas as compras ainda não pagas, incluindo as parcelas futuras.
- O mês e a data de hoje seguem o fuso `America/Sao_Paulo`. Para mudar, defina `APP_TIMEZONE` nas variáveis de ambiente.

## Instalar o app

O botão **Instalar o app** (barra lateral, Configurações e página inicial) muda conforme o aparelho:

- **Android:** instala pelo navegador (PWA); se o navegador não oferecer, mostra o passo a passo (menu ⋮ → Instalar app).
- **iPhone e iPad:** mostra o passo a passo do Safari (Compartilhar → Adicionar à Tela de Início).
- **Windows, Mac e Linux:** baixa o instalador certo (no Mac, detecta Apple Silicon ou Intel quando o navegador informa) e mostra os próximos passos. A página **/baixar** lista todas as versões.

A instalação pelo navegador fica só no celular: o manifesto (`public/manifest.webmanifest`) só é ligado em Android e iPhone pelo script em `src/lib/pwa.ts`, e o service worker (`public/sw.js`, página "sem internet" em `public/offline.html`) só é registrado no celular. O service worker não guarda dados financeiros no aparelho.

## App para computador (.exe, .dmg e .deb)

Os instaladores ficam na página **/baixar** do site: Windows (`.exe`), Mac (`.dmg`, um para Apple Silicon e outro para Intel) e Linux (`.deb` para Ubuntu, Debian e Mint, e `AppImage` para as outras distribuições). O app fica na pasta `desktop/` e é feito com Electron: uma janela própria que abre o site, com menus em português, links externos abrindo no navegador, página "Sem conexão" e tamanho da janela lembrado. Como ele abre o site, cada deploy já vale no app; só é preciso gerar instaladores novos quando algo em `desktop/` muda.

- **Como os instaladores são gerados:** o workflow `.github/workflows/desktop.yml` roda no GitHub Actions sempre que algo em `desktop/` muda. Ele monta o `.exe` (Windows), os `.dmg` (Mac) e o `.deb` e o `AppImage` (Linux) e cada sistema publica o seu arquivo no GitHub Releases assim que fica pronto (se faltar máquina para um deles, os outros saem mesmo assim), com a tag `desktop-v<versão>` e nomes de arquivo fixos. O site lê a versão mais nova sozinho (atualiza a cada 15 minutos).
- **Nova versão:** aumente `version` em `desktop/package.json` e faça o push. Também dá para rodar o workflow manualmente em **Actions → App de computador → Run workflow**.
- **Endereço do site:** fica em `desktop/config.json`. Se o domínio mudar, atualize esse arquivo e faça o push.
- **Testar no computador:** `cd desktop && npm install && npm start`; com `PROSPERA_URL=http://localhost:3000 npm start` o app abre o servidor local.
- **Assinatura digital:** os instaladores ainda não são assinados, então na primeira abertura o Windows mostra "O Windows protegeu o computador" e o Mac pede confirmação em Ajustes do Sistema → Privacidade e Segurança. A página /baixar explica o passo a passo. Para tirar os avisos é preciso um certificado de assinatura para Windows e a conta de desenvolvedor da Apple (US$ 99/ano); com eles, basta configurar os segredos do electron-builder (`CSC_LINK`, `CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`) no GitHub e remover `identity: "-"` da configuração do Mac.

## Estrutura

```
prisma/
  schema.prisma        modelos: User, Space, Membership, Account, CreditCard,
                       Category, Transaction, InvoicePayment, Budget, Goal…
  migrations/          migrações do PostgreSQL
  seed.ts              dados de demonstração (Família Souza)
src/
  proxy.ts             proteção de rotas (redireciona quem não está logado)
  actions/             Server Actions (validação com Zod + checagem de permissão)
  app/
    (auth)/            entrar e cadastro
    (app)/             dashboard, despesas, receitas, planejamento, contas,
                       cartoes, metas, relatorios, familia, configuracoes
    (legal)/           termos de uso, política de privacidade e de cookies
    convite/[code]     página pública de convite
    api/exportar       exportação CSV
    api/relatorio      relatório em PDF (gerado em src/lib/report)
    api/stripe/webhook webhook da Stripe (pagamentos e assinaturas)
  components/          UI (botões, campos, modais), gráficos e formulários
  lib/                 dinheiro, datas e faturas, consultas financeiras, sessão, banco
  lib/billing/         planos e preços, regras de acesso Premium e integração com a Stripe
desktop/               app de computador (Electron): instaladores .exe, .dmg, .deb e AppImage
docs/                  capturas de tela
vercel.json            build da Vercel (aplica as migrações antes do next build)
```

## Privacidade (LGPD)

- **Termos de uso** em `/termos`, **Política de privacidade** em `/privacidade` e **Política de cookies** em `/cookies`, com links no rodapé de todas as páginas e no cadastro. Os termos cobrem a assinatura, o cancelamento e o direito de arrependimento de 7 dias (art. 49 do CDC).
- O app usa só dois cookies, ambos essenciais (`fm_session` e `fm_space`), e nenhum rastreador. Por isso não exibe banner de consentimento.
- Cada pessoa pode **excluir a própria conta** em Configurações (com confirmação de senha). O espaço Pessoal e as famílias em que ela é o único membro são apagados. Quem é host de uma família com outros membros precisa transferir o papel de host antes.
- O e-mail de contato exibido nas políticas fica em `src/lib/site.ts` e pode ser trocado pela variável de ambiente `CONTACT_EMAIL`.

## Segurança

- Em produção, o app se recusa a funcionar sem um `SESSION_SECRET` de pelo menos 32 caracteres, e também com o valor de exemplo do `.env.example`.
- Os cookies de sessão são `httpOnly`, `sameSite=lax` e `secure` em produção. As senhas são guardadas apenas como hash bcrypt.
- Cada consulta é filtrada pelo espaço (pessoal ou família) do usuário logado, e as ações conferem as permissões de host e membro no servidor.
- O webhook da Stripe só aceita eventos com assinatura válida (`STRIPE_WEBHOOK_SECRET`). O pagamento acontece na página da Stripe: o app nunca recebe dados de cartão. Cada pagamento com Pix é registrado uma única vez, mesmo que o aviso chegue repetido.

## Logo

A marca une um **telhado**, que representa o lar e a família, a **três barras crescentes**, que representam o dinheiro que cresce e também os membros da família. Os arquivos estão em `public/logo-mark.svg`, `public/logo.svg` (com o nome) e `src/app/icon.svg` (favicon).
