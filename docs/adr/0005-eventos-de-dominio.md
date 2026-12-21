# 0005. Eventos de domínio publicados após o commit

- **Status:** Aceito
- **Data:** 2026-12-20

## Contexto

Na etapa 2, Pedido e Estoque passam a conversar por eventos: `ApprovalRequested` dispara a reserva, `StockReserved` dispara a aprovação, e assim por diante ([políticas](../dominio/06-politicas.md)). Três perguntas precisam de resposta:

1. Quem cria o evento?
2. Quando ele é publicado?
3. Como ficam os eventos do estoque, se uma reserva envolve vários `ProductStock` ([ADR 0001](0001-reserva-multi-item-pragmatica.md))?

## Decisão

**1. O agregado registra, o repositório publica.** `Order` herda de `AggregateRoot` e, a cada mudança de estado, registra um evento numa lista interna (`record`). Ele não publica nada nem conhece o `EventBus`.

**2. Publicação só depois do commit.** O `OrderRepository.save` grava numa transação e, só depois do commit, retira os eventos do agregado (`pullEvents`) e os publica. Se a gravação falhar, por regra ou por conflito de versão, nada é publicado. No retry, o agregado é recarregado do zero, e os eventos da tentativa que falhou são descartados junto com ele.

Publicar **antes** do commit permitiria que alguém reagisse a algo que nunca foi gravado. Por exemplo: o estoque reservaria para uma aprovação que deu conflito e foi desfeita.

**3. Eventos de estoque são por pedido e saem do handler.** A unidade de negócio da reserva é o **pedido**, não o produto: a saga precisa saber "o pedido foi reservado?", e não juntar um evento por produto. Como a reserva de um pedido atravessa vários `ProductStock`, quem conhece o resultado completo é o handler que os coordena. Ele publica `StockReserved`/`ReservationRejected`, `ReservationReleased` e `StockDeducted` com os itens do pedido, depois do `saveAll`. `ReservationRejected` é publicado mesmo sem nada gravado: é um fato do negócio.

Os payloads usam tipos primitivos (centavos, ids, quantidades), não objetos de domínio como `Money`, porque na etapa 3 eles serão gravados em tabela.

## Consequências

- `ProductStock` não registra eventos. Se o estoque virar a saga item a item do ADR 0001, cada `ProductStock` passa a registrar os seus.
- `confirmApproval` num pedido cancelado não muda o estado, mas registra `ApprovalDiscarded`, então o pedido é gravado (a versão sobe) para o evento sair.
- **Falha conhecida:** se o processo cair **entre o commit e a publicação**, o estado foi gravado e o evento se perdeu. Um pedido ficaria em `pending_reservation` sem ninguém para reservar o estoque. Resolver isso é o papel da **outbox** na etapa 3: o evento é gravado na mesma transação do agregado e publicado depois por um worker.
