# 0002. Locking otimista com coluna `version`

- **Status:** Aceito
- **Data:** 2026-12-20

## Contexto

Dois commands concorrentes podem alterar o mesmo agregado (dois pedidos reservando o mesmo produto). Sem controle, o último a gravar sobrescreve o primeiro e o invariante "disponível ≥ 0" quebra. Ver [concorrência](../dominio/07-concorrencia.md).

## Opções

1. **Locking pessimista** (`SELECT ... FOR UPDATE`): trava a linha durante a transação.
   - Simples de raciocinar; nunca dá conflito.
   - Segura conexões e locks esperando; acopla a lógica ao banco; deadlock com vários agregados.
2. **Locking otimista** (coluna `version`): grava com `WHERE version = :expectedVersion`; 0 linhas afetadas = conflito.
   - Não trava nada; conflito é raro no volume esperado; funciona igual com qualquer armazenamento.
   - Precisa de retry no handler.

## Decisão

**Opção 2.** Todo agregado tem `version`. O repositório lança `ConcurrencyConflictError` quando o `UPDATE` não afeta linhas, e o command handler tenta de novo (recarrega e reaplica) até um limite pequeno (ex.: 3 tentativas). Esgotado o limite, falha com mensagem clara.

## Implementação

- `Order` e `ProductStock` carregam a `version` com que foram lidos. Agregado novo tem versão 0 ("nunca gravado").
- **Leitura:** o agregado é carregado numa transação `REPEATABLE READ` somente leitura, para que a linha principal (com a `version`) e as linhas filhas (itens, reservas) venham **do mesmo instante**. Com duas consultas soltas, a versão podia ser a nova e as reservas as antigas; o `WHERE version` passava, e o `save` apagava a reserva de outro pedido. O CI pegou isso como uma falha intermitente no teste de concorrência.
- **Atualização:** `UPDATE ... SET version = version + 1 WHERE id = ? AND version = ?`. Se nenhuma linha for afetada, o repositório lança `ConcurrencyConflictError`.
- **Criação:** versão 0 vira `INSERT` com versão 1. Se outra operação criou a mesma linha antes, a chave primária recusa, e isso também vira `ConcurrencyConflictError`.
- Tudo dentro da transação do `save`: conflito em um produto desfaz a gravação de todos.
- `@RetryOnConflict()` no `execute` dos handlers reexecuta o caso de uso inteiro (carregar, decidir, gravar) até 3 vezes, com espera aleatória crescente entre as tentativas para os concorrentes não colidirem de novo no mesmo instante. `CreateOrder` não precisa: cria um id novo.
- Esgotadas as tentativas, a API responde `409` com `code: CONCURRENCY_CONFLICT`.

## Consequências

- Handlers precisam ser seguros para reexecução (sem efeito colateral fora da transação; eventos só saem no commit).
- Sob contenção alta no mesmo produto, aumentam os retries. Monitorar se isso aparecer.
