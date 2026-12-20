import { Inject } from '@nestjs/common';
import { IQueryHandler, Query, QueryHandler } from '@nestjs/cqrs';
import { Kysely, sql } from 'kysely';
import { DATABASE, Database } from '../../database/database.js';
import { OrderStatus } from '../domain/order-status.js';

export interface OrderSummary {
  id: string;
  customer: { id: string; name: string };
  status: OrderStatus;
  itemCount: number;
  totalCents: number;
  createdAt: Date;
}

export class ListOrdersQuery extends Query<OrderSummary[]> {
  constructor(
    readonly filters: { status?: OrderStatus; limit: number; offset: number },
  ) {
    super();
  }
}

@QueryHandler(ListOrdersQuery)
export class ListOrdersHandler implements IQueryHandler<ListOrdersQuery> {
  constructor(@Inject(DATABASE) private readonly db: Kysely<Database>) {}

  async execute({ filters }: ListOrdersQuery): Promise<OrderSummary[]> {
    const rows = await this.db
      .selectFrom('orders as o')
      .innerJoin('customers as c', 'c.id', 'o.customer_id')
      .leftJoin('order_items as i', 'i.order_id', 'o.id')
      .select([
        'o.id',
        'o.status',
        'o.created_at',
        'c.id as customer_id',
        'c.name as customer_name',
        sql<string>`count(i.product_id)`.as('item_count'),
        sql<string>`coalesce(sum(i.quantity * i.unit_price_cents), 0)`.as(
          'total_cents',
        ),
      ])
      .$if(filters.status !== undefined, (query) =>
        query.where('o.status', '=', filters.status!),
      )
      .groupBy(['o.id', 'c.id'])
      .orderBy('o.created_at', 'desc')
      .orderBy('o.id')
      .limit(filters.limit)
      .offset(filters.offset)
      .execute();

    return rows.map((row) => ({
      id: row.id,
      customer: { id: row.customer_id, name: row.customer_name },
      status: row.status as OrderStatus,
      itemCount: Number(row.item_count),
      totalCents: Number(row.total_cents),
      createdAt: row.created_at,
    }));
  }
}
