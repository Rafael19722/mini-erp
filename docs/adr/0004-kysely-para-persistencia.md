# 0004. Kysely + pg para persistência

- **Status:** Aceito
- **Data:** 2026-12-20

## Contexto

O lado de escrita precisa de repositórios que gravem agregados com [locking otimista](0002-locking-otimista.md) e transações que envolvem vários agregados ([ADR 0001](0001-reserva-multi-item-pragmatica.md)). O lado de leitura, na etapa 1, faz queries em SQL direto e depois lê de tabelas desnormalizadas.

O domínio precisa ficar livre de infraestrutura para ser testado com testes unitários puros.

## Opções

1. **TypeORM / MikroORM:** entidades com decorators de mapeamento.
   - Produtivo para CRUD.
   - Convida a colocar decorators de ORM nos agregados, misturando domínio e banco. Lazy loading e change tracking escondem quando e o que é gravado, justamente o que o locking otimista precisa controlar.
2. **Prisma:** schema próprio e client gerado.
   - Ótima DX e migrations.
   - Gera seus próprios tipos de modelo (tentação de usá-los como domínio); `UPDATE ... WHERE version = ?` com contagem de linhas e transações interativas são menos naturais.
3. **Kysely + pg:** query builder tipado, sem mapeamento de entidades.
   - SQL explícito com tipagem; o repositório faz o mapeamento agregado ↔ linha à mão; migrations nativas.
   - Mais código de mapeamento; sem geração automática de CRUD.

## Decisão

**Opção 3.** O mapeamento manual no repositório é exatamente a fronteira que o CQRS/DDD quer deixar visível: o agregado não sabe que existe banco. As queries do lado de leitura ficam como SQL legível.

Os tipos das tabelas (`Database`) são escritos à mão junto com cada migration.

## Consequências

- Cada repositório tem uma função de mapeamento de/para linha. É código a mais, mas é simples e testável.
- Migrations são arquivos TypeScript em `src/database/migrations`, aplicados com `npm run db:migrate` (e automaticamente antes dos testes e2e).
- Cada migration nova precisa ser registrada em `src/database/migrations/index.ts`. O registro estático evita o `import()` dinâmico do `FileMigrationProvider`, que não funciona no setup global do Vitest, e deixa a ordem das migrations explícita.
