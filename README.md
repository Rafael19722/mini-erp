# mini-erp

Mini-ERP de **Pedidos + Estoque** construído para praticar **CQRS**, **DDD** e **arquitetura orientada a eventos**, evoluindo em etapas.

O domínio é pequeno de propósito, mas tem regra de verdade: pedido nasce como rascunho, só é aprovado se houver estoque, aprovar reserva o estoque, cancelar libera a reserva e faturar dá baixa.

## Stack planejada

- TypeScript + NestJS (`@nestjs/cqrs`)
- PostgreSQL
- Fila de mensagens real a partir da etapa 4

## Roteiro

Cada etapa é desenvolvida em PRs, fechada com uma **tag** (`etapa-N`) e uma **release** com o que foi aprendido e os trade-offs. Para ver o que uma etapa mudou: `compare/etapa-N...etapa-M`.

| Etapa | Tema | Status |
|---|---|---|
| 0 | **Domínio no papel**: regras, commands e eventos antes de codar | 🚧 |
| 1 | **CQRS nível 1**: commands, handlers, agregados com invariantes, queries em SQL direto, testes de domínio | ⏳ |
| 2 | **Eventos de domínio**: dispatcher em memória, sagas entre Pedido e Estoque | ⏳ |
| 3 | **Read model + outbox**: tabelas de leitura, outbox, worker e projetores idempotentes | ⏳ |
| 4 | **Mensageria real**: fila de verdade, consistência eventual na prática | ⏳ |
| 5 | **Demo**: dashboard lendo só do read model, rebuild de projeção, README com trade-offs | ⏳ |

O acompanhamento de cada etapa fica nas [milestones](../../milestones).

## Documentação

- [Modelo de domínio](docs/dominio/) (etapa 0)
- [Decisões de arquitetura (ADRs)](docs/adr/)
