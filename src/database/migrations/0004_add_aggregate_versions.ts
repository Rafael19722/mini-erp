import { Kysely } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
  for (const table of ['orders', 'product_stocks']) {
    await db.schema
      .alterTable(table)
      .addColumn('version', 'integer', (column) =>
        column.notNull().defaultTo(1),
      )
      .execute();
  }
}

export async function down(db: Kysely<any>): Promise<void> {
  for (const table of ['orders', 'product_stocks']) {
    await db.schema.alterTable(table).dropColumn('version').execute();
  }
}
