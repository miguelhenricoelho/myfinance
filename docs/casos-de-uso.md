# Diagrama de casos de uso

O GitHub desenha os diagramas abaixo automaticamente (Mermaid).

## Visão geral

```mermaid
flowchart LR
    V(["👤 Visitante"])
    U(["👤 Usuário"])
    A(["👤 Administrador"])

    subgraph PUB["Área pública"]
        UC01([Ver página inicial])
        UC02([Criar conta])
        UC03([Entrar])
        UC04([Recuperar senha])
    end

    subgraph APP["Área autenticada"]
        UC05([Ver dashboard])
        UC06([Gerenciar perfil])
        UC07([Gerenciar contas financeiras])
        UC08([Gerenciar categorias])
        UC09([Registrar receitas e despesas])
        UC10([Pagar ou receber lançamento])
        UC11([Transferir entre contas])
        UC12([Gerenciar cartões e faturas])
        UC13([Registrar compra parcelada])
        UC14([Gerenciar despesas recorrentes])
        UC15([Gerenciar metas e aportes])
        UC16([Definir orçamento mensal])
        UC17([Consultar e exportar relatórios])
        UC18([Sair])
    end

    subgraph ADM["Área administrativa"]
        UC19([Ver indicadores da plataforma])
        UC20([Ativar ou desativar usuários])
        UC21([Gerenciar categorias padrão])
    end

    V --> UC01 & UC02 & UC03 & UC04
    U --> UC05 & UC06 & UC07 & UC08 & UC09 & UC10 & UC11
    U --> UC12 & UC13 & UC14 & UC15 & UC16 & UC17 & UC18
    A --> UC19 & UC20 & UC21
    A -. também é um usuário .-> U

    UC10 -. inclui .-> M[[Gerar movimentação financeira]]
    UC11 -. inclui .-> M
    UC12 -. pagar fatura inclui .-> M
```

## Casos de uso por parte

| Código | Caso de uso | Ator | Parte |
|---|---|---|---|
| UC01 | Ver página inicial | Visitante | 1 |
| UC02 | Criar conta | Visitante | 1 (tela) · 2 |
| UC03 | Entrar | Visitante | 1 (tela) · 2 |
| UC18 | Sair | Usuário | 2 |
| UC05 | Ver dashboard | Usuário | 1 (estrutura) · 2 (indicadores) · 3 (gráficos) |
| UC06 | Gerenciar perfil | Usuário | 2 |
| UC07 | Gerenciar contas financeiras | Usuário | 2 |
| UC08 | Gerenciar categorias | Usuário | 2 |
| UC09 | Registrar receitas e despesas | Usuário | 2 |
| UC10 | Pagar ou receber lançamento | Usuário | 2 |
| UC17 | Consultar e exportar relatórios | Usuário | 3 |
| UC04 | Recuperar senha | Visitante | 4 |
| UC11 | Transferir entre contas | Usuário | 4 |
| UC12 | Gerenciar cartões e faturas | Usuário | 4 |
| UC13 | Registrar compra parcelada | Usuário | 4 |
| UC14 | Gerenciar despesas recorrentes | Usuário | 4 |
| UC15 | Gerenciar metas e aportes | Usuário | 4 |
| UC16 | Definir orçamento mensal | Usuário | 4 |
| UC19 a UC21 | Área administrativa | Administrador | 4 |

## Detalhe dos casos de uso

### UC01 · Ver página inicial

- **Ator:** Visitante
- **Fluxo principal:** acessa o site → vê a apresentação do produto, como funciona e os recursos → escolhe "Criar conta" ou "Entrar".

### UC02 · Criar conta

- **Ator:** Visitante
- **Fluxo principal:** informa nome, e-mail e senha (telefone e nascimento são opcionais) → o sistema valida os dados → cria o usuário com perfil `user` e status `active` → abre o painel.
- **Fluxos alternativos:**
  - E-mail já cadastrado → mensagem "Já existe uma conta com este e-mail" (RN001).
  - Senha com menos de 8 caracteres → erro no campo senha (RN002).

### UC03 · Entrar

- **Ator:** Visitante
- **Fluxo principal:** informa e-mail e senha → o sistema confere o hash da senha → devolve um token JWT → abre o painel ou a página que a pessoa tentou abrir antes.
- **Fluxos alternativos:**
  - E-mail ou senha incorretos → mensagem única, sem revelar qual dos dois está errado.
  - Conta desativada → acesso negado (RN007).
  - Mais de 10 tentativas erradas em 15 minutos → bloqueio temporário.

### UC10 · Pagar ou receber lançamento

- **Ator:** Usuário
- **Fluxo principal:** escolhe um lançamento pendente → clica em "Pagar" (despesa) ou "Receber" (receita) → confirma a data e a conta → o sistema marca como pago/recebido, grava a data e cria a movimentação na conta, tudo numa única transação do banco → o saldo da conta é atualizado.
- **Fluxos alternativos:**
  - Lançamento já pago, recebido ou cancelado → recusado, sem gerar outra movimentação (RN039).
  - Conta desativada → recusado.
  - Cancelar um lançamento efetivado → o sistema cria a movimentação contrária (estorno) e o saldo volta ao valor anterior (RN030, RN038).

### UC18 · Sair

- **Ator:** Usuário
- **Fluxo principal:** clica em sair → o token é apagado do navegador → volta para a tela de login.
