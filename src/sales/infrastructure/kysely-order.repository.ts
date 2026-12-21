import { Inject, Injectable } from '@nestjs/common';
import { EventBus } from '@nestjs/cqrs';
import { Kysely, Transaction } from 'kysely';
import { DATABASE, Database } from '../../database/database.js';
import { isUniqueViolation } from '../../database/errors.js';
import { ConcurrencyConflictError } from '../../shared/application/concurrency.js';
import { Money } from '../../shared/domain/money.js';
import { OrderRepository } from '../application/order.repository.js';
import { Order } from '../domain/order.js';
import { OrderStatus } from '../domain/order-status.js';

@Injectable()
export class KyselyOrderRepository extends OrderRepository {
  constructor(
    @Inject(DATABASE) private readonly db: Kysely<Database>,
    private readonly eventBus: EventBus,
  ) {
    super();
  }

  async findById(id: string): Promise<Order | undefined> {
    const { row, items } = await this.db
      .transaction()
      .setIsolationLevel('repeatable read')
      .setAccessMode('read only')
      .execute(async (trx) => ({
        row: await trx
          .selectFrom('orders')
          .selectAll()
          .where('id', '=', id)
          .executeTakeFirst(),
        items: await trx
          .selectFrom('order_items')
          .selectAll()
          .where('order_id', '=', id)
          .orderBy('line_number')
          .execute(),
      }));

    if (!row) {
      return undefined;
    }

    return Order.restore({
      id: row.id,
      customerId: row.customer_id,
      createdAt: row.created_at,
      version: row.version,
      status: row.status as OrderStatus,
      items: items.map((item) => ({
        productId: item.product_id,
        quantity: item.quantity,
        unitPrice: Money.fromCents(item.unit_price_cents),
      })),
    });
  }

  async save(order: Order): Promise<void> {
    try {
      await this.db.transaction().execute(async (trx) => {
        await this.saveOrderRow(trx, order);
        await this.replaceItems(trx, order);
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConcurrencyConflictError('Order', order.id);
      }
      throw error;
    }

    this.eventBus.publishAll(order.pullEvents());
  }

  private async saveOrderRow(
    trx: Transaction<Database>,
    order: Order,
  ): Promise<void> {
    if (order.version === 0) {
      await trx
        .insertInto('orders')
        .values({
          id: order.id,
          customer_id: order.customerId,
          status: order.status,
          created_at: order.createdAt,
          version: 1,
        })
        .execute();
      return;
    }

    const result = await trx
      .updateTable('orders')
      .set({ status: order.status, version: order.version + 1 })
      .where('id', '=', order.id)
      .where('version', '=', order.version)
      .executeTakeFirst();

    if (result.numUpdatedRows === 0n) {
      throw new ConcurrencyConflictError('Order', order.id);
    }
  }

  private async replaceItems(
    trx: Transaction<Database>,
    order: Order,
  ): Promise<void> {
    await trx
      .deleteFrom('order_items')
      .where('order_id', '=', order.id)
      .execute();

    if (order.items.length === 0) {
      return;
    }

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
}
