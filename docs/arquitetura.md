# Arquitetura

## Stack

| Camada | Tecnologia |
|---|---|
| Frontend | React 19 + Vite, React Router, Axios, CSS Modules, Lucide (ícones) |
| Backend | Node.js + Express 5, Sequelize 6, Zod, JWT, bcrypt, Helmet, express-rate-limit |
| Banco | PostgreSQL, com migrations e seeders do Sequelize CLI |
| Testes | Jest + Supertest |
| Publicação (Parte 4) | Frontend no Netlify, API e PostgreSQL no Render |

## Organização das pastas

O código é organizado **por funcionalidade**: cada parte do sistema tem sua pasta, e os arquivos dela ficam juntos (o JS e o CSS de uma tela, ou a rota, o controller, o service e o validator de um módulo).

```
myfinance/
├── backend/
│   ├── src/
│   │   ├── config/            # variáveis de ambiente e conexão com o banco
│   │   ├── database/
│   │   │   ├── migrations/    # versionamento da estrutura do banco
│   │   │   ├── seeders/       # categorias padrão e administrador
│   │   │   └── index.js       # instancia o Sequelize e carrega os models
│   │   ├── middlewares/       # autenticação, validação, rate limit, IDs e erros
│   │   ├── modules/
│   │   │   ├── auth/          # auth.routes · auth.controller · auth.service · auth.validator · auth.token
│   │   │   ├── users/         # users.model + perfil e troca de senha
│   │   │   ├── accounts/      # contas, saldo e histórico
│   │   │   ├── categories/    # categorias padrão e personalizadas
│   │   │   ├── transactions/  # receitas, despesas, pagar, receber, cancelar
│   │   │   └── movements/     # movements.model (o que de fato mexe no saldo)
│   │   ├── validators/        # peças de validação reutilizadas (valor, data, UUID)
│   │   ├── utils/             # AppError, dinheiro em centavos, datas, posse do registro
│   │   ├── routes.js          # junta as rotas dos módulos em /api
│   │   ├── app.js             # configuração do Express
│   │   └── server.js          # sobe o servidor
│   └── tests/                 # testes das regras de negócio, da API e do banco
├── frontend/
│   └── src/
│       ├── components/        # Button · TextField · Modal · Money · StatusTag · ... (cada um com seu .module.css)
│       ├── contexts/auth/     # sessão do usuário
│       ├── hooks/             # useResource (carregar dados da API) · useCountUp
│       ├── layouts/           # AppLayout (menu lateral) · AuthLayout (login e cadastro)
│       ├── pages/             # home · login · register · dashboard · accounts · transactions · categories · profile
│       ├── routes/            # rotas públicas e privadas
│       ├── services/          # api (Axios) · accounts · categories · transactions · users
│       ├── styles/            # tokens do design system e estilos globais
│       └── utils/             # validação e formatação
└── docs/                      # esta documentação
```

### Responsabilidade de cada camada do backend

| Camada | Faz | Não faz |
|---|---|---|
| **Routes** | Liga URL + método aos middlewares e ao controller | Regra de negócio |
| **Validator** | Define o formato dos dados de entrada (Zod) | Consultar o banco |
| **Controller** | Recebe a requisição e devolve a resposta HTTP | Regra de negócio |
| **Service** | Regras de negócio e transações | Conhecer `req` e `res` |
| **Model** | Representa a tabela e suas associações | Regra de negócio |

## Fluxo de autenticação

```mermaid
sequenceDiagram
    actor P as Pessoa
    participant F as Frontend (React)
    participant A as API (Express)
    participant DB as PostgreSQL

    P->>F: Preenche e-mail e senha
    F->>A: POST /api/auth/login
    A->>A: Rate limit + validação (Zod)
    A->>DB: Busca usuário pelo e-mail
    DB-->>A: Usuário com password_hash
    A->>A: bcrypt.compare + status ativo? (RN007)
    A-->>F: { token, user }
    F->>F: Guarda o token e abre o painel

    Note over F,A: Nas próximas requisições
    F->>A: GET /api/... com Authorization: Bearer token
    A->>A: auth.middleware verifica o JWT (RN004)
    A->>DB: Carrega o usuário do token
    A->>A: Conta ativa? Senão 403 (RN007)
    A-->>F: Dados apenas desse usuário (RN006)
```

## Fluxo de um pagamento

```mermaid
sequenceDiagram
    participant F as Frontend
    participant A as API
    participant DB as PostgreSQL

    F->>A: PATCH /api/transactions/:id/pay { paymentDate, accountId }
    A->>DB: BEGIN
    A->>DB: SELECT lançamento ... FOR UPDATE
    A->>A: É despesa? Está pendente? Conta ativa?
    A->>DB: UPDATE status = paid, payment_date (RN036)
    A->>DB: INSERT movimentação de saída (RN035)
    A->>DB: COMMIT
    A-->>F: Lançamento pago
    Note over A,DB: Se qualquer passo falhar, nada é gravado (ROLLBACK)
```

O `FOR UPDATE` trava o lançamento durante a operação: dois cliques ao mesmo tempo em "Pagar" geram uma só saída. O índice único `(transaction_id, type)` da tabela de movimentações é a segunda barreira (RN039).

## Endpoints

Todas as rotas, menos `/health` e as de `/auth/register` e `/auth/login`, exigem `Authorization: Bearer <token>`.

### Autenticação e perfil

| Método | Endpoint | Descrição |
|---|---|---|
| GET | `/api/health` | Verifica se a API está no ar e se o banco responde |
| POST | `/api/auth/register` | Cria a conta. Com e-mail configurado, responde 202 e manda o link de confirmação; sem, já devolve o token |
| POST | `/api/auth/verify-email` | Confirma o cadastro pelo token do link e devolve a sessão |
| POST | `/api/auth/resend-verification` | Reenvia o link de confirmação |
| POST | `/api/auth/forgot-password` | Envia o link para criar uma senha nova |
| POST | `/api/auth/reset-password` | Troca a senha pelo token do link e devolve a sessão |
| POST | `/api/auth/login` | Entra e devolve o token |
| GET | `/api/auth/me` | Dados do usuário autenticado |
| GET | `/api/users/profile` | Consultar perfil |
| PUT | `/api/users/profile` | Atualizar nome, telefone, nascimento e o lembrete por e-mail |
| PUT | `/api/users/password` | Trocar a senha (confere a atual) |
| PUT | `/api/users/email` | Trocar o e-mail (pede a senha). Com envio de e-mail ligado, responde 202 e só troca depois do link mandado ao endereço novo |
| GET | `/api/users/export` | Baixar todos os próprios dados em JSON (LGPD) |
| DELETE | `/api/users/account` | Excluir a conta e todos os dados numa única transação (pede a senha; admin não se exclui) |

### Contas

| Método | Endpoint | Descrição |
|---|---|---|
| GET | `/api/accounts?status=` | Listar contas com o saldo de cada uma e o saldo total das ativas |
| POST | `/api/accounts` | Criar conta |
| GET | `/api/accounts/:id` | Consultar conta |
| PUT | `/api/accounts/:id` | Atualizar (inclusive reativar com `status: active`) |
| DELETE | `/api/accounts/:id` | Excluir; se tiver histórico, desativa (RN016) |
| GET | `/api/accounts/:id/balance` | Saldo atual |
| GET | `/api/accounts/:id/movements` | Histórico de movimentações |

### Categorias

| Método | Endpoint | Descrição |
|---|---|---|
| GET | `/api/categories?type=&status=` | Categorias padrão + as do usuário, com quantos lançamentos usam cada uma |
| POST | `/api/categories` | Criar categoria |
| PUT | `/api/categories/:id` | Atualizar (só as do usuário) |
| DELETE | `/api/categories/:id` | Excluir; se estiver em uso, desativa (RN021) |

### Receitas e despesas

| Método | Endpoint | Descrição |
|---|---|---|
| GET | `/api/transactions` | Listar com filtros combinados, paginação e resumo |
| POST | `/api/transactions` | Criar (pode já nascer pago, com `settled: true`) |
| GET | `/api/transactions/:id` | Consultar |
| PUT | `/api/transactions/:id` | Atualizar |
| PATCH | `/api/transactions/:id/pay` | Pagar despesa |
| PATCH | `/api/transactions/:id/receive` | Receber receita |
| PATCH | `/api/transactions/:id/cancel` | Cancelar (estorna se já foi efetivado) |
| DELETE | `/api/transactions/:id` | Excluir; se já mexeu no saldo, cancela e estorna |

### Dashboard

Todos aceitam `month` e `year` (padrão: mês atual). Os de série aceitam `months` (quantos meses para trás).

| Método | Endpoint | Descrição |
|---|---|---|
| GET | `/api/dashboard/summary` | Saldo total, receitas e despesas do mês (realizado e previsto), resultado e contas vencidas |
| GET | `/api/dashboard/monthly-comparison` | Receitas x despesas mês a mês (gráficos 1 e 4) |
| GET | `/api/dashboard/expenses-by-category` | Despesas pagas do mês por categoria, com percentual (gráfico 2) |
| GET | `/api/dashboard/cash-flow` | Saldo total no fim de cada mês (gráfico 3) |
| GET | `/api/dashboard/recent-transactions` | Últimas movimentações |
| GET | `/api/dashboard/upcoming` | Próximas contas a vencer, começando pelas vencidas |

### Transferências

| Método | Endpoint | Descrição |
|---|---|---|
| GET | `/api/transfers` | Lista, com filtros `accountId`, `from`, `to`, `status` e paginação |
| POST | `/api/transfers` | Cria: saída na origem e entrada no destino na mesma transação do banco (RN058–RN061) |
| GET | `/api/transfers/:id` | Consulta uma transferência |
| DELETE | `/api/transfers/:id` | Cancela: gera as duas movimentações de estorno, sem apagar o histórico |

As movimentações de uma transferência têm `transfer_id` e não têm `transaction_id`, por isso não entram em receitas, despesas nem no resultado do mês (RN062). Elas mudam só o saldo das duas contas.

### Metas

| Método | Endpoint | Descrição |
|---|---|---|
| GET | `/api/goals` | Lista com valor guardado, quanto falta, percentual e quanto guardar por mês até o prazo |
| POST | `/api/goals` | Cria meta |
| GET | `/api/goals/:id` | Consulta meta |
| PUT | `/api/goals/:id` | Atualiza (também reativa uma meta arquivada) |
| DELETE | `/api/goals/:id` | Arquiva |
| POST | `/api/goals/:id/contributions` | Aporte ou retirada (a retirada não pode passar do valor guardado) |
| GET | `/api/goals/:id/history` | Histórico de aportes e retiradas (RN068) |

O status muda sozinho: ao chegar no valor desejado a meta vira `completed`, e uma retirada que deixa abaixo dele volta para `active` (RN067). O percentual para a barra é limitado a 100% (RN065).

### Orçamentos

| Método | Endpoint | Descrição |
|---|---|---|
| GET | `/api/budgets` | Lista os orçamentos, do mais recente ao mais antigo, com totais (RN074) |
| POST | `/api/budgets` | Cria o orçamento de um mês com os limites por categoria de despesa |
| GET | `/api/budgets/:id` | Consulta |
| PUT | `/api/budgets/:id` | Substitui os limites |
| DELETE | `/api/budgets/:id` | Exclui o orçamento (os lançamentos não mudam) |
| GET | `/api/budgets/:id/progress` | Gasto, disponível, percentual e estado de cada categoria |

O realizado soma só despesas pagas com competência no mês (RN071). Cada categoria fica `ok`, `alert` a partir de 80% (RN072) ou `over` acima do limite (RN073). O dashboard mostra o orçamento do mês e as metas ativas.

### Cartões, faturas e compras parceladas

| Método | Endpoint | Descrição |
|---|---|---|
| GET | `/api/credit-cards` | Cartões com limite usado, disponível e a fatura atual |
| POST | `/api/credit-cards` | Cadastra (RN045, RN046) |
| GET | `/api/credit-cards/:id` | Consulta |
| PUT | `/api/credit-cards/:id` | Atualiza (o limite não fica abaixo do já usado) |
| DELETE | `/api/credit-cards/:id` | Desativa (ou exclui, se nunca teve compras) |
| GET | `/api/credit-cards/:id/invoices` | Faturas com total e situação: aberta, fechada, vencida ou paga |
| GET | `/api/invoices/:id` | Fatura com as parcelas |
| PATCH | `/api/invoices/:id/pay` | Paga a fatura: uma única saída na conta (RN050) |
| GET | `/api/purchases` | Compras, com filtro por cartão |
| POST | `/api/purchases` | Registra e divide em parcelas (RN052 a RN055) |
| GET | `/api/purchases/:id/installments` | Parcelas da compra (RN056) |
| DELETE | `/api/purchases/:id` | Cancela as parcelas não pagas e devolve o limite (RN057) |

Cada parcela também vira um lançamento de despesa pendente (`transactions.credit_card_id`), com a categoria da compra. Assim ela entra nos relatórios e no orçamento. Ao pagar a fatura, essas despesas ficam pagas sem gerar movimentação própria, e uma única movimentação de saída (`financial_movements.invoice_id`) tira o valor da conta: a compra conta uma vez como despesa e o dinheiro sai uma vez do saldo (RN051). Essas parcelas não podem ser pagas nem canceladas pela tela de lançamentos.

### Recorrências

| Método | Endpoint | Descrição |
|---|---|---|
| GET | `/api/recurrences` | Lista com as próximas datas e o custo mensal estimado |
| POST | `/api/recurrences` | Cria (semanal, mensal, bimestral, trimestral, semestral ou anual) |
| PUT | `/api/recurrences/:id` | Altera; com `applyToPending`, também as ocorrências pendentes já lançadas (RN044) |
| PATCH | `/api/recurrences/:id/pause` | Pausa sem apagar o histórico (RN043) |
| PATCH | `/api/recurrences/:id/resume` | Retoma a partir de hoje |
| DELETE | `/api/recurrences/:id` | Encerra; os lançamentos já feitos continuam |

As ocorrências são lançadas como despesas pendentes 30 dias antes da data. A geração roda ao abrir lançamentos, o painel e as recorrências, e de hora em hora na API. A recorrência é travada durante a geração e há um índice único em `(recurrence_id, competence_date)`, então nada é lançado duas vezes (RN041).

### Busca e administração

| Método | Endpoint | Descrição |
|---|---|---|
| GET | `/api/search?q=` | Busca rápida em tudo que é do usuário |
| GET | `/api/notifications` | Avisos do sininho: contas vencidas ou para amanhã, faturas, orçamento a partir de 80% e metas concluídas |
| GET | `/api/dashboard/onboarding` | Primeiros passos já feitos (conta, lançamento, pagamento, orçamento e meta) |
| GET | `/api/admin/stats` | Indicadores da plataforma (só contagens) |
| GET | `/api/admin/users` | Usuários, com busca e filtro de situação |
| PATCH | `/api/admin/users/:id/status` | Ativa ou desativa (RN007) |
| GET/POST/PUT | `/api/admin/categories` | Categorias padrão |

As rotas `/api/admin` exigem o perfil `admin`.

### E-mails

O envio usa a API HTTP do Brevo (`BREVO_API_KEY` e `EMAIL_FROM`), porque o plano gratuito do Render bloqueia SMTP. Sem a chave, os e-mails aparecem no terminal e o cadastro não exige confirmação. Nos testes, ficam numa caixa de saída em memória.

### Relatórios

Todos aceitam `from`, `to`, `accountId` e `categoryId`, combinados (RN076).

| Método | Endpoint | Descrição |
|---|---|---|
| GET | `/api/reports/income` | Receitas: totais recebido e a receber, por categoria, por período, maiores e lista |
| GET | `/api/reports/expenses` | Despesas: o mesmo, com as maiores despesas |
| GET | `/api/reports/cash-flow` | Saldo inicial, entradas, saídas, saldo final e cada movimentação com o saldo acumulado |
| GET | `/api/reports/export/csv?report=` | Baixa o relatório (`income`, `expenses` ou `cash-flow`) em CSV com os mesmos filtros (RN078) |

O CSV sai no formato que o Excel em português abre direto: separador `;`, vírgula decimal, datas `dd/mm/aaaa` e acentos preservados (UTF-8 com BOM). Textos que começam com `=`, `+`, `-` ou `@` ganham um apóstrofo na frente, para a planilha não executar fórmulas vindas dos dados.

**Datas usadas:** receitas e despesas são agrupadas pela data de competência (o mês a que pertencem). O fluxo de caixa e a evolução do saldo usam a data em que o dinheiro de fato se moveu.

Filtros de `GET /api/transactions`: `type`, `status` (`pending`, `overdue`, `settled`, `paid`, `received`, `canceled`), `accountId`, `categoryId`, `from`, `to`, `q` (busca na descrição), `sort`, `order`, `page`, `limit`.

A resposta traz `summary` com o realizado e o previsto do período filtrado (RN077) e o resultado (recebido − pago, RN010).

### Formato dos erros

Todos os erros da API seguem o mesmo formato (o tratamento fica em `error.middleware.js`):

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Confira os dados enviados.",
    "details": [{ "field": "amount", "message": "O valor deve ser maior que zero." }]
  }
}
```

| Status | Quando |
|---|---|
| 401 | Sem token, token inválido ou expirado, credenciais erradas |
| 403 | Conta desativada (`ACCOUNT_INACTIVE`), categoria padrão (`DEFAULT_CATEGORY`) ou perfil sem permissão |
| 404 | Rota ou registro não encontrado (inclusive registro de outro usuário) |
| 409 | Duplicado, já pago (`ALREADY_SETTLED`), tipo errado (`WRONG_TYPE`), lançamento efetivado (`TRANSACTION_SETTLED`) |
| 422 | Dados inválidos (`VALIDATION_ERROR`) |
| 429 | Muitas tentativas de login ou cadastro |

## Valores em dinheiro

- No banco: `DECIMAL(14,2)`.
- No JavaScript: centavos inteiros (`utils/money.js` no backend, `utils/format` no frontend). Nenhuma conta é feita com número quebrado.
- O saldo é sempre calculado: `saldo inicial + entradas − saídas` das movimentações. Não existe coluna de saldo que possa ficar desatualizada.

## Segurança

- Senhas com **bcrypt** (custo 12). O hash nunca sai pela API.
- **JWT** assinado, com validade configurável (`JWT_EXPIRES_IN`).
- Toda requisição autenticada recarrega o usuário do banco: uma conta desativada perde o acesso na hora, mesmo com um token ainda válido.
- O login responde com a mesma mensagem e o mesmo tempo para e-mail inexistente e senha errada.
- **Rate limit:** 10 tentativas de login erradas a cada 15 minutos e 20 cadastros por hora, por IP.
- Registro de outro usuário responde 404, como se não existisse (`utils/ownership.js`).
- **Helmet**, **CORS** só para o endereço do frontend e corpo JSON limitado a 100 kB.
- **Zod** descarta campos inesperados: não dá para se cadastrar como `admin` enviando `role` no corpo.
- O Sequelize usa consultas parametrizadas (proteção contra SQL Injection).
- Segredos ficam no `.env`, que não vai para o GitHub.
