# Arquitetura

## Stack

| Camada | Tecnologia |
|---|---|
| Frontend | React 19 + Vite, React Router, Axios, CSS Modules, Lucide (ícones) |
| Backend | Node.js + Express 5, Sequelize 6, Zod, JWT, bcrypt, Helmet, express-rate-limit |
| Banco | PostgreSQL, com migrations e seeders do Sequelize CLI |
| Testes | Jest + Supertest |
| Publicação (Parte 3) | Frontend no Netlify, API e PostgreSQL no Render |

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
│   │   ├── middlewares/       # autenticação, validação, rate limit, erros
│   │   ├── modules/
│   │   │   ├── auth/          # auth.routes · auth.controller · auth.service · auth.validator · auth.token
│   │   │   ├── users/         # users.model
│   │   │   ├── accounts/      # accounts.model (rotas na Parte 2)
│   │   │   ├── categories/    # categories.model
│   │   │   ├── transactions/  # transactions.model
│   │   │   └── movements/     # movements.model
│   │   ├── utils/             # AppError
│   │   ├── routes.js          # junta as rotas dos módulos em /api
│   │   ├── app.js             # configuração do Express
│   │   └── server.js          # sobe o servidor
│   └── tests/                 # testes de integração da API
├── frontend/
│   └── src/
│       ├── components/        # Button · TextField · Logo · Reveal · ... (cada um com seu .module.css)
│       ├── contexts/auth/     # sessão do usuário
│       ├── hooks/             # useCountUp
│       ├── layouts/           # AppLayout (menu lateral) · AuthLayout (login e cadastro)
│       ├── pages/             # home · login · register · dashboard · ...
│       ├── routes/            # rotas públicas e privadas
│       ├── services/api/      # cliente HTTP (Axios)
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

## Endpoints da Parte 1

| Método | Endpoint | Protegido | Descrição |
|---|---|---|---|
| GET | `/api/health` | Não | Verifica se a API está no ar |
| POST | `/api/auth/register` | Não | Cria a conta e já devolve o token |
| POST | `/api/auth/login` | Não | Entra e devolve o token |
| GET | `/api/auth/me` | Sim | Dados do usuário autenticado |

O logout é feito no frontend, apagando o token.

### Formato dos erros

Todos os erros da API seguem o mesmo formato:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Confira os dados enviados.",
    "details": [{ "field": "password", "message": "A senha precisa ter no mínimo 8 caracteres." }]
  }
}
```

| Status | Quando |
|---|---|
| 401 | Sem token, token inválido ou expirado, credenciais erradas |
| 403 | Conta desativada (`ACCOUNT_INACTIVE`) ou perfil sem permissão |
| 409 | E-mail já cadastrado (`EMAIL_IN_USE`) |
| 422 | Dados inválidos (`VALIDATION_ERROR`) |
| 429 | Muitas tentativas de login ou cadastro |

## Segurança

- Senhas com **bcrypt** (custo 12). O hash nunca sai pela API.
- **JWT** assinado, com validade configurável (`JWT_EXPIRES_IN`).
- Toda requisição autenticada recarrega o usuário do banco: uma conta desativada perde o acesso na hora, mesmo com um token ainda válido.
- O login responde com a mesma mensagem e o mesmo tempo para e-mail inexistente e senha errada, para não revelar quais e-mails estão cadastrados.
- **Rate limit:** 10 tentativas de login erradas a cada 15 minutos e 20 cadastros por hora, por IP.
- **Helmet** (cabeçalhos de segurança), **CORS** só para o endereço do frontend, corpo JSON limitado a 100 kB.
- **Zod** descarta campos inesperados: não dá para se cadastrar como `admin` enviando `role` no corpo.
- O Sequelize usa consultas parametrizadas (proteção contra SQL Injection).
- Segredos ficam no `.env`, que não vai para o GitHub.
