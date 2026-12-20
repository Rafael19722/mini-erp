# 2. Agregados

Um agregado é um conjunto de objetos que muda junto e protege as próprias regras.

> **Regra de ouro:** uma transação altera um agregado só.

## Pedido

- Raiz: `Pedido`
- Contém: `ItemPedido[]`
- Os itens não existem sozinhos e só são alterados através do Pedido.

## EstoqueProduto

- Um por produto.
- Guarda: saldo físico e as reservas por pedido.
- O reservado não é armazenado: é a soma das reservas. Assim os dois nunca ficam fora de sincronia.
- Um produto sem `EstoqueProduto` é tratado como saldo físico 0.

## Por que o estoque não fica dentro do Pedido?

Porque dois pedidos diferentes disputam o mesmo produto. Se o estoque fizesse parte do Pedido, o pedido A e o pedido B poderiam reservar a mesma unidade, cada um na sua transação. Separando, o `EstoqueProduto` vira o **único dono do saldo** e consegue garantir que ninguém reserva além do disponível.

## Regras derivadas

- **Um agregado referencia outro só por ID.** O item do pedido guarda só o ID do produto (`productId`), nunca o objeto `Produto` inteiro.
- **Cliente e Produto são CRUD.** São cadastros simples, sem regra de negócio que justifique agregado ou CQRS. Esse é o caso de "quando não usar CQRS".

## Exceção consciente

A reserva de um pedido com vários itens altera vários `EstoqueProduto` numa transação só. Ver [ADR 0001](../adr/0001-reserva-multi-item-pragmatica.md).
