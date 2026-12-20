import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable('orders')
    .addColumn('id', 'uuid', (column) => column.primaryKey())
    .addColumn('customer_id', 'uuid', (column) =>
      column.notNull().references('customers.id'),
    )
    .addColumn('status', 'text', (column) =>
      column
        .notNull()
        .check(
          sql`status in ('draft', 'pending_reservation', 'approved', 'invoiced', 'cancelled')`,
        ),
    )
    .addColumn('created_at', 'timestamptz', (column) => column.notNull())
    .execute();

  await db.schema
    .createTable('order_items')
    .addColumn('order_id', 'uuid', (column) =>
      column.notNull().references('orders.id').onDelete('cascade'),
    )
    .addColumn('product_id', 'uuid', (column) =>
      column.notNull().references('products.id'),
    )
    .addColumn('line_number', 'integer', (column) => column.notNull())
    .addColumn('quantity', 'integer', (column) =>
      column.notNull().check(sql`quantity > 0`),
    )
    .addColumn('unit_price_cents', 'integer', (column) =>
      column.notNull().check(sql`unit_price_cents >= 0`),
    )
    .addPrimaryKeyConstraint('order_items_pkey', ['order_id', 'product_id'])
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable('order_items').execute();
  await db.schema.dropTable('orders').execute();
}
