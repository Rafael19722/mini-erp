# mini-erp

Mini-ERP de **Pedidos + Estoque** construído para praticar **CQRS**, **DDD** e **arquitetura orientada a eventos**, evoluindo em etapas.

O domínio é pequeno de propósito, mas tem regra de verdade: pedido nasce como rascunho, só é aprovado se houver estoque, aprovar reserva o estoque, cancelar libera a reserva e faturar dá baixa.

## Stack

- TypeScript + NestJS 12 (`@nestjs/cqrs`)
- PostgreSQL 16 com [Kysely](https://kysely.dev) ([ADR 0004](docs/adr/0004-kysely-para-persistencia.md))
- Vitest, oxlint, Prettier
- Fila de mensagens real a partir da etapa 4

## Como rodar

Requisitos: Node 20.12+ e Docker (ou um PostgreSQL 16 local).

```bash
npm install
docker compose up -d
cp .env.example .env
cp .env.test.example .env.test
npm run db:migrate
npm run start:dev
```

`GET http://localhost:3000/health` deve responder `{"status":"ok"}`.

| Comando | O que faz |
|---|---|
| `npm test` | Testes unitários (domínio, sem banco) |
| `npm run test:e2e` | Testes e2e contra o banco de teste (aplica as migrations antes) |
| `npm run lint` | oxlint com checagem de tipos |
| `npm run db:migrate` | Aplica as migrations no banco do `.env` |

Os testes e2e se recusam a rodar se o nome do banco não terminar em `_test`.

## API

| Método | Rota | O que faz |
|---|---|---|
| `POST` | `/customers` | Cadastra cliente |
| `GET` / `PATCH` | `/customers`, `/customers/:id` | Lista, consulta e altera clientes |
| `POST` | `/products` | Cadastra produto |
| `GET` / `PATCH` | `/products`, `/products/:id` | Lista, consulta e altera produtos |
| `GET` | `/orders?status=&limit=&offset=` | Lista pedidos com cliente, quantidade de itens e total (`ListOrders`) |
| `GET` | `/orders/:id` | Detalhe do pedido com itens (`GetOrderDetail`) |
| `POST` | `/orders` | Cria pedido em rascunho (`CreateOrder`) |
| `POST` | `/orders/:id/items` | Adiciona item com o preço de tabela atual (`AddItem`) |
| `DELETE` | `/orders/:id/items/:productId` | Remove item (`RemoveItem`) |
| `POST` | `/orders/:id/approval-request` | Solicita aprovação (`RequestApproval`), responde `202` |
| `POST` | `/orders/:id/invoice` | Fatura (`InvoiceOrder`) |
| `POST` | `/orders/:id/cancel` | Cancela (`CancelOrder`) |
| `GET` | `/stock`, `/stock/:productId` | Saldo físico, reservado e disponível (`GetStockAvailability`) |
| `POST` | `/stock/:productId/entries` | Registra entrada de estoque (`RegisterStockEntry`) |

`ConfirmApproval`, `RejectApproval`, `ReserveStock`, `ReleaseReservation` e `DeductStock` são commands internos, sem rota: a partir da etapa 2 quem os dispara é a saga, reagindo aos eventos.

Erros de domínio respondem `{ statusCode, code, message }`: `404` para recurso inexistente, `409` para transição de status inválida e `422` para as demais regras.

## Roteiro

Cada etapa é desenvolvida em PRs, fechada com uma **tag** (`etapa-N`) e uma **release** com o que foi aprendido e os trade-offs. Para ver o que uma etapa mudou: `compare/etapa-N...etapa-M`.

| Etapa | Tema | Status |
|---|---|---|
| 0 | **Domínio no papel**: regras, commands e eventos antes de codar | ✅ |
| 1 | **CQRS nível 1**: commands, handlers, agregados com invariantes, queries em SQL direto, testes de domínio | 🚧 |
| 2 | **Eventos de domínio**: dispatcher em memória, sagas entre Pedido e Estoque | ⏳ |
| 3 | **Read model + outbox**: tabelas de leitura, outbox, worker e projetores idempotentes | ⏳ |
| 4 | **Mensageria real**: fila de verdade, consistência eventual na prática | ⏳ |
| 5 | **Demo**: dashboard lendo só do read model, rebuild de projeção, README com trade-offs | ⏳ |

O acompanhamento de cada etapa fica nas [milestones](../../milestones).

## Documentação

- [Modelo de domínio](docs/dominio/) (etapa 0)
- [Decisões de arquitetura (ADRs)](docs/adr/)
