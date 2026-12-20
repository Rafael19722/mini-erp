import { Inject, Injectable } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE, Database } from '../../database/database.js';
import { Money } from '../../shared/domain/money.js';
import { Catalog } from '../application/catalog.js';

@Injectable()
export class KyselyCatalog extends Catalog {
  constructor(@Inject(DATABASE) private readonly db: Kysely<Database>) {
    super();
  }

  async customerExists(customerId: string): Promise<boolean> {
    const row = await this.db
      .selectFrom('customers')
      .select('id')
      .where('id', '=', customerId)
      .executeTakeFirst();
    return row !== undefined;
  }

  async findListPrice(productId: string): Promise<Money | undefined> {
    const row = await this.db
      .selectFrom('products')
      .select('list_price_cents')
      .where('id', '=', productId)
      .executeTakeFirst();
    return row ? Money.fromCents(row.list_price_cents) : undefined;
  }
}
