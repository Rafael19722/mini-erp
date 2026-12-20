# 8. Read models (lado de leitura)

O que as telas precisam ler, definido antes de existir tela.

| Read model | Alimentado por | Usado em |
|---|---|---|
| `pedidos_resumo` | Todos os eventos de Pedido | Lista com número, cliente, status, total, data |
| `pedido_detalhe` | Eventos de Pedido | Tela do pedido, com itens já com nome do produto |
| `estoque_disponivel` | Eventos de Estoque | Consulta de saldo ao montar o pedido |
| `dashboard_vendas` | `PedidoFaturado`, `PedidoCancelado` | Totais por dia, ticket médio, cancelamentos |

## Desnormalização

O `pedido_detalhe` guarda o **nome do produto copiado**. No lado de escrita o item só tem `produtoId`; no de leitura a informação é desnormalizada para não precisar de join.

## Evolução

- **Etapa 1:** queries em SQL direto nas tabelas de escrita (sem read model ainda).
- **Etapa 3:** as tabelas acima passam a existir, alimentadas por projetores idempotentes a partir da outbox.
- **Etapa 5:** endpoint que reconstrói uma projeção do zero.
