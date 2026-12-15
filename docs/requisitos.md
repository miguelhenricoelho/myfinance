# Documento de requisitos

**Projeto:** MyFinance · Sistema de Gestão Financeira Pessoal
**Versão:** 1.0 · Etapa 1 (Planejamento e modelagem)

## 1. Visão geral

O MyFinance é uma aplicação web para controlar receitas, despesas, contas, cartões, metas e orçamentos em um só lugar. O objetivo é mostrar com clareza quanto a pessoa tem, quanto ainda vai pagar e para onde o dinheiro está indo.

## 2. Escopo e entregas

O projeto é desenvolvido em quatro partes, cada uma em sua branch (`dev-1` a `dev-4`), que entra na `dev` por pull request.

| Parte | Etapas do briefing | Conteúdo |
|---|---|---|
| **1** | 1 e 2 | Planejamento e modelagem e estrutura inicial do projeto (backend, banco e frontend) |
| **2** | 3 e 4 | Autenticação com JWT e núcleo financeiro: contas, categorias, receitas, despesas, pagamentos, recebimentos e movimentações |
| **3** | 5 | Dashboard com gráficos e relatórios com filtros e exportação |
| **4** | 6, 7 e 8 | Diferenciais (transferências, metas, orçamentos e, se houver tempo, cartões e recorrências), testes completos e publicação |

## 3. Perfis de usuário

| Perfil | Pode fazer | Não pode fazer |
|---|---|---|
| **Usuário comum** | Gerenciar as próprias contas, categorias, lançamentos, cartões, metas e orçamentos; ver dashboard e relatórios; exportar seus dados | Ver ou alterar dados de outros usuários |
| **Administrador** | Ver usuários, ativar ou desativar contas, ver indicadores gerais, gerenciar categorias padrão | Ver os lançamentos financeiros particulares dos usuários |

## 4. Requisitos funcionais

| Código | Requisito | Parte |
|---|---|---|
| RF01 | Cadastro de usuário | 2 |
| RF02 | Login com e-mail e senha | 2 |
| RF03 | Logout | 2 |
| RF04 | Consultar o usuário autenticado | 2 |
| RF05 | Proteger todas as rotas privadas (API e telas) | 2 |
| RF06 | Página inicial pública | 1 |
| RF07 | Editar perfil e alterar senha | 2 |
| RF08 | CRUD de contas financeiras, com saldo e histórico | 2 |
| RF09 | Listar categorias padrão e criar, editar e desativar categorias próprias | 2 |
| RF10 | CRUD de receitas e despesas, com filtros por período, categoria e conta | 2 |
| RF11 | Registrar pagamento de despesa e recebimento de receita | 2 |
| RF12 | Dashboard com indicadores e gráficos do mês selecionado | 2 (indicadores) · 3 (gráficos) |
| RF13 | Relatórios de receitas, despesas e fluxo de caixa, com exportação CSV | 3 |
| RF14 | Despesas recorrentes | 4 |
| RF15 | Cartões de crédito, faturas e compras parceladas | 4 |
| RF16 | Transferências entre contas | 4 |
| RF17 | Metas financeiras com aportes e retiradas | 4 |
| RF18 | Orçamento mensal por categoria | 4 |
| RF19 | Recuperação de senha | 4 |
| RF20 | Painel administrativo | 4 |

## 5. Regras de negócio

Cada regra é garantida **no backend**, em uma ou mais camadas:

- **Banco:** constraints, chaves estrangeiras e índices únicos
- **Validação:** schemas do Zod que checam os dados de entrada
- **Service:** lógica de negócio e transações do Sequelize

No código, cada ponto que aplica uma regra leva o código dela em um comentário (ex.: `// RN036`).

Legenda da coluna **Status**: ✅ implementada e testada · ⏳ planejada para a parte indicada

### 5.1 Autenticação e usuários

| Código | Regra | Onde é garantida | Parte | Status |
|---|---|---|---|---|
| RN001 | O e-mail deve ser único no sistema | Banco (`UNIQUE`) + `auth.service` | 2 | ✅ |
| RN002 | A senha deve ter no mínimo 8 caracteres | `auth.validator` (Zod) + tela de cadastro | 2 | ✅ |
| RN003 | A senha nunca é guardada em texto puro | bcrypt no `auth.service` e no `users.service` | 2 | ✅ |
| RN004 | Rotas protegidas usam JWT | `auth.token` + `auth.middleware` | 2 | ✅ |
| RN005 | Usuário não autenticado não acessa áreas privadas | `auth.middleware` + `PrivateRoute` no front | 2 | ✅ |
| RN006 | Um usuário não acessa dados de outro | `req.user` vem só do token; toda consulta filtra por `user_id` (`utils/ownership`) | 2 | ✅ |
| RN007 | Usuário desativado não faz login | `auth.service` (login) + `auth.middleware` (tokens já emitidos) | 2 | ✅ |

### 5.2 Dashboard

| Código | Regra | Onde é garantida | Parte | Status |
|---|---|---|---|---|
| RN008 | O dashboard mostra só dados do usuário autenticado | `dashboard.service`: todas as consultas usam `req.user.id` | 2 | ✅ |
| RN009 | Indicadores consideram o mês e o ano selecionados | `GET /dashboard/*?month=&year=` | 2 | ✅ |
| RN010 | Resultado mensal = receitas recebidas − despesas pagas | `transactions.service` (resumo) | 2 | ✅ |
| RN011 | Saldo total = saldos iniciais + movimentações efetivadas | `accounts.service` (soma das movimentações) | 2 | ✅ |
| RN012 | Despesas pendentes não entram no saldo realizado | Saldo calculado só por `financial_movements` | 2 | ✅ |

### 5.3 Contas financeiras

| Código | Regra | Onde é garantida | Parte | Status |
|---|---|---|---|---|
| RN013 | Cada conta pertence a um único usuário | Banco (`user_id NOT NULL` + FK) | 2 | ✅ |
| RN014 | Saldo inicial informado no cadastro | Banco + validação | 2 | ✅ |
| RN015 | Saldo atual = saldo inicial + movimentações efetivadas | `accounts.service` (SQL do saldo) | 2 | ✅ |
| RN016 | Conta com movimentações é desativada, não excluída | Banco (FK `RESTRICT`) + service | 2 | ✅ |
| RN017 | Transferência é operação própria, sem gerar receita ou despesa | `transfers.service` (movimentações com `transfer_id`, fora dos relatórios) | 4 | ✅ |

### 5.4 Categorias

| Código | Regra | Onde é garantida | Parte | Status |
|---|---|---|---|---|
| RN018 | Toda categoria é de receita ou de despesa | Banco (`ENUM`) | 2 | ✅ |
| RN019 | O usuário pode criar categorias próprias | `categories.service` | 2 | ✅ |
| RN020 | Categorias padrão não podem ser excluídas pelo usuário | `is_default` + service | 2 | ✅ |
| RN021 | Categorias usadas em lançamentos não são excluídas | Banco (FK `RESTRICT`) + desativação | 2 | ✅ |
| RN022 | Categoria desativada não entra em novos lançamentos | `transactions.service` (ensureCategory) | 2 | ✅ |

### 5.5 Receitas

| Código | Regra | Onde é garantida | Parte | Status |
|---|---|---|---|---|
| RN023 | Toda receita tem descrição | Banco (`NOT NULL`) + validação | 2 | ✅ |
| RN024 | Valor maior que zero | Banco (`CHECK amount > 0`) + validação | 2 | ✅ |
| RN025 | Categoria do tipo receita | `transactions.service` (ensureCategory) | 2 | ✅ |
| RN026 | Vinculada a uma conta financeira | Banco (`account_id NOT NULL` + FK) | 2 | ✅ |
| RN027 | Receita pendente não altera o saldo | Saldo calculado só por `financial_movements` | 2 | ✅ |
| RN028 | Receita recebida entra no saldo da conta | `transactions.service` (settle) + transação | 2 | ✅ |
| RN029 | Receita recebida gera uma movimentação | `transactions.service` + transação | 2 | ✅ |
| RN030 | Cancelar receita recebida reverte a movimentação | `transactions.service` (estorno) + transação | 2 | ✅ |

### 5.6 Despesas

| Código | Regra | Onde é garantida | Parte | Status |
|---|---|---|---|---|
| RN031 | Toda despesa tem descrição | Banco (`NOT NULL`) + validação | 2 | ✅ |
| RN032 | Valor maior que zero | Banco (`CHECK amount > 0`) + validação | 2 | ✅ |
| RN033 | Categoria do tipo despesa | `transactions.service` (ensureCategory) | 2 | ✅ |
| RN034 | Despesa pendente não reduz o saldo | Saldo calculado só por `financial_movements` | 2 | ✅ |
| RN035 | Despesa paga gera saída na conta | `transactions.service` (settle) + transação | 2 | ✅ |
| RN036 | Despesa paga precisa de data de pagamento | Banco (`CHECK`) + validação | 2 | ✅ |
| RN037 | Pendente com vencimento passado é considerada vencida | Calculado na consulta (`displayStatus`) | 2 | ✅ |
| RN038 | Cancelar despesa paga reverte a movimentação | `transactions.service` (estorno) + transação | 2 | ✅ |
| RN039 | Uma despesa não é contabilizada duas vezes | `SELECT ... FOR UPDATE` + índice único `transaction_id + type` | 2 | ✅ |

### 5.7 Despesas recorrentes

Despesas recorrentes, cartões de crédito e compras parceladas são diferenciais do briefing (seção 14), entregues como melhorias na branch `dev-4`.

| Código | Regra | Parte | Status |
|---|---|---|---|
| RN040 | Lançamentos gerados conforme a frequência | 4 | ✅ |
| RN041 | Uma ocorrência não é gerada duas vezes no mesmo período | 4 | ✅ |
| RN042 | Data final opcional | 4 | ✅ |
| RN043 | Pausar sem perder o histórico | 4 | ✅ |
| RN044 | Alteração escolhe entre próximas ocorrências ou também as futuras não pagas | 4 | ✅ |

### 5.8 Cartões de crédito e compras parceladas

| Código | Regra | Parte | Status |
|---|---|---|---|
| RN045 | Limite total maior que zero | 4 | ✅ |
| RN046 | Dias de fechamento e vencimento válidos no mês | 4 | ✅ |
| RN047 | Compras agrupadas em faturas pela data de fechamento | 4 | ✅ |
| RN048 | Compra após o fechamento vai para a próxima fatura | 4 | ✅ |
| RN049 | Limite disponível = limite total − valores comprometidos | 4 | ✅ |
| RN050 | Pagar a fatura gera saída na conta escolhida | 4 | ✅ |
| RN051 | Pagar a fatura não conta cada compra de novo como despesa | 4 | ✅ |
| RN052 | Valor total da compra maior que zero | 4 | ✅ |
| RN053 | Quantidade de parcelas é inteiro positivo | 4 | ✅ |
| RN054 | Soma das parcelas igual ao total, com arredondamento em centavos | 4 | ✅ |
| RN055 | Cada parcela vai para a fatura correspondente | 4 | ✅ |
| RN056 | Consultar todas as parcelas de uma compra | 4 | ✅ |
| RN057 | Cancelar a compra atualiza parcelas e limite, respeitando faturas pagas | 4 | ✅ |

### 5.9 Transferências

| Código | Regra | Parte | Status |
|---|---|---|---|
| RN058 | Conta de origem diferente da de destino | 4 | ✅ |
| RN059 | Valor maior que zero | 4 | ✅ |
| RN060 | Gera saída na origem e entrada no destino | 4 | ✅ |
| RN061 | As duas movimentações em uma única transação do banco | 4 | ✅ |
| RN062 | Não conta como receita nem despesa nos relatórios | 4 | ✅ |

### 5.10 Metas financeiras

| Código | Regra | Parte | Status |
|---|---|---|---|
| RN063 | Valor desejado maior que zero | 4 | ✅ |
| RN064 | Progresso calculado automaticamente | 4 | ✅ |
| RN065 | Percentual visual limitado a 100% | 4 | ✅ |
| RN066 | Aportes e retiradas vinculados à meta | 4 | ✅ |
| RN067 | Meta atingida passa para "concluída" | 4 | ✅ |
| RN068 | Aportes e retiradas com histórico próprio | 4 | ✅ |

### 5.11 Orçamento mensal

| Código | Regra | Parte | Status |
|---|---|---|---|
| RN069 | Orçamento vinculado a mês e ano | 4 | ✅ |
| RN070 | Cada categoria com limite definido pelo usuário | 4 | ✅ |
| RN071 | Só despesas pagas entram no realizado | 4 | ✅ |
| RN072 | Alerta ao atingir 80% do limite | 4 | ✅ |
| RN073 | Indicação quando o limite é ultrapassado | 4 | ✅ |
| RN074 | Histórico para comparar meses | 4 | ✅ |

### 5.12 Relatórios

| Código | Regra | Parte | Status |
|---|---|---|---|
| RN075 | Só dados do usuário autenticado | 3 | ✅ |
| RN076 | Filtros funcionam combinados | 3 | ✅ |
| RN077 | Diferenciar valores realizados de previstos | 3 | ✅ |
| RN078 | Exportação respeita os filtros selecionados | 3 | ✅ |

## 6. Requisitos não funcionais

| Código | Requisito | Como é atendido |
|---|---|---|
| RNF001 | Responsividade | Layout fluido, menu lateral vira gaveta abaixo de 960px |
| RNF002 | Segurança | bcrypt, JWT, Helmet, CORS restrito, rate limit no login e no cadastro, validação com Zod, constraints no banco |
| RNF003 | Desempenho | Índices nas colunas mais consultadas (`user_id`, datas, status) |
| RNF004 | Usabilidade | Design system próprio, mensagens de erro por campo, estados de carregamento |
| RNF005 | Manutenibilidade | Código organizado por funcionalidade (`modules/accounts`, `pages/transactions`...) |
| RNF006 | Escalabilidade | Cada módulo novo entra como uma pasta própria, sem mexer nos outros |
| RNF007 | Integridade | Constraints no banco e transações do Sequelize nas operações financeiras |
| RNF008 | Disponibilidade | Publicação na Parte 4 (frontend no Netlify, API e banco no Render) |
| RNF009 | Documentação | Pasta `docs/` e README com instalação |
| RNF010 | Compatibilidade | Navegadores atuais (Chrome, Edge, Firefox, Safari) |


## 7. Melhorias além do briefing

| Melhoria | Como funciona |
|---|---|
| Confirmação de cadastro por e-mail | A conta nasce pendente e só é ativada pelo link enviado ao e-mail (vale 24 h, uso único, só o hash do token fica no banco). Sem confirmar, não há login. |
| Recuperação de senha | Link por e-mail que vale 1 hora e uma única vez. A resposta é a mesma exista o e-mail ou não. |
| Lembrete de vencimento | Um e-mail por dia, a partir das 8h, com as contas e faturas que vencem hoje ou amanhã. Pode ser desligado no perfil. |
| Tema claro, escuro e automático | Escolha salva no navegador; o automático segue o sistema. |
| Painel administrativo | Indicadores, usuários (ativar e desativar) e categorias padrão, sem acesso a valores ou lançamentos (seção 3.2). |
| Busca rápida (Ctrl + K) | Procura telas, lançamentos, contas, cartões, metas, recorrências e categorias do usuário. |
| Troca de e-mail | No perfil, com a senha. Com envio de e-mail ligado, o novo endereço só vale depois do link de confirmação. |
| Exportar e excluir a conta (LGPD, seção 7.5) | O perfil baixa todos os dados em JSON e exclui a conta com tudo dela numa única transação, pedindo a senha. |
| Avisos (sininho) | Contas vencidas ou para amanhã, faturas, orçamento a partir de 80% (RN072, RN073) e metas concluídas. O "lido" fica no navegador. |
| Primeiros passos | Na visão geral, 5 passos para quem acabou de chegar, com o próximo em destaque. Some quando tudo é feito ou ao ocultar. |
| Cor do banco | O cartão da conta ganha a cor do banco reconhecido pelo nome. |
