import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import request from 'supertest';
import { App } from 'supertest/types.js';
import {
  ReserveStockCommand,
  ReserveStockResult,
} from '../src/inventory/application/commands/reserve-stock.js';
import { ProductStockRepository } from '../src/inventory/application/product-stock.repository.js';
import { AddItemCommand } from '../src/sales/application/commands/add-item.js';
import { OrderRepository } from '../src/sales/application/order.repository.js';
import { createCustomer, createProduct } from './support/fixtures.js';
import { createTestApp, resetDatabase } from './support/test-app.js';

function fulfilled<T>(results: PromiseSettledResult<T>[]): T[] {
  return results
    .filter((result) => result.status === 'fulfilled')
    .map((result) => (result as PromiseFulfilledResult<T>).value);
}

describe('Concurrency', () => {
  let app: INestApplication<App>;
  let commandBus: CommandBus;

  beforeAll(async () => {
    app = await createTestApp();
    commandBus = app.get(CommandBus);
  });

  beforeEach(async () => {
    await resetDatabase(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it('never loses a reservation when many orders compete for the same product', async () => {
    const productId = await createProduct(app, 'KB-001', 34990);
    await request(app.getHttpServer())
      .post(`/stock/${productId}/entries`)
      .send({ quantity: 5 })
      .expect(204);

    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () =>
        commandBus.execute(
          new ReserveStockCommand(randomUUID(), [{ productId, quantity: 1 }]),
        ),
      ),
    );

    const reserved = fulfilled<ReserveStockResult>(results).filter(
      (result) => result.type === 'reserved',
    );
    const stock = await app.get(ProductStockRepository).get(productId);

    expect(reserved.length).toBeGreaterThan(0);
    expect(stock.reservations).toHaveLength(reserved.length);
    expect(stock.reserved).toBeLessThanOrEqual(stock.onHand);
  });

  it('never loses an item when the same order is changed concurrently', async () => {
    const customerId = await createCustomer(app);
    const productIds = await Promise.all(
      ['A', 'B', 'C', 'D', 'E'].map((code) => createProduct(app, code, 100)),
    );
    const created = await request(app.getHttpServer())
      .post('/orders')
      .send({ customerId })
      .expect(201);
    const orderId = created.body.id as string;

    const results = await Promise.allSettled(
      productIds.map((productId) =>
        commandBus
          .execute(new AddItemCommand(orderId, productId, 1))
          .then(() => productId),
      ),
    );

    const added = fulfilled(results);
    const order = await app.get(OrderRepository).getById(orderId);

    expect(added.length).toBeGreaterThan(0);
    expect(order.items.map((item) => item.productId).sort()).toEqual(
      [...added].sort(),
    );
  });
});
