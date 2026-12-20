import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Kysely, sql } from 'kysely';
import { App } from 'supertest/types.js';
import { AppModule } from '../../src/app.module.js';
import { DATABASE, Database } from '../../src/database/database.js';

export async function createTestApp(): Promise<INestApplication<App>> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleRef.createNestApplication<INestApplication<App>>();
  await app.init();
  return app;
}

export async function resetDatabase(app: INestApplication): Promise<void> {
  const db = app.get<Kysely<Database>>(DATABASE);
  await sql`truncate table stock_reservations, product_stocks, order_items, orders, customers, products`.execute(
    db,
  );
}
