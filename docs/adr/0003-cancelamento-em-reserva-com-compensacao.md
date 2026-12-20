# 0003. Cancelamento Em reserva com compensação

- **Status:** Aceito
- **Data:** 2026-12-20

## Contexto

Entre `SolicitarAprovacao` e a resposta do estoque, o pedido fica **Em reserva**. Se o usuário cancelar nesse intervalo, a resposta do estoque pode chegar depois:

1. Pedido está Em reserva; o estoque ainda vai processar `ReservarEstoque`.
2. Usuário cancela; pedido vai para Cancelado.
3. Estoque reserva e emite `EstoqueReservado`.
4. `ConfirmarAprovacao` é rejeitado, porque o pedido não está Em reserva.
5. A política de liberação só olhava pedidos que estavam Aprovado.

Resultado: **reserva órfã**, estoque preso para sempre.

## Opções

1. **Bloquear:** `Cancelar` é rejeitado enquanto Em reserva. O usuário espera a resposta do estoque e cancela depois.
   - Simples; nenhuma corrida possível.
   - Piora a experiência e esconde o problema em vez de resolver. Com fila real (etapa 4), "Em reserva" pode durar bem mais que segundos.
2. **Compensar:** permite cancelar Em reserva, e a saga libera qualquer reserva que apareça para um pedido cancelado.

## Decisão

**Opção 2**, com duas políticas de compensação:

- `PedidoCancelado` com estado anterior **Em reserva** ou **Aprovado** → `LiberarReserva`.
- `ConfirmarAprovacao` num pedido **Cancelado** não lança erro: o pedido continua Cancelado e emite **`AprovacaoDescartada`**. A política reage com `LiberarReserva`.

Juntas, elas cobrem todas as ordens de chegada (tabela em [políticas](../dominio/06-politicas.md#cancelamento-durante-a-reserva-compensação)). O que torna isso seguro é a idempotência de `LiberarReserva`: liberar algo que não existe ou já foi liberado é no-op.

### Por que um evento (`AprovacaoDescartada`) e não tratar o erro na saga?

Se a saga capturasse o erro de `ConfirmarAprovacao` e decidisse liberar, a compensação dependeria de interpretar exceções, e o fato "uma reserva foi descartada" não ficaria registrado em lugar nenhum. Como evento, ele passa pela outbox (etapa 3), aparece no histórico do pedido e pode ser auditado.

## Consequências

- Durante alguns instantes, o estoque pode ficar reservado para um pedido já cancelado (consistência eventual). O read model `stock_availability` reflete isso até a compensação rodar.
- `AprovacaoDescartada` não muda o estado do pedido, só registra o fato. Projetores devem ignorá-lo para status.
- Testes da saga precisam cobrir as três ordens de chegada.
