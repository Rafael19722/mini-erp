<h1 align="center">mini-erp</h1>

<p align="center">
  Orders and stock with DDD, CQRS and events.
</p>

<p align="center">
  <a href="README.md">Português</a> · <strong>English</strong> · <a href="docs/api.md">Routes (Portuguese)</a> · <a href="docs/dominio/">Domain (Portuguese)</a> · <a href="docs/adr/">Decisions (ADRs, Portuguese)</a>
</p>

<p align="center">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white">
  <img alt="NestJS" src="https://img.shields.io/badge/NestJS-E0234E?logo=nestjs&logoColor=white">
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white">
  <img alt="Vitest" src="https://img.shields.io/badge/Vitest-6E9F18?logo=vitest&logoColor=white">
  <img alt="Docker" src="https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white">
</p>

Ten orders compete for five units at the same moment. What keeps stock from going negative?

This project is a deliberately small domain, built to study that kind of problem. It grows in stages, and is at **stage 2 of 5**.

## The life of an order

```mermaid
stateDiagram-v2
    state "Draft" as D
    state "Pending reservation" as R
    state "Approved" as A
    state "Invoiced" as I
    state "Cancelled" as C
    [*] --> D
    D --> R: requests approval
    R --> A: stock reserved
    R --> D: not enough stock
    A --> I: invoices
    D --> C
    R --> C
    A --> C
```

Approving reserves stock, cancelling releases the reservation, and invoicing deducts it.

> [!NOTE]
> Events are already published, but the saga connecting orders and stock is still being built. Through the API, an order that requests approval stops at "Pending reservation".

## Architecture

```mermaid
flowchart LR
    H["HTTP"] -->|command| CH["Handlers"]
    CH --> AG["Aggregates<br/>Order · ProductStock"]
    AG --> RE["Repositories"]
    RE --> DB[("PostgreSQL")]
    CH -->|stock events| EV["Event bus"]
    RE -->|order events, after commit| EV
    EV -.->|stage 2, in progress| SG["Saga"]
    SG -.-> CH
    H -->|query| Q["SQL queries"]
    Q --> DB
```

Aggregates know nothing about the database or HTTP, so the rules are tested without infrastructure.

## Decisions that could have gone another way

<details>
<summary><strong>Check the version instead of locking the row</strong></summary>
<br>

Every aggregate has a version. If another operation saved first, the write fails and the use case starts over, up to 3 attempts. After that, the API returns `409`. [ADR 0002](docs/adr/0002-locking-otimista.md) (Portuguese)

</details>

<details>
<summary><strong>Read everything from one instant</strong></summary>
<br>

With two separate reads, the version could be new while the reservations were old. Saving that erased another order's reservation. CI caught it as an intermittent failure, and now everything is read in one `REPEATABLE READ` transaction. [ADR 0002](docs/adr/0002-locking-otimista.md) (Portuguese)

</details>

<details>
<summary><strong>Reserve all or nothing</strong></summary>
<br>

An order with three products changes three aggregates in one transaction. That breaks the classic DDD rule of one aggregate per transaction, but avoids half-made reservations while everything shares a database. [ADR 0001](docs/adr/0001-reserva-multi-item-pragmatica.md) (Portuguese)

</details>

<details>
<summary><strong>Compensate instead of blocking</strong></summary>
<br>

Cancelling while stock is still responding would leave an orphan reservation. The design accepts the cancellation and releases any reservation that arrives later. [ADR 0003](docs/adr/0003-cancelamento-em-reserva-com-compensacao.md) (Portuguese)

</details>

## Running it

You need Node 20.12 or newer and Docker.

```bash
git clone https://github.com/Rafael19722/mini-erp.git
cd mini-erp
npm install
docker compose up -d
cp .env.example .env
cp .env.test.example .env.test
npm run db:migrate
npm run start:dev
```

If it worked, http://localhost:3000/health returns `{"status":"ok"}`.

| Command | What it does |
|---|---|
| `npm test` | Unit tests, no database |
| `npm run test:e2e` | E2E tests, including concurrency |
| `npm run lint` | Type-aware lint |

The e2e tests erase the test database, so they refuse to run unless its name ends in `_test`.

## Stages

| Stage | Topic | Status |
|---|---|---|
| 0 | Domain on paper, before the code | ✅ |
| 1 | Commands, aggregates and SQL queries | ✅ |
| 2 | Domain events and a saga between orders and stock | 🚧 |
| 3 | Read tables and outbox | ⏳ |
| 4 | A real message queue | ⏳ |
| 5 | Dashboard and rebuilding the read side | ⏳ |

Each finished stage becomes a [release](https://github.com/Rafael19722/mini-erp/releases) with what was learned. Progress is tracked in the [milestones](https://github.com/Rafael19722/mini-erp/milestones). Both are in Portuguese.

## What this does not solve

- If the process dies between saving and publishing, the event is lost. The stage 3 outbox exists for that.
- Under heavy contention for one product, an order can run out of attempts even when stock is available.
- There is no login or access control.
- Tax invoices, returns, discounts and multiple warehouses are [out of scope](docs/dominio/09-fora-do-escopo.md) (Portuguese).

## Author

**Rafael Rangel** · [Portfolio](https://portifolio.rafaelrangelalmeida.com/en/#mini-erp) · [LinkedIn](https://www.linkedin.com/in/rafael-rangel1/) · [GitHub](https://github.com/Rafael19722)
