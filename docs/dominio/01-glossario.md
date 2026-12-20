# 1. Glossário (linguagem ubíqua)

Todo mundo (código, banco, conversa com o usuário) usa as mesmas palavras com o mesmo significado.

| Termo | Significado |
|---|---|
| **Pedido** | Intenção de venda de um cliente, com um ou mais itens |
| **Item do pedido** | Produto + quantidade + preço unitário congelado no momento em que foi adicionado |
| **Produto** | Cadastro do que se vende (código, descrição, preço de tabela) |
| **Cliente** | Cadastro de quem compra |
| **Saldo físico** | Quantidade que existe de fato no depósito |
| **Reservado** | Quantidade comprometida com pedidos aprovados que ainda não foram faturados |
| **Disponível** | Saldo físico − reservado. É o que pode ser vendido |
| **Reserva** | Vínculo entre um pedido e a quantidade separada de cada produto |
| **Faturamento** | Momento em que a venda se concretiza: a reserva vira baixa de estoque |
| **Entrada** | Aumento do saldo físico (compra, ajuste) |

## Observações

- **Disponível é calculado**, nunca digitado. É um ótimo candidato a read model (`estoque_disponivel`), porque a tela de pedido consulta isso o tempo todo.
- **Preço congelado**: alterar o preço de tabela do Produto não muda pedidos já montados.

## Nomes no código

O código é escrito em inglês. Para a linguagem ubíqua continuar valendo, cada termo tem **um único nome** no código, definido aqui. Na dúvida, esta tabela manda.

### Conceitos

| Domínio | Código |
|---|---|
| Pedido | `Order` |
| Item do pedido | `OrderItem` |
| Produto | `Product` |
| Cliente | `Customer` |
| EstoqueProduto | `ProductStock` |
| Saldo físico | `onHand` |
| Reservado | `reserved` |
| Disponível | `available` |
| Reserva | `Reservation` |
| Faturamento | `Invoicing` |
| Entrada | `StockEntry` |
| Preço unitário | `unitPrice` |
| Preço de tabela | `listPrice` (`listPriceCents` na API e `list_price_cents` no banco) |
| Valor em dinheiro | `Money` (value object em centavos, nunca negativo) |
| Versão (locking otimista) | `version` |

### Estados do pedido

| Domínio | Código |
|---|---|
| Rascunho | `Draft` |
| Em reserva | `PendingReservation` |
| Aprovado | `Approved` |
| Faturado | `Invoiced` |
| Cancelado | `Cancelled` |

### Commands e eventos

| Command (domínio) | Command (código) | Evento(s) (código) |
|---|---|---|
| CriarPedido | `CreateOrder` | `OrderCreated` |
| AdicionarItem | `AddItem` | `ItemAdded` |
| RemoverItem | `RemoveItem` | `ItemRemoved` |
| SolicitarAprovacao | `RequestApproval` | `ApprovalRequested` |
| ConfirmarAprovacao | `ConfirmApproval` | `OrderApproved`, `ApprovalDiscarded` |
| RecusarAprovacao | `RejectApproval` | `ApprovalRejected` |
| Faturar | `InvoiceOrder` | `OrderInvoiced` |
| Cancelar | `CancelOrder` | `OrderCancelled` |
| ReservarEstoque | `ReserveStock` | `StockReserved`, `ReservationRejected` |
| LiberarReserva | `ReleaseReservation` | `ReservationReleased` |
| BaixarEstoque | `DeductStock` | `StockDeducted` |
| RegistrarEntrada | `RegisterStockEntry` | `StockEntryRegistered` |

### Read models

| Domínio | Tabela |
|---|---|
| pedidos_resumo | `order_summaries` |
| pedido_detalhe | `order_details` |
| estoque_disponivel | `stock_availability` |
| dashboard_vendas | `sales_dashboard` |
