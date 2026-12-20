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

## Consequências

- Handlers precisam ser seguros para reexecução (sem efeito colateral fora da transação; eventos só saem no commit).
- Sob contenção alta no mesmo produto, aumentam os retries. Monitorar se isso aparecer.
