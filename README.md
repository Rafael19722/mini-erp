<h1 align="center">mini-erp</h1>

<p align="center">
  Pedidos e estoque com DDD, CQRS e eventos.
</p>

<p align="center">
  <strong>Português</strong> · <a href="README.en.md">English</a> · <a href="docs/api.md">Rotas</a> · <a href="docs/dominio/">Domínio</a> · <a href="docs/adr/">Decisões (ADRs)</a>
</p>

<p align="center">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white">
  <img alt="NestJS" src="https://img.shields.io/badge/NestJS-E0234E?logo=nestjs&logoColor=white">
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white">
  <img alt="Vitest" src="https://img.shields.io/badge/Vitest-6E9F18?logo=vitest&logoColor=white">
  <img alt="Docker" src="https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white">
</p>

Dez pedidos disputam cinco unidades no mesmo instante. O que impede o estoque de ficar negativo?

Este projeto é um domínio pequeno de propósito, feito para estudar esse tipo de problema. Ele cresce em etapas, e está na **etapa 2 de 5**.

## A vida de um pedido

```mermaid
stateDiagram-v2
    state "Rascunho" as D
    state "Em reserva" as R
    state "Aprovado" as A
    state "Faturado" as I
    state "Cancelado" as C
    [*] --> D
    D --> R: pede aprovação
    R --> A: estoque reservado
    R --> D: faltou estoque
    A --> I: fatura
    D --> C
    R --> C
    A --> C
```

Aprovar reserva o estoque, cancelar libera a reserva, e faturar dá baixa.

> [!NOTE]
> Os eventos já são publicados, mas a saga que liga pedido e estoque ainda está em construção. Pela API, um pedido que pede aprovação para em "Em reserva".

## Arquitetura

```mermaid
flowchart LR
    H["HTTP"] -->|command| CH["Handlers"]
    CH --> AG["Agregados<br/>Order · ProductStock"]
    AG --> RE["Repositórios"]
    RE --> DB[("PostgreSQL")]
    CH -->|eventos de estoque| EV["Event bus"]
    RE -->|eventos de pedido, após o commit| EV
    EV -.->|etapa 2, em construção| SG["Saga"]
    SG -.-> CH
    H -->|query| Q["Consultas em SQL"]
    Q --> DB
```

Os agregados não conhecem banco nem HTTP, então as regras são testadas sem infraestrutura.

## Decisões que podiam ter sido outras

<details>
<summary><strong>Conferir a versão em vez de travar a linha</strong></summary>
<br>

Cada agregado tem uma versão. Se outra operação gravou antes, a gravação falha, e o caso de uso recomeça do zero, com até 3 tentativas. Depois disso, a API responde `409`. [ADR 0002](docs/adr/0002-locking-otimista.md)

</details>

<details>
<summary><strong>Ler tudo do mesmo instante</strong></summary>
<br>

Com duas leituras soltas, a versão podia ser nova e as reservas, antigas. Gravar assim apagava a reserva de outro pedido. O CI pegou isso como uma falha intermitente, e agora tudo é lido em uma transação `REPEATABLE READ`. [ADR 0002](docs/adr/0002-locking-otimista.md)

</details>

<details>
<summary><strong>Reservar tudo ou nada</strong></summary>
<br>

Um pedido com três produtos altera três agregados na mesma transação. Isso quebra a regra clássica do DDD de um agregado por transação, mas evita reservas pela metade enquanto tudo está no mesmo banco. [ADR 0001](docs/adr/0001-reserva-multi-item-pragmatica.md)

</details>

<details>
<summary><strong>Compensar em vez de bloquear</strong></summary>
<br>

Cancelar enquanto o estoque ainda responde deixaria uma reserva órfã. O desenho aceita o cancelamento e libera a reserva que chegar depois. [ADR 0003](docs/adr/0003-cancelamento-em-reserva-com-compensacao.md)

</details>

## Como rodar

Você precisa de Node 20.12 ou mais novo e Docker.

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

Se deu certo, http://localhost:3000/health responde `{"status":"ok"}`.

| Comando | O que faz |
|---|---|
| `npm test` | Testes unitários, sem banco |
| `npm run test:e2e` | Testes e2e, incluindo os de concorrência |
| `npm run lint` | Lint com checagem de tipos |

Os testes e2e apagam os dados do banco de teste, e por isso se recusam a rodar se o nome dele não terminar em `_test`.

## Etapas

| Etapa | Tema | Status |
|---|---|---|
| 0 | Domínio no papel, antes do código | ✅ |
| 1 | Commands, agregados e consultas em SQL | ✅ |
| 2 | Eventos de domínio e saga entre pedido e estoque | 🚧 |
| 3 | Tabelas de leitura e outbox | ⏳ |
| 4 | Fila de mensagens de verdade | ⏳ |
| 5 | Dashboard e reconstrução das leituras | ⏳ |

Cada etapa concluída vira uma [release](https://github.com/Rafael19722/mini-erp/releases) com o que foi aprendido. O andamento fica nas [milestones](https://github.com/Rafael19722/mini-erp/milestones).

## O que isso não resolve

- Se o processo cair entre gravar e publicar, o evento se perde. A outbox da etapa 3 existe para isso.
- Com muita disputa pelo mesmo produto, um pedido pode esgotar as tentativas mesmo havendo saldo.
- Não há login nem controle de acesso.
- Nota fiscal, devolução, desconto e múltiplos depósitos estão [fora do escopo](docs/dominio/09-fora-do-escopo.md).

## Autor

**Rafael Rangel** · [Portfólio](https://portifolio.rafaelrangelalmeida.com/#mini-erp) · [LinkedIn](https://www.linkedin.com/in/rafael-rangel1/) · [GitHub](https://github.com/Rafael19722)
