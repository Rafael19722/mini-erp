# 8. Read models (lado de leitura)

O que as telas precisam ler, definido antes de existir tela.

| Read model | Tabela | Alimentado por | Usado em |
|---|---|---|---|
| Pedidos resumo | `order_summaries` | Todos os eventos de Pedido | Lista com número, cliente, status, total, data |
| Pedido detalhe | `order_details` | Eventos de Pedido | Tela do pedido, com itens já com nome do produto |
| Estoque disponível | `stock_availability` | Eventos de Estoque | Consulta de saldo ao montar o pedido |
| Dashboard de vendas | `sales_dashboard` | `PedidoFaturado`, `PedidoCancelado` | Totais por dia, ticket médio, cancelamentos |

## Desnormalização

O `order_details` guarda o **nome do produto copiado**. No lado de escrita o item só tem `productId`; no de leitura a informação é desnormalizada para não precisar de join.

## Evolução

- **Etapa 1:** queries em SQL direto nas tabelas de escrita (sem read model ainda). `ListOrders`, `GetOrderDetail` e `GetStockAvailability` leem com joins e agregações, sem passar por agregados nem repositórios. Limitações que o read model resolve:
  - total, quantidade de itens e reservado são recalculados a cada consulta (`sum`, `count`);
  - o detalhe mostra a descrição **atual** do produto, não a do momento da venda;
  - leitura e escrita disputam as mesmas tabelas.
- **Etapa 3:** as tabelas acima passam a existir, alimentadas por projetores idempotentes a partir da outbox.
- **Etapa 5:** endpoint que reconstrói uma projeção do zero.
