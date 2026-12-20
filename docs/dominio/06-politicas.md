# 6. Políticas: como os agregados conversam

Políticas reagem a eventos e disparam commands. No `@nestjs/cqrs` elas são implementadas como **Sagas**. Essa troca de eventos com compensação é o padrão **Saga / Process Manager**.

| Quando | Então | Observação |
|---|---|---|
| `AprovacaoSolicitada` | `ReservarEstoque` | Com os itens do pedido |
| `EstoqueReservado` | `ConfirmarAprovacao` | |
| `ReservaRecusada` | `RecusarAprovacao` | Com o motivo: qual produto faltou |
| `PedidoCancelado` (estava Em reserva ou Aprovado) | `LiberarReserva` | Compensação |
| `AprovacaoDescartada` | `LiberarReserva` | Compensação da reserva órfã |
| `PedidoFaturado` | `BaixarEstoque` | |

## Fluxo feliz

```mermaid
sequenceDiagram
    actor U as Usuário
    participant P as Pedido
    participant S as Saga
    participant E as EstoqueProduto

    U->>P: SolicitarAprovacao
    P-->>S: AprovacaoSolicitada
    S->>E: ReservarEstoque
    E-->>S: EstoqueReservado
    S->>P: ConfirmarAprovacao
    P-->>U: PedidoAprovado
```

## Cancelamento durante a reserva (compensação)

Cancelar em **Em reserva** é permitido ([ADR 0003](../adr/0003-cancelamento-em-reserva-com-compensacao.md)). As duas políticas de compensação cobrem qualquer ordem de chegada das mensagens:

| Ordem | O que acontece |
|---|---|
| Cancela **antes** do estoque processar | `PedidoCancelado` → `LiberarReserva` (nada a liberar, no-op). Depois o estoque reserva → `EstoqueReservado` → `ConfirmarAprovacao` encontra Cancelado → `AprovacaoDescartada` → `LiberarReserva` ✅ |
| Cancela **depois** do estoque reservar | `PedidoCancelado` (estava Em reserva) → `LiberarReserva` ✅. O `EstoqueReservado` em trânsito gera `AprovacaoDescartada` → `LiberarReserva` de novo (idempotente) ✅ |
| Cancela **depois** de aprovado | `PedidoCancelado` (estava Aprovado) → `LiberarReserva` ✅ |

```mermaid
sequenceDiagram
    actor U as Usuário
    participant P as Pedido
    participant S as Saga
    participant E as EstoqueProduto

    U->>P: SolicitarAprovacao
    P-->>S: AprovacaoSolicitada
    U->>P: Cancelar
    P-->>S: PedidoCancelado (estava Em reserva)
    S->>E: LiberarReserva (no-op, ainda não reservou)
    S->>E: ReservarEstoque
    E-->>S: EstoqueReservado
    S->>P: ConfirmarAprovacao
    P-->>S: AprovacaoDescartada (pedido Cancelado)
    S->>E: LiberarReserva
    E-->>S: ReservaLiberada
```

A idempotência de `LiberarReserva` no domínio é o que deixa a compensação simples: disparar a mais nunca causa dano.

## A pegadinha do pedido com vários itens

Se o pedido tem 3 produtos, a reserva envolve 3 agregados `EstoqueProduto`. E se o 3º não tiver saldo?

- **Puro:** reserva item a item; se algum falhar, a saga compensa liberando os já reservados.
- **Pragmático:** o handler de `ReservarEstoque` altera os 3 numa transação só, com locking otimista.

Escolhido: **pragmático**. Ver [ADR 0001](../adr/0001-reserva-multi-item-pragmatica.md).

## Entrega duplicada

A partir da etapa 4, mensagens chegam *at-least-once*. Os commands internos precisam tolerar duplicata: `ReservarEstoque` e `LiberarReserva` já são idempotentes por regra de domínio; os demais são tratados pelos consumidores idempotentes da etapa 3/4.
