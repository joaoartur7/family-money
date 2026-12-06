<p align="center">
  <img src="public/logo-mark.svg" width="72" height="72" alt="Family Money" />
</p>

<h1 align="center">Family Money</h1>

<p align="center">
  Uma plataforma financeira completa, com contas individuais e familiares.
</p>

<p align="center">
  <img src="docs/dashboard.webp" alt="Dashboard do Family Money" width="900" />
</p>

---

## Funcionalidades

| Módulo | O que faz |
| --- | --- |
| **Dashboard** | Saldo em contas, receitas e despesas do mês (com variação contra o mês anterior), patrimônio líquido, fluxo de caixa de 6 meses, gastos por categoria, últimas movimentações, próximos vencimentos, orçamento e metas. |
| **Despesas** | Registro e categorização de gastos, pagos com conta ou cartão, com status pago/a pagar, filtros (categoria, conta/cartão, membro, status, busca) e resumo por categoria. |
| **Receitas** | Salários, rendimentos, freelas e outras entradas, com recebido/a receber. |
| **Planejamento** | Orçamento mensal com limite por categoria, alertas de atenção (≥ 80%) e estouro, "copiar mês anterior" e lista de gastos sem limite. |
| **Contas** | Conta corrente, poupança, investimentos, carteira e outras; saldo calculado a partir dos lançamentos, transferências entre contas e arquivamento. |
| **Cartões** | Limite, limite disponível, dia de fechamento e de vencimento, faturas mês a mês (aberta, fechada, vencida, paga), compras parceladas em até 48x e pagamento de fatura. |
| **Metas** | Reserva de emergência, viagens, compras e outras; aportes e resgates, prazo, quanto guardar por mês e histórico. |
| **Família** | Espaço compartilhado com um **host** e **membros**, convite por código ou link, troca de host, remoção de membros e gastos por pessoa. |
| **Relatórios** | Receitas x despesas, evolução do patrimônio, despesas por categoria, receitas por origem, gastos por membro, histórico mensal em tabela, maiores despesas e exportação em CSV. |
| **Visual** | Interface moderna e minimalista, tema claro/escuro/sistema e layout responsivo (celular, tablet e desktop). |

<p align="center">
  <img src="docs/cartoes.webp" alt="Cartões de crédito" width="440" />
  <img src="docs/relatorios-escuro.webp" alt="Relatórios no tema escuro" width="440" />
</p>

## Contas individuais e familiares

Cada pessoa tem um **espaço Pessoal**, privado, criado no cadastro. Ela também pode criar ou entrar em **espaços de Família**. Todo dado financeiro (contas, cartões, lançamentos, orçamentos, metas e categorias) pertence a um espaço. O seletor no topo da barra lateral alterna entre eles.

| Ação | Host | Membro |
| --- | :---: | :---: |
| Ver todos os dados da família | ✅ | ✅ |
| Registrar despesas, receitas, contas, cartões, metas e limites | ✅ | ✅ |
| Editar ou excluir o que **ele mesmo** criou | ✅ | ✅ |
| Editar ou excluir o que **outros** criaram | ✅ | — |
| Editar e excluir categorias | ✅ | — |
| Convidar (gerar, renovar ou desativar o código) e remover membros | ✅ | — |
| Transferir o papel de host | ✅ | — |
| Renomear ou excluir a família | ✅ | — |
| Sair da família | depois de transferir o host | ✅ |

Para convidar alguém, o host compartilha o código (ex.: `SOUZ-AFAM`) ou o link `/convite/CÓDIGO`. Quem não tem conta pode se cadastrar já com o código e cai direto no espaço da família. Em lançamentos da família é possível indicar **de quem** é o gasto ou a receita, e isso alimenta os relatórios por membro.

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

É o jeito recomendado de usar o Family Money: cada membro da família acessa pelo próprio celular, de qualquer lugar. Os dois serviços têm plano gratuito e tudo pode ser feito pelo navegador, inclusive no celular.

1. Crie uma conta na [Vercel](https://vercel.com) entrando com o GitHub e importe este repositório (**Add New → Project**).
2. Antes de publicar, em **Environment Variables**, adicione `SESSION_SECRET` com um texto aleatório de pelo menos 32 caracteres (um gerador de senhas serve).
3. No projeto da Vercel, abra **Storage** e conecte um banco **Neon**. A integração cria sozinha as variáveis `DATABASE_URL` e `DATABASE_URL_UNPOOLED`. Escolha a região do banco perto da região das funções da Vercel (por padrão, Washington, D.C., EUA).
4. Publique (ou use **Redeploy** se a primeira tentativa foi antes de conectar o banco). O `vercel.json` roda `prisma migrate deploy` antes do build, então as tabelas são criadas e atualizadas sozinhas.
5. Abra o endereço do app, crie sua conta e, em **Família**, crie a família e envie o link de convite para os outros membros.

Em produção, **não** rode o seed: ele cria as contas de demonstração, com senha pública.

## Rodar no computador

Pré-requisitos: **Node.js 20.19+** (recomendado o 22 LTS) e um **PostgreSQL**. O jeito mais simples de ter o banco é com Docker:

```bash
docker run -d --name family-money-db -e POSTGRES_PASSWORD=postgres -p 5432:5432 postgres:17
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
| Ana Souza | `ana@familymoney.app` | host da família |
| Carlos Souza | `carlos@familymoney.app` | membro |
| Júlia Souza | `julia@familymoney.app` | membro |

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
- **Faturas** são identificadas pelo mês de vencimento. Compras feitas a partir do dia de fechamento entram na fatura seguinte. Se o vencimento cai antes do fechamento no calendário (ex.: fecha dia 25, vence dia 5), a fatura vence no mês seguinte ao fechamento. Dias inexistentes no mês, como 31 em fevereiro, viram o último dia.
- **Parcelamentos** dividem o valor em N parcelas inteiras (os centavos que sobram vão para a 1ª), uma por fatura. Cada parcela pode ser editada separadamente, e dá para excluir uma parcela ou a compra inteira.
- **Limite usado** do cartão = todas as compras ainda não pagas, incluindo as parcelas futuras.
- O mês e a data de hoje seguem o fuso `America/Sao_Paulo`. Para mudar, defina `APP_TIMEZONE` nas variáveis de ambiente.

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
    convite/[code]     página pública de convite
    api/exportar       exportação CSV
  components/          UI (botões, campos, modais), gráficos e formulários
  lib/                 dinheiro, datas e faturas, consultas financeiras, sessão, banco
docs/                  capturas de tela
vercel.json            build da Vercel (aplica as migrações antes do next build)
```

## Privacidade (LGPD)

- **Política de privacidade** em `/privacidade` e **Política de cookies** em `/cookies`, com links no rodapé de todas as páginas e no cadastro.
- O app usa só dois cookies, ambos essenciais (`fm_session` e `fm_space`), e nenhum rastreador. Por isso não exibe banner de consentimento.
- Cada pessoa pode **excluir a própria conta** em Configurações (com confirmação de senha). O espaço Pessoal e as famílias em que ela é o único membro são apagados. Quem é host de uma família com outros membros precisa transferir o papel de host antes.
- O e-mail de contato exibido nas políticas fica em `src/lib/site.ts` e pode ser trocado pela variável de ambiente `CONTACT_EMAIL`.

## Segurança

- Em produção, o app se recusa a funcionar sem um `SESSION_SECRET` de pelo menos 32 caracteres, e também com o valor de exemplo do `.env.example`.
- Os cookies de sessão são `httpOnly`, `sameSite=lax` e `secure` em produção. As senhas são guardadas apenas como hash bcrypt.
- Cada consulta é filtrada pelo espaço (pessoal ou família) do usuário logado, e as ações conferem as permissões de host e membro no servidor.

## Logo

A marca une um **telhado**, que representa o lar e a família, a **três barras crescentes**, que representam o dinheiro que cresce e também os membros da família. Os arquivos estão em `public/logo-mark.svg`, `public/logo.svg` (com o nome) e `src/app/icon.svg` (favicon).
