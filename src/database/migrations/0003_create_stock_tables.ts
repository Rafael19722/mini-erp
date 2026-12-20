import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable('product_stocks')
    .addColumn('product_id', 'uuid', (column) =>
      column.primaryKey().references('products.id'),
    )
    .addColumn('on_hand', 'integer', (column) =>
      column.notNull().check(sql`on_hand >= 0`),
    )
    .execute();

  await db.schema
    .createTable('stock_reservations')
    .addColumn('product_id', 'uuid', (column) =>
      column.notNull().references('product_stocks.product_id'),
    )
    .addColumn('order_id', 'uuid', (column) => column.notNull())
    .addColumn('quantity', 'integer', (column) =>
      column.notNull().check(sql`quantity > 0`),
    )
    .addPrimaryKeyConstraint('stock_reservations_pkey', [
      'product_id',
      'order_id',
    ])
    .execute();

  await db.schema
    .createIndex('stock_reservations_order_id_idx')
    .on('stock_reservations')
    .column('order_id')
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable('stock_reservations').execute();
  await db.schema.dropTable('product_stocks').execute();
}
