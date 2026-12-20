# 4. Invariantes

As regras que o domínio protege. Toda violação é rejeitada com um **erro de domínio**, nunca com exceção genérica.

## Pedido

1. Só aceita adicionar, remover ou alterar item em **Rascunho**.
2. Não solicita aprovação sem pelo menos um item.
3. Quantidade do item > 0. Preço unitário ≥ 0.
4. O mesmo produto não se repete em dois itens: adicionar de novo **soma a quantidade**.
5. Só fatura se estiver **Aprovado**.
6. **Faturado** não cancela (isso seria devolução, que está fora do escopo).
7. Toda transição de estado fora do [diagrama](03-ciclo-de-vida.md) é rejeitada.
8. Exceção à regra 7: `ConfirmarAprovacao` num pedido **Cancelado** não é erro. O pedido continua Cancelado e emite `AprovacaoDescartada`, para que a saga libere a reserva órfã ([ADR 0003](../adr/0003-cancelamento-em-reserva-com-compensacao.md)).

## EstoqueProduto

1. Reservado nunca passa do saldo físico, ou seja, **disponível ≥ 0**.
2. Só existe **uma reserva por pedido**. Reservar de novo o mesmo pedido não faz nada (idempotência no próprio domínio).
3. Liberar uma reserva que não existe também não faz nada, sem erro.
4. A baixa por faturamento consome **exatamente** a quantidade reservada daquele pedido.
5. Entrada com quantidade ≤ 0 é rejeitada.

## Por que isso importa para CQRS

Essas regras vivem **só no agregado**, sem banco, framework ou HTTP. É isso que permite testá-las com testes unitários puros na etapa 1.
