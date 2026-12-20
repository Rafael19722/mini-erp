import { Inject, Injectable } from '@nestjs/common';
import { Kysely, Transaction } from 'kysely';
import { DATABASE, Database } from '../../database/database.js';
import { isUniqueViolation } from '../../database/errors.js';
import { ConcurrencyConflictError } from '../../shared/application/concurrency.js';
import { ProductStockRepository } from '../application/product-stock.repository.js';
import { ProductStock } from '../domain/product-stock.js';

@Injectable()
export class KyselyProductStockRepository extends ProductStockRepository {
  constructor(@Inject(DATABASE) private readonly db: Kysely<Database>) {
    super();
  }

  async getMany(productIds: string[]): Promise<ProductStock[]> {
    const ids = [...new Set(productIds)].sort(compareIds);
    if (ids.length === 0) {
      return [];
    }

    const { stockRows, reservationRows } = await this.db
      .transaction()
      .setIsolationLevel('repeatable read')
      .setAccessMode('read only')
      .execute(async (trx) => ({
        stockRows: await trx
          .selectFrom('product_stocks')
          .selectAll()
          .where('product_id', 'in', ids)
          .execute(),
        reservationRows: await trx
          .selectFrom('stock_reservations')
          .selectAll()
          .where('product_id', 'in', ids)
          .execute(),
      }));

    return ids.map((productId) => {
      const row = stockRows.find((stock) => stock.product_id === productId);
      if (!row) {
        return ProductStock.empty(productId);
      }
      return ProductStock.restore({
        productId,
        version: row.version,
        onHand: row.on_hand,
        reservations: reservationRows
          .filter((reservation) => reservation.product_id === productId)
          .map((reservation) => ({
            orderId: reservation.order_id,
            quantity: reservation.quantity,
          })),
      });
    });
  }

  async findReservedFor(orderId: string): Promise<ProductStock[]> {
    const rows = await this.db
      .selectFrom('stock_reservations')
      .select('product_id')
      .where('order_id', '=', orderId)
      .execute();
    return this.getMany(rows.map((row) => row.product_id));
  }

  async saveAll(stocks: ProductStock[]): Promise<void> {
    const ordered = [...stocks].sort((a, b) =>
      compareIds(a.productId, b.productId),
    );

    try {
      await this.db.transaction().execute(async (trx) => {
        for (const stock of ordered) {
          await this.saveStockRow(trx, stock);
          await this.replaceReservations(trx, stock);
        }
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConcurrencyConflictError(
          'ProductStock',
          ordered.map((stock) => stock.productId).join(','),
        );
      }
      throw error;
    }
  }

  private async saveStockRow(
    trx: Transaction<Database>,
    stock: ProductStock,
  ): Promise<void> {
    if (stock.version === 0) {
      await trx
        .insertInto('product_stocks')
        .values({
          product_id: stock.productId,
          on_hand: stock.onHand,
          version: 1,
        })
        .execute();
      return;
    }

    const result = await trx
      .updateTable('product_stocks')
      .set({ on_hand: stock.onHand, version: stock.version + 1 })
      .where('product_id', '=', stock.productId)
      .where('version', '=', stock.version)
      .executeTakeFirst();

    if (result.numUpdatedRows === 0n) {
      throw new ConcurrencyConflictError('ProductStock', stock.productId);
    }
  }

  private async replaceReservations(
    trx: Transaction<Database>,
    stock: ProductStock,
  ): Promise<void> {
    await trx
      .deleteFrom('stock_reservations')
      .where('product_id', '=', stock.productId)
      .execute();

    if (stock.reservations.length === 0) {
      return;
    }

    await trx
      .insertInto('stock_reservations')
      .values(
        stock.reservations.map((reservation) => ({
          product_id: stock.productId,
          order_id: reservation.orderId,
          quantity: reservation.quantity,
        })),
      )
      .execute();
  }
}

function compareIds(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}
