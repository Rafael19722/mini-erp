# 0001. Reserva multi-item numa transação só

- **Status:** Aceito
- **Data:** 2026-12-20

## Contexto

`EstoqueProduto` é um agregado por produto. Um pedido com 3 produtos precisa reservar 3 agregados, e a regra de ouro do DDD diz "uma transação altera um agregado só".

Se o 3º produto não tiver saldo, os 2 primeiros não podem ficar reservados.

## Opções

1. **Saga item a item (puro):** cada `EstoqueProduto` é reservado na sua transação. Se algum falhar, a saga compensa liberando os já reservados.
   - Respeita a regra de ouro e funciona com o Estoque em outro serviço.
   - Muito mais coisa móvel: estados intermediários, compensação parcial, mais eventos, mais testes.
2. **Transação única (pragmático):** o handler de `ReservarEstoque` carrega todos os `EstoqueProduto` do pedido e altera todos numa transação, com [locking otimista](0002-locking-otimista.md).
   - Tudo ou nada de graça, garantido pelo Postgres.
   - Quebra a regra de ouro.

## Decisão

**Opção 2.** Pedido e Estoque estão no mesmo Postgres, então a transação única é barata e correta. A quebra da regra é consciente e restrita a esse handler.

Para reduzir deadlock e conflitos, os `EstoqueProduto` são carregados e gravados **ordenados por `productId`**.

## Consequências

- Mais contenção: um pedido grande trava (otimisticamente) vários produtos ao mesmo tempo. Aceitável para o volume do projeto.
- O resultado é um evento por pedido (`EstoqueReservado` ou `ReservaRecusada`), não um por produto.

## Implementação

- `ReserveStockHandler` carrega todos os `ProductStock` do pedido, chama `reserve` em cada um **em memória** e só grava se nenhum voltar `insufficient`. Quando falta algo, nada é gravado e o resultado lista todos os produtos em falta.
- `ProductStockRepository.saveAll` grava todos numa transação, sempre na mesma ordem de `productId` (a mesma usada na leitura).

## Quando revisitar

Se o Estoque virar um **serviço separado** (com banco próprio), a transação única deixa de existir e a opção 1 passa a ser obrigatória.
