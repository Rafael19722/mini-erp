# 3. Ciclo de vida do pedido

```mermaid
stateDiagram-v2
    [*] --> Rascunho: CriarPedido

    Rascunho --> Rascunho: AdicionarItem / RemoverItem
    Rascunho --> EmReserva: SolicitarAprovacao

    EmReserva --> Aprovado: ConfirmarAprovacao<br/>(após EstoqueReservado)
    EmReserva --> Rascunho: RecusarAprovacao<br/>(após ReservaRecusada)

    Aprovado --> Faturado: Faturar

    Rascunho --> Cancelado: Cancelar
    EmReserva --> Cancelado: Cancelar
    Aprovado --> Cancelado: Cancelar

    Faturado --> [*]
    Cancelado --> [*]
```

| Estado | Significado | Editável? |
|---|---|---|
| **Rascunho** | Pedido sendo montado | Sim |
| **Em reserva** | Aprovação solicitada, aguardando resposta do estoque | Não |
| **Aprovado** | Estoque reservado | Não |
| **Faturado** | Venda concretizada, estoque baixado. Estado final | Não |
| **Cancelado** | Pedido descartado, reserva (se houver) liberada. Estado final | Não |

## Por que existe "Em reserva"?

É um estado que só existe por causa da arquitetura. Como `Pedido` e `EstoqueProduto` são agregados diferentes, aprovar não acontece numa transação só: o pedido pede a reserva, espera a resposta do estoque e só então é aprovado ou volta para rascunho.

Isso é o desacoplamento aparecendo no modelo de negócio, e é uma decisão consciente (ver [políticas](06-politicas.md)).

## Cancelar durante "Em reserva"

É permitido. Como a resposta do estoque pode chegar depois do cancelamento, a saga precisa compensar liberando uma reserva que ficou órfã. Ver [ADR 0003](../adr/0003-cancelamento-em-reserva-com-compensacao.md).
