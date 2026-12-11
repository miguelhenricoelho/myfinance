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
| UC02 | Criar conta | Visitante | 1 (tela) · Autenticação |
| UC03 | Entrar | Visitante | 1 (tela) · Autenticação |
| UC18 | Sair | Usuário | Autenticação |
| UC05 | Ver dashboard | Usuário | 1 (estrutura) · 2 (indicadores) |
| UC06 | Gerenciar perfil | Usuário | 2 |
| UC07 | Gerenciar contas financeiras | Usuário | 2 |
| UC08 | Gerenciar categorias | Usuário | 2 |
| UC09 | Registrar receitas e despesas | Usuário | 2 |
| UC10 | Pagar ou receber lançamento | Usuário | 2 |
| UC17 | Consultar e exportar relatórios | Usuário | 2 |
| UC04 | Recuperar senha | Visitante | 3 |
| UC11 | Transferir entre contas | Usuário | 3 |
| UC12 | Gerenciar cartões e faturas | Usuário | 3 |
| UC13 | Registrar compra parcelada | Usuário | 3 |
| UC14 | Gerenciar despesas recorrentes | Usuário | 3 |
| UC15 | Gerenciar metas e aportes | Usuário | 3 |
| UC16 | Definir orçamento mensal | Usuário | 3 |
| UC19 a UC21 | Área administrativa | Administrador | 3 |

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
- **Na Parte 1:** a tela existe e valida os campos; a gravação no banco entra junto com a autenticação.

### UC03 · Entrar

- **Ator:** Visitante
- **Fluxo principal:** informa e-mail e senha → o sistema confere os dados → abre o painel.
- **Fluxos alternativos:**
  - E-mail ou senha incorretos → mensagem única, sem revelar qual dos dois está errado.
  - Conta desativada → acesso negado (RN007).
- **Na Parte 1:** a tela existe e valida os campos; a verificação na API entra junto com a autenticação.
