# 5. Commands e eventos

Command é uma **intenção** (pode ser rejeitado). Evento é um **fato** (já aconteceu, não se discute).

## Pedido

| Command | Evento se aceito | Rejeita quando |
|---|---|---|
| `CriarPedido` | `PedidoCriado` | Cliente inexistente |
| `AdicionarItem` | `ItemAdicionado` | Não está em Rascunho; qtd ≤ 0; preço < 0 |
| `RemoverItem` | `ItemRemovido` | Não está em Rascunho; item não existe |
| `SolicitarAprovacao` | `AprovacaoSolicitada` | Sem itens; não está em Rascunho |
| `ConfirmarAprovacao`* | `PedidoAprovado`, ou `AprovacaoDescartada` se Cancelado | Qualquer outro estado que não Em reserva ou Cancelado |
| `RecusarAprovacao`* | `AprovacaoRecusada` | Não está Em reserva |
| `Faturar` | `PedidoFaturado` | Não está Aprovado |
| `Cancelar` | `PedidoCancelado` | Já Faturado ou Cancelado |

## Estoque

| Command | Evento se aceito | Rejeita quando |
|---|---|---|
| `ReservarEstoque`* | `EstoqueReservado` ou `ReservaRecusada` | Nunca lança erro: disponível insuficiente vira `ReservaRecusada` |
| `LiberarReserva`* | `ReservaLiberada` | Nunca (idempotente; sem reserva, nada acontece) |
| `BaixarEstoque`* | `EstoqueBaixado` | Reserva não encontrada |
| `RegistrarEntrada` | `EntradaRegistrada` | Qtd ≤ 0 |

\* **Commands internos**: quem dispara não é o usuário, é uma [política](06-politicas.md) reagindo a um evento.

## Publicação

Eventos são publicados **só depois do commit** da transação que gravou a mudança. Quem registra é o agregado; quem publica é o repositório (pedido) ou o handler (estoque, por pedido). Ver [ADR 0005](../adr/0005-eventos-de-dominio.md).

## Dados relevantes nos eventos

- `AprovacaoSolicitada` leva os itens (`productId`, `quantity`), para o estoque não precisar ler o Pedido.
- `ReservaRecusada` leva o motivo: quais produtos faltaram e quanto havia disponível.
- `PedidoCancelado` leva o **estado anterior**, para a política saber se precisa liberar reserva.
- `EstoqueReservado`, `ReservaLiberada` e `EstoqueBaixado` levam as quantidades por produto, para alimentar o read model `stock_availability`.
