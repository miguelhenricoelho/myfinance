# MyFinance

**Sua vida financeira organizada em um só lugar.**

Aplicação web full stack de gestão financeira pessoal: contas, receitas, despesas, cartões, metas e orçamentos, com dashboard e relatórios.

![Página inicial](docs/telas/pagina-inicial.png)

## Stack

| Camada | Tecnologias |
|---|---|
| Frontend | React + Vite, React Router, Axios, CSS Modules |
| Backend | Node.js + Express, Sequelize, Zod, JWT, bcrypt |
| Banco | PostgreSQL |
| Testes | Jest + Supertest |

## Andamento

| Parte | Branch | Conteúdo | Status |
|---|---|---|---|
| 1 | `dev-1` | Planejamento e modelagem, estrutura do projeto, autenticação | ✅ Entregue |
| 2 | `dev-2` | Contas, categorias, receitas, despesas, dashboard e relatórios | ⏳ |
| 3 | `dev-3` | Cartões, parcelas, recorrências, transferências, metas, orçamentos, testes e deploy | ⏳ |

## Documentação

- [Requisitos e regras de negócio](docs/requisitos.md)
- [Casos de uso](docs/casos-de-uso.md)
- [Diagrama entidade-relacionamento](docs/der.md)
- [Arquitetura, endpoints e segurança](docs/arquitetura.md)
- [Protótipo e identidade visual](docs/prototipo/)

## Como rodar na sua máquina

### Pré-requisitos

- [Node.js](https://nodejs.org) 20 ou mais recente
- [PostgreSQL](https://www.postgresql.org/download/) 14 ou mais recente, rodando na porta 5432

### 1. Clonar

```bash
git clone https://github.com/miguelhenricoelho/myfinance.git
cd myfinance
git checkout dev-1
```

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env
```

Abra o `.env` e ajuste:

- `DB_USER` e `DB_PASSWORD`: o usuário e a senha do seu PostgreSQL
- `JWT_SECRET`: qualquer texto longo e aleatório
- `ADMIN_PASSWORD`: a senha do administrador que o seeder vai criar (mínimo 8 caracteres)

Depois crie os bancos, as tabelas e os dados iniciais:

```bash
npm run db:create                    # cria o banco myfinance
npm run db:create:test               # cria o banco myfinance_test (para os testes)
npm run db:migrate                   # cria as tabelas
npm run db:seed                      # categorias padrão e usuário administrador
npm run dev                          # API em http://localhost:3333/api
```

### 3. Frontend

Em outro terminal, a partir da raiz do projeto:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev                          # app em http://localhost:5173
```

### 4. Testes

```bash
cd backend
npm test
```

## Scripts do backend

| Comando | O que faz |
|---|---|
| `npm run dev` | Sobe a API com recarregamento automático |
| `npm start` | Sobe a API (produção) |
| `npm run db:create` / `db:create:test` | Cria o banco de desenvolvimento / de testes |
| `npm run db:migrate` | Aplica as migrations |
| `npm run db:migrate:undo` | Desfaz todas as migrations |
| `npm run db:seed` | Insere categorias padrão e o administrador |
| `npm run db:reset` | Recria o banco do zero com os dados iniciais |
| `npm test` | Roda os testes de integração |

## Telas

| Login | Cadastro |
|---|---|
| ![Login](docs/telas/login.png) | ![Cadastro](docs/telas/cadastro.png) |

| Painel | Celular |
|---|---|
| ![Painel](docs/telas/dashboard.png) | ![Menu no celular](docs/telas/celular-menu.png) |

## Fluxo de branches

```
main  ←  dev  ←  dev-1 · dev-2 · dev-3
```

Cada parte é desenvolvida na sua branch, entra na `dev` por pull request e vai para a `main` depois de aprovada.
