import { Inject, Injectable } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE, Database } from '../../database/database.js';
import { ProductCatalog } from '../application/product-catalog.js';

@Injectable()
export class KyselyProductCatalog extends ProductCatalog {
  constructor(@Inject(DATABASE) private readonly db: Kysely<Database>) {
    super();
  }

  async productExists(productId: string): Promise<boolean> {
    const row = await this.db
      .selectFrom('products')
      .select('id')
      .where('id', '=', productId)
      .executeTakeFirst();
    return row !== undefined;
  }
}
