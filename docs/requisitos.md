# Documento de requisitos

**Projeto:** MyFinance · Sistema de Gestão Financeira Pessoal
**Versão:** 1.0 · Etapa 1 (Planejamento e modelagem)

## 1. Visão geral

O MyFinance é uma aplicação web para controlar receitas, despesas, contas, cartões, metas e orçamentos em um só lugar. O objetivo é mostrar com clareza quanto a pessoa tem, quanto ainda vai pagar e para onde o dinheiro está indo.

## 2. Escopo e entregas

O projeto é desenvolvido em três partes, uma por semana, cada uma em sua branch (`dev-1`, `dev-2`, `dev-3`).

A **Etapa 3 (Autenticação)** fica para quando o conteúdo for dado em aula. Até lá, login e cadastro funcionam como protótipo: validam os campos e abrem o painel, sem falar com a API.

| Parte | Etapas do briefing | Conteúdo |
|---|---|---|
| **1** | 1 e 2 | Planejamento e modelagem e estrutura inicial do projeto (backend, banco e frontend com protótipo navegável) |
| **2** | 4 e 5 | Contas, categorias, receitas, despesas, pagamentos, movimentações, dashboard e relatórios básicos |
| **3** | 6, 7 e 8 | Recorrências, cartões, parcelas, faturas, transferências, metas, orçamentos, testes completos e publicação |

## 3. Perfis de usuário

| Perfil | Pode fazer | Não pode fazer |
|---|---|---|
| **Usuário comum** | Gerenciar as próprias contas, categorias, lançamentos, cartões, metas e orçamentos; ver dashboard e relatórios; exportar seus dados | Ver ou alterar dados de outros usuários |
| **Administrador** | Ver usuários, ativar ou desativar contas, ver indicadores gerais, gerenciar categorias padrão | Ver os lançamentos financeiros particulares dos usuários |

## 4. Requisitos funcionais

| Código | Requisito | Parte |
|---|---|---|
| RF01 | Cadastro de usuário | Autenticação (tela pronta na 1) |
| RF02 | Login com e-mail e senha | Autenticação (tela pronta na 1) |
| RF03 | Logout | Autenticação |
| RF04 | Consultar o usuário autenticado | Autenticação |
| RF05 | Proteger todas as rotas privadas (API e telas) | Autenticação |
| RF06 | Página inicial pública | 1 |
| RF07 | Editar perfil e alterar senha | 2 |
| RF08 | CRUD de contas financeiras, com saldo e histórico | 2 |
| RF09 | Listar categorias padrão e criar, editar e desativar categorias próprias | 2 |
| RF10 | CRUD de receitas e despesas, com filtros por período, categoria e conta | 2 |
| RF11 | Registrar pagamento de despesa e recebimento de receita | 2 |
| RF12 | Dashboard com indicadores e gráficos do mês selecionado | 2 |
| RF13 | Relatórios de receitas, despesas e fluxo de caixa, com exportação CSV | 2 |
| RF14 | Despesas recorrentes | 3 |
| RF15 | Cartões de crédito, faturas e compras parceladas | 3 |
| RF16 | Transferências entre contas | 3 |
| RF17 | Metas financeiras com aportes e retiradas | 3 |
| RF18 | Orçamento mensal por categoria | 3 |
| RF19 | Recuperação de senha | 3 |
| RF20 | Painel administrativo | 3 |

## 5. Regras de negócio

Cada regra é garantida **no backend**, em uma ou mais camadas:

- **Banco:** constraints, chaves estrangeiras e índices únicos
- **Validação:** schemas do Zod que checam os dados de entrada
- **Service:** lógica de negócio e transações do Sequelize

No código, cada ponto que aplica uma regra leva o código dela em um comentário (ex.: `// RN036`).

Legenda da coluna **Status**: ✅ implementada · 🧱 estrutura do banco pronta (a lógica vem na parte indicada) · ⏳ planejada

### 5.1 Autenticação e usuários

| Código | Regra | Onde é garantida | Parte | Status |
|---|---|---|---|---|
| RN001 | O e-mail deve ser único no sistema | Banco (`UNIQUE`) + service de cadastro | 1 / Autenticação | 🧱 |
| RN002 | A senha deve ter no mínimo 8 caracteres | Validação do cadastro (a tela já valida) | Autenticação | ⏳ |
| RN003 | A senha nunca é guardada em texto puro | Coluna `password_hash` + service de cadastro | 1 / Autenticação | 🧱 |
| RN004 | Requisições protegidas exigem autenticação | Middleware de autenticação | Autenticação | ⏳ |
| RN005 | Usuário não autenticado não acessa áreas privadas | Middleware + rota privada no front | Autenticação | ⏳ |
| RN006 | Um usuário não acessa dados de outro | Toda tabela tem `user_id`; toda consulta filtra por ele | 1 / Autenticação | 🧱 |
| RN007 | Usuário desativado não faz login | Coluna `status` + service de login | 1 / Autenticação | 🧱 |

### 5.2 Dashboard

| Código | Regra | Onde é garantida | Parte | Status |
|---|---|---|---|---|
| RN008 | O dashboard mostra só dados do usuário autenticado | Service do dashboard | 2 | ⏳ |
| RN009 | Indicadores consideram o mês e o ano selecionados | Service do dashboard | 2 | ⏳ |
| RN010 | Resultado mensal = receitas recebidas − despesas pagas | Service do dashboard | 2 | ⏳ |
| RN011 | Saldo total = saldos iniciais + movimentações efetivadas | Service de contas | 2 | ⏳ |
| RN012 | Despesas pendentes não entram no saldo realizado | Saldo calculado só por `financial_movements` | 2 | 🧱 |

### 5.3 Contas financeiras

| Código | Regra | Onde é garantida | Parte | Status |
|---|---|---|---|---|
| RN013 | Cada conta pertence a um único usuário | Banco (`user_id NOT NULL` + FK) | 2 | 🧱 |
| RN014 | Saldo inicial informado no cadastro | Banco + validação | 2 | 🧱 |
| RN015 | Saldo atual = saldo inicial + movimentações efetivadas | Service de contas | 2 | ⏳ |
| RN016 | Conta com movimentações é desativada, não excluída | Banco (FK `RESTRICT`) + service | 2 | 🧱 |
| RN017 | Transferência é operação própria, sem gerar receita ou despesa | Service de transferências | 3 | ⏳ |

### 5.4 Categorias

| Código | Regra | Onde é garantida | Parte | Status |
|---|---|---|---|---|
| RN018 | Toda categoria é de receita ou de despesa | Banco (`ENUM`) | 2 | 🧱 |
| RN019 | O usuário pode criar categorias próprias | Service de categorias | 2 | ⏳ |
| RN020 | Categorias padrão não podem ser excluídas pelo usuário | `is_default` + service | 2 | 🧱 |
| RN021 | Categorias usadas em lançamentos não são excluídas | Banco (FK `RESTRICT`) + desativação | 2 | 🧱 |
| RN022 | Categoria desativada não entra em novos lançamentos | Service de lançamentos | 2 | ⏳ |

### 5.5 Receitas

| Código | Regra | Onde é garantida | Parte | Status |
|---|---|---|---|---|
| RN023 | Toda receita tem descrição | Banco (`NOT NULL`) + validação | 2 | 🧱 |
| RN024 | Valor maior que zero | Banco (`CHECK amount > 0`) + validação | 2 | 🧱 |
| RN025 | Categoria do tipo receita | Service de lançamentos | 2 | ⏳ |
| RN026 | Vinculada a uma conta financeira | Banco (`account_id NOT NULL` + FK) | 2 | 🧱 |
| RN027 | Receita pendente não altera o saldo | Saldo calculado só por `financial_movements` | 2 | 🧱 |
| RN028 | Receita recebida entra no saldo da conta | Service + transação | 2 | ⏳ |
| RN029 | Receita recebida gera uma movimentação | Service + transação | 2 | ⏳ |
| RN030 | Cancelar receita recebida reverte a movimentação | Service + transação | 2 | ⏳ |

### 5.6 Despesas

| Código | Regra | Onde é garantida | Parte | Status |
|---|---|---|---|---|
| RN031 | Toda despesa tem descrição | Banco (`NOT NULL`) + validação | 2 | 🧱 |
| RN032 | Valor maior que zero | Banco (`CHECK amount > 0`) + validação | 2 | 🧱 |
| RN033 | Categoria do tipo despesa | Service de lançamentos | 2 | ⏳ |
| RN034 | Despesa pendente não reduz o saldo | Saldo calculado só por `financial_movements` | 2 | 🧱 |
| RN035 | Despesa paga gera saída na conta | Service + transação | 2 | ⏳ |
| RN036 | Despesa paga precisa de data de pagamento | Banco (`CHECK`) + validação | 2 | 🧱 |
| RN037 | Pendente com vencimento passado é considerada vencida | Calculado na consulta (não é gravado) | 2 | ⏳ |
| RN038 | Cancelar despesa paga reverte a movimentação | Service + transação | 2 | ⏳ |
| RN039 | Uma despesa não é contabilizada duas vezes | Banco (índice único `transaction_id + type`) + service | 2 | 🧱 |

### 5.7 Despesas recorrentes

| Código | Regra | Parte | Status |
|---|---|---|---|
| RN040 | Lançamentos gerados conforme a frequência | 3 | ⏳ |
| RN041 | Uma ocorrência não é gerada duas vezes no mesmo período | 3 | ⏳ |
| RN042 | Data final opcional | 3 | ⏳ |
| RN043 | Pausar sem perder o histórico | 3 | ⏳ |
| RN044 | Alteração escolhe entre próximas ocorrências ou também as futuras não pagas | 3 | ⏳ |

### 5.8 Cartões de crédito e compras parceladas

| Código | Regra | Parte | Status |
|---|---|---|---|
| RN045 | Limite total maior que zero | 3 | ⏳ |
| RN046 | Dias de fechamento e vencimento válidos no mês | 3 | ⏳ |
| RN047 | Compras agrupadas em faturas pela data de fechamento | 3 | ⏳ |
| RN048 | Compra após o fechamento vai para a próxima fatura | 3 | ⏳ |
| RN049 | Limite disponível = limite total − valores comprometidos | 3 | ⏳ |
| RN050 | Pagar a fatura gera saída na conta escolhida | 3 | ⏳ |
| RN051 | Pagar a fatura não conta cada compra de novo como despesa | 3 | ⏳ |
| RN052 | Valor total da compra maior que zero | 3 | ⏳ |
| RN053 | Quantidade de parcelas é inteiro positivo | 3 | ⏳ |
| RN054 | Soma das parcelas igual ao total, com arredondamento em centavos | 3 | ⏳ |
| RN055 | Cada parcela vai para a fatura correspondente | 3 | ⏳ |
| RN056 | Consultar todas as parcelas de uma compra | 3 | ⏳ |
| RN057 | Cancelar a compra atualiza parcelas e limite, respeitando faturas pagas | 3 | ⏳ |

### 5.9 Transferências

| Código | Regra | Parte | Status |
|---|---|---|---|
| RN058 | Conta de origem diferente da de destino | 3 | ⏳ |
| RN059 | Valor maior que zero | 3 | ⏳ |
| RN060 | Gera saída na origem e entrada no destino | 3 | ⏳ |
| RN061 | As duas movimentações em uma única transação do banco | 3 | ⏳ |
| RN062 | Não conta como receita nem despesa nos relatórios | 3 | ⏳ |

### 5.10 Metas financeiras

| Código | Regra | Parte | Status |
|---|---|---|---|
| RN063 | Valor desejado maior que zero | 3 | ⏳ |
| RN064 | Progresso calculado automaticamente | 3 | ⏳ |
| RN065 | Percentual visual limitado a 100% | 3 | ⏳ |
| RN066 | Aportes e retiradas vinculados à meta | 3 | ⏳ |
| RN067 | Meta atingida passa para "concluída" | 3 | ⏳ |
| RN068 | Aportes e retiradas com histórico próprio | 3 | ⏳ |

### 5.11 Orçamento mensal

| Código | Regra | Parte | Status |
|---|---|---|---|
| RN069 | Orçamento vinculado a mês e ano | 3 | ⏳ |
| RN070 | Cada categoria com limite definido pelo usuário | 3 | ⏳ |
| RN071 | Só despesas pagas entram no realizado | 3 | ⏳ |
| RN072 | Alerta ao atingir 80% do limite | 3 | ⏳ |
| RN073 | Indicação quando o limite é ultrapassado | 3 | ⏳ |
| RN074 | Histórico para comparar meses | 3 | ⏳ |

### 5.12 Relatórios

| Código | Regra | Parte | Status |
|---|---|---|---|
| RN075 | Só dados do usuário autenticado | 2 | ⏳ |
| RN076 | Filtros funcionam combinados | 2 | ⏳ |
| RN077 | Diferenciar valores realizados de previstos | 2 | ⏳ |
| RN078 | Exportação respeita os filtros selecionados | 2 | ⏳ |

## 6. Requisitos não funcionais

| Código | Requisito | Como é atendido |
|---|---|---|
| RNF001 | Responsividade | Layout fluido, menu lateral vira gaveta abaixo de 960px |
| RNF002 | Segurança | Helmet, CORS restrito ao frontend, limite no tamanho das requisições, constraints no banco; autenticação na etapa própria |
| RNF003 | Desempenho | Índices nas colunas mais consultadas (`user_id`, datas, status) |
| RNF004 | Usabilidade | Design system próprio, mensagens de erro por campo, estados de carregamento |
| RNF005 | Manutenibilidade | Código organizado por funcionalidade (`modules/accounts`, `pages/login`...) |
| RNF006 | Escalabilidade | Cada módulo novo entra como uma pasta própria, sem mexer nos outros |
| RNF007 | Integridade | Constraints no banco e transações do Sequelize nas operações financeiras |
| RNF008 | Disponibilidade | Publicação na Parte 3 (frontend no Netlify, API e banco no Render) |
| RNF009 | Documentação | Pasta `docs/` e README com instalação |
| RNF010 | Compatibilidade | Navegadores atuais (Chrome, Edge, Firefox, Safari) |
