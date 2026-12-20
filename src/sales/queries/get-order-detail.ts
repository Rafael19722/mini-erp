import { Inject } from '@nestjs/common';
import { IQueryHandler, Query, QueryHandler } from '@nestjs/cqrs';
import { Kysely } from 'kysely';
import { DATABASE, Database } from '../../database/database.js';
import { OrderNotFoundError } from '../application/errors.js';
import { OrderStatus } from '../domain/order-status.js';

export interface OrderDetail {
  id: string;
  customer: { id: string; name: string };
  status: OrderStatus;
  items: {
    productId: string;
    productCode: string;
    description: string;
    quantity: number;
    unitPriceCents: number;
    totalCents: number;
  }[];
  totalCents: number;
  createdAt: Date;
}

export class GetOrderDetailQuery extends Query<OrderDetail> {
  constructor(readonly orderId: string) {
    super();
  }
}

@QueryHandler(GetOrderDetailQuery)
export class GetOrderDetailHandler implements IQueryHandler<GetOrderDetailQuery> {
  constructor(@Inject(DATABASE) private readonly db: Kysely<Database>) {}

  async execute({ orderId }: GetOrderDetailQuery): Promise<OrderDetail> {
    const order = await this.db
      .selectFrom('orders as o')
      .innerJoin('customers as c', 'c.id', 'o.customer_id')
      .select([
        'o.id',
        'o.status',
        'o.created_at',
        'c.id as customer_id',
        'c.name as customer_name',
      ])
      .where('o.id', '=', orderId)
      .executeTakeFirst();
    if (!order) {
      throw new OrderNotFoundError(orderId);
    }

    const items = await this.db
      .selectFrom('order_items as i')
      .innerJoin('products as p', 'p.id', 'i.product_id')
      .select([
        'i.product_id',
        'p.code',
        'p.description',
        'i.quantity',
        'i.unit_price_cents',
      ])
      .where('i.order_id', '=', orderId)
      .orderBy('i.line_number')
      .execute();

    const lines = items.map((item) => ({
      productId: item.product_id,
      productCode: item.code,
      description: item.description,
      quantity: item.quantity,
      unitPriceCents: item.unit_price_cents,
      totalCents: item.quantity * item.unit_price_cents,
    }));

    return {
      id: order.id,
      customer: { id: order.customer_id, name: order.customer_name },
      status: order.status as OrderStatus,
      items: lines,
      totalCents: lines.reduce((sum, line) => sum + line.totalCents, 0),
      createdAt: order.created_at,
    };
  }
}
