# Arquitetura

## Stack

| Camada | Tecnologia |
|---|---|
| Frontend | React 19 + Vite, React Router, Axios, CSS Modules, Lucide (ícones) |
| Backend | Node.js + Express 5, Sequelize 6, Helmet, CORS |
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
│   │   │   ├── seeders/       # categorias padrão
│   │   │   └── index.js       # instancia o Sequelize e carrega os models
│   │   ├── middlewares/       # tratamento de erros (novos middlewares entram por aqui)
│   │   ├── modules/
│   │   │   ├── users/         # users.model
│   │   │   ├── accounts/      # accounts.model (rotas, controller e service na Parte 2)
│   │   │   ├── categories/    # categories.model
│   │   │   ├── transactions/  # transactions.model
│   │   │   └── movements/     # movements.model
│   │   ├── utils/             # AppError
│   │   ├── routes.js          # junta as rotas dos módulos em /api
│   │   ├── app.js             # configuração do Express
│   │   └── server.js          # sobe o servidor
│   └── tests/                 # testes da API e da integridade do banco
├── frontend/
│   └── src/
│       ├── components/        # Button · TextField · Logo · Reveal · ... (cada um com seu .module.css)
│       ├── hooks/             # useCountUp
│       ├── layouts/           # AppLayout (menu lateral) · AuthLayout (login e cadastro)
│       ├── pages/             # home · login · register · dashboard · ...
│       ├── routes/            # rotas do React Router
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

## Endpoints da Parte 1

| Método | Endpoint | Protegido | Descrição |
|---|---|---|---|
| GET | `/api/health` | Não | Verifica se a API está no ar e se o banco responde |

Os módulos (contas, categorias, lançamentos...) entram em `routes.js` a partir da Parte 2, seguindo a seção 8 do briefing.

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
| 404 | Rota ou registro não encontrado |
| 409 | Registro duplicado ou em uso por outro registro |
| 422 | Dados inválidos (`VALIDATION_ERROR`) |
| 500 | Erro inesperado (a mensagem técnica só aparece fora de produção) |

## Segurança

- **Helmet** (cabeçalhos de segurança), **CORS** só para o endereço do frontend e corpo JSON limitado a 100 kB.
- Constraints no banco impedem dados inválidos mesmo se algum código falhar.
- IDs em UUID: não dá para adivinhar registros trocando um número na URL.
- O Sequelize usa consultas parametrizadas (proteção contra SQL Injection).
- Configurações sensíveis ficam no `.env`, que não vai para o GitHub.
- A autenticação dos usuários entra na sua própria etapa.
