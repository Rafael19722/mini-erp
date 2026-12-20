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
