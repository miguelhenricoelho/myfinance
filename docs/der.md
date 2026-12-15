# Diagrama entidade-relacionamento

## Núcleo (criado na Parte 1)

Estas são as tabelas que já existem nas migrations. As regras de negócio entre parênteses estão garantidas direto no banco.

```mermaid
erDiagram
    users ||--o{ accounts : "possui"
    users ||--o{ categories : "cria (personalizadas)"
    users ||--o{ transactions : "registra"
    users ||--o{ financial_movements : "possui"
    accounts ||--o{ transactions : "recebe"
    accounts ||--o{ financial_movements : "altera o saldo"
    categories ||--o{ transactions : "classifica"
    transactions ||--o{ financial_movements : "gera ao pagar ou receber"

    users {
        uuid id PK
        varchar name
        varchar email UK "RN001"
        varchar password_hash "RN003"
        varchar phone "opcional"
        date birth_date "opcional"
        enum role "user | admin"
        enum status "active | inactive (RN007)"
        timestamp last_login_at
        timestamp created_at
        timestamp updated_at
    }

    accounts {
        uuid id PK
        uuid user_id FK "RN013"
        varchar name
        enum type "checking | savings | wallet | digital | cash | other"
        varchar institution "opcional"
        decimal initial_balance "14,2 (RN014)"
        enum status "active | inactive (RN016)"
        timestamp created_at
        timestamp updated_at
    }

    categories {
        uuid id PK
        uuid user_id FK "nulo nas categorias padrão"
        varchar name
        enum type "income | expense (RN018)"
        varchar color "hex"
        varchar icon
        boolean is_default "RN020"
        enum status "active | inactive (RN021, RN022)"
        timestamp created_at
        timestamp updated_at
    }

    transactions {
        uuid id PK
        uuid user_id FK
        uuid account_id FK "RN026"
        uuid category_id FK "RN025, RN033"
        enum type "income | expense"
        varchar description "RN023, RN031"
        decimal amount "CHECK > 0 (RN024, RN032)"
        date competence_date
        date due_date
        date payment_date "obrigatória se paga (RN036)"
        enum status "pending | paid | received | canceled"
        text notes
        timestamp created_at
        timestamp updated_at
    }

    financial_movements {
        uuid id PK
        uuid user_id FK
        uuid account_id FK
        uuid transaction_id FK "nulo em transferências"
        uuid transfer_id "FK criada na Parte 3"
        enum type "in | out"
        decimal amount "CHECK > 0"
        date movement_date
        varchar description
        timestamp created_at
    }
```

### Constraints e índices

| Tabela | Constraint ou índice | Por quê |
|---|---|---|
| `users` | `UNIQUE (email)` | RN001 |
| `categories` | `UNIQUE (type, lower(name)) WHERE user_id IS NULL` | Não repetir categoria padrão |
| `categories` | `UNIQUE (user_id, type, lower(name)) WHERE user_id IS NOT NULL` | O mesmo usuário não cria duas categorias iguais |
| `transactions` | `CHECK (amount > 0)` | RN024, RN032 |
| `transactions` | `CHECK (status NOT IN ('paid','received') OR payment_date IS NOT NULL)` | RN036 |
| `transactions` | `CHECK` de status compatível com o tipo | Receita só é "recebida" e despesa só é "paga" |
| `transactions` | FKs de conta e categoria com `ON DELETE RESTRICT` | RN016, RN021: o que tem histórico não é apagado |
| `financial_movements` | `CHECK (amount > 0)` | O sentido fica no campo `type`, nunca em valor negativo |
| `financial_movements` | `UNIQUE (transaction_id, type) WHERE transaction_id IS NOT NULL` | RN039: um lançamento gera uma saída e, se cancelado, uma única reversão |
| Várias | Índices em `user_id`, datas e `status` | RNF003: consultas do dashboard e dos relatórios |

### Decisões de modelagem

- **Lançamento ≠ movimentação.** `transactions` guarda o que foi planejado (receita ou despesa, paga ou não). `financial_movements` guarda só o dinheiro que se moveu de verdade. O saldo de uma conta é `initial_balance + entradas − saídas` das movimentações dela. Assim, um lançamento pendente nunca mexe no saldo (RN012, RN027, RN034).
- **"Vencida" não é gravada.** Uma despesa pendente com vencimento no passado é tratada como vencida na consulta (RN037). Assim nenhum job precisa atualizar status todo dia, e o dado nunca fica desatualizado.
- **Valores em `DECIMAL(14,2)`.** No JavaScript, os cálculos são feitos em centavos inteiros (seção 7.1 do briefing).
- **IDs em UUID.** Não dá para adivinhar o ID de um registro de outro usuário trocando um número na URL.
- **Movimentações não são editadas.** Um cancelamento gera uma movimentação de sentido oposto. Isso preserva o histórico completo.

## Planejamento (Parte 4) e melhorias

Transferências, metas e orçamentos foram criados na Parte 4. Recorrências, cartões, compras, faturas, parcelas, confirmação de e-mail e recuperação de senha entraram como melhorias, também na `dev-4`.

```mermaid
erDiagram
    users ||--o{ recurring_expenses : "configura"
    users ||--o{ credit_cards : "possui"
    users ||--o{ transfers : "faz"
    users ||--o{ financial_goals : "define"
    users ||--o{ budgets : "planeja"
    users ||--o{ password_resets : "solicita"
    accounts ||--o{ credit_cards : "paga as faturas"
    accounts ||--o{ transfers : "origem"
    accounts ||--o{ transfers : "destino"
    transfers ||--|{ financial_movements : "gera saída e entrada"
    credit_cards ||--o{ purchases : "registra"
    credit_cards ||--o{ invoices : "fecha"
    purchases ||--|{ installments : "divide em"
    invoices ||--o{ installments : "agrupa"
    financial_goals ||--o{ goal_contributions : "recebe"
    budgets ||--|{ budget_categories : "define limite"
    categories ||--o{ budget_categories : "limitada por"
```

### Constraints da Parte 4

- `transfers`: `amount > 0` e `source_account_id <> destination_account_id` (RN058, RN059).
- `financial_movements`: índice único `(transfer_id, account_id, type)`, para uma transferência nunca mexer duas vezes na mesma conta.
- `financial_goals`: `target_amount > 0`; `goal_contributions`: `amount > 0` e tipo `deposit` ou `withdrawal`.
- `budgets`: `month` entre 1 e 12 e um único orçamento por usuário, ano e mês; `budget_categories`: `limit_amount > 0` e uma linha por categoria em cada orçamento.

### Constraints das melhorias

- `credit_cards`: `credit_limit > 0` (RN045) e dias de fechamento e vencimento entre 1 e 31 (RN046).
- `invoices`: uma fatura por cartão e mês (índice único `credit_card_id, reference_year, reference_month`).
- `purchases`: `total_amount > 0` (RN052) e de 1 a 48 parcelas (RN053).
- `installments`: `amount > 0` e uma parcela por número em cada compra. Cada parcela aponta para a fatura (RN055) e para o lançamento de despesa que a representa.
- `financial_movements`: índice único `(invoice_id, type)` — a fatura só é paga uma vez.
- `transactions`: colunas `credit_card_id` e `recurrence_id`; índice único `(recurrence_id, competence_date)` (RN041).
- `recurring_expenses`: `amount > 0` e `end_date >= start_date`.
- `users`: situação `pending` (aguardando confirmação do e-mail), `email_verified_at`, `notify_due_dates`. `email_verifications` e `password_resets` guardam só o SHA-256 do token; na troca de e-mail, `email_verifications.new_email` guarda o endereço novo até a confirmação.
