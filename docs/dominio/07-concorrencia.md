# 7. Concorrência

**Cenário:** dois vendedores aprovam pedidos do mesmo produto no mesmo segundo. Disponível = 5, cada pedido quer 4.

Sem controle, as duas transações leem disponível = 5, as duas reservam 4, e o reservado vira 8 com saldo físico 5. O invariante "disponível ≥ 0" seria só decorativo.

## Solução: locking otimista

Cada agregado tem uma coluna `version`. O `UPDATE` só passa se ninguém alterou o agregado desde a leitura:

```sql
UPDATE product_stocks
   SET reserved = :reserved, version = version + 1
 WHERE product_id = :productId
   AND version = :expectedVersion;
-- 0 linhas afetadas = conflito
```

Isso só funciona se a versão e o resto do agregado forem lidos **do mesmo instante**. Por isso o repositório carrega o agregado numa única transação `REPEATABLE READ`.

Em caso de conflito, o command é **tentado de novo** (recarrega o agregado e reaplica a regra). Depois de algumas tentativas, falha com uma mensagem clara.

No cenário acima, a segunda transação recarrega, vê disponível = 1 e emite `ReservaRecusada`.

O teste `test/concurrency.e2e-spec.ts` reproduz isso com 10 pedidos disputando 5 unidades ao mesmo tempo. Sem a coluna `version`, os 10 recebiam "reservado" e só 1 reserva sobrevivia no banco. Com ela, exatamente 5 são reservados, e cada um corresponde a uma reserva gravada.

Decisão e alternativas em [ADR 0002](../adr/0002-locking-otimista.md).
