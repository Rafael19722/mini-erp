import { Inject } from '@nestjs/common';
import { IQueryHandler, Query, QueryHandler } from '@nestjs/cqrs';
import { Kysely, sql } from 'kysely';
import { DATABASE, Database } from '../../database/database.js';

export interface StockAvailability {
  productId: string;
  productCode: string;
  description: string;
  onHand: number;
  reserved: number;
  available: number;
}

export class GetStockAvailabilityQuery extends Query<StockAvailability[]> {
  constructor(readonly productIds?: string[]) {
    super();
  }
}

@QueryHandler(GetStockAvailabilityQuery)
export class GetStockAvailabilityHandler implements IQueryHandler<GetStockAvailabilityQuery> {
  constructor(@Inject(DATABASE) private readonly db: Kysely<Database>) {}

  async execute({
    productIds,
  }: GetStockAvailabilityQuery): Promise<StockAvailability[]> {
    if (productIds?.length === 0) {
      return [];
    }

    const rows = await this.db
      .selectFrom('products as p')
      .leftJoin('product_stocks as s', 's.product_id', 'p.id')
      .select([
        'p.id',
        'p.code',
        'p.description',
        sql<number>`coalesce(s.on_hand, 0)`.as('on_hand'),
        sql<string>`coalesce((select sum(r.quantity) from stock_reservations r where r.product_id = p.id), 0)`.as(
          'reserved',
        ),
      ])
      .$if(productIds !== undefined, (query) =>
        query.where('p.id', 'in', productIds!),
      )
      .orderBy('p.code')
      .execute();

    return rows.map((row) => {
      const reserved = Number(row.reserved);
      return {
        productId: row.id,
        productCode: row.code,
        description: row.description,
        onHand: row.on_hand,
        reserved,
        available: row.on_hand - reserved,
      };
    });
  }
}
