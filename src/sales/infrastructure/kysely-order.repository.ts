import { Inject, Injectable } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE, Database } from '../../database/database.js';
import { Money } from '../../shared/domain/money.js';
import { OrderRepository } from '../application/order.repository.js';
import { Order } from '../domain/order.js';
import { OrderStatus } from '../domain/order-status.js';

@Injectable()
export class KyselyOrderRepository extends OrderRepository {
  constructor(@Inject(DATABASE) private readonly db: Kysely<Database>) {
    super();
  }

  async findById(id: string): Promise<Order | undefined> {
    const row = await this.db
      .selectFrom('orders')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
    if (!row) {
      return undefined;
    }

    const items = await this.db
      .selectFrom('order_items')
      .selectAll()
      .where('order_id', '=', id)
      .orderBy('line_number')
      .execute();

    return Order.restore({
      id: row.id,
      customerId: row.customer_id,
      createdAt: row.created_at,
      status: row.status as OrderStatus,
      items: items.map((item) => ({
        productId: item.product_id,
        quantity: item.quantity,
        unitPrice: Money.fromCents(item.unit_price_cents),
      })),
    });
  }

  async save(order: Order): Promise<void> {
    await this.db.transaction().execute(async (trx) => {
      await trx
        .insertInto('orders')
        .values({
          id: order.id,
          customer_id: order.customerId,
          status: order.status,
          created_at: order.createdAt,
        })
        .onConflict((conflict) =>
          conflict.column('id').doUpdateSet({ status: order.status }),
        )
        .execute();

      await trx
        .deleteFrom('order_items')
        .where('order_id', '=', order.id)
        .execute();

      if (order.items.length > 0) {
        await trx
          .insertInto('order_items')
          .values(
            order.items.map((item, index) => ({
              order_id: order.id,
              product_id: item.productId,
              line_number: index + 1,
              quantity: item.quantity,
              unit_price_cents: item.unitPrice.cents,
            })),
          )
          .execute();
      }
    });
  }
}
