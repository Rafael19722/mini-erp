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
import { ConcurrencyConflictError } from '../src/shared/application/concurrency.js';
import { Money } from '../src/shared/domain/money.js';
import { OrderRepository } from '../src/sales/application/order.repository.js';
import { createCustomer, createProduct } from './support/fixtures.js';
import { createTestApp, resetDatabase } from './support/test-app.js';

function fulfilled<T>(results: PromiseSettledResult<T>[]): T[] {
  return results
    .filter((result) => result.status === 'fulfilled')
    .map((result) => (result as PromiseFulfilledResult<T>).value);
}

function rejectedReasons<T>(results: PromiseSettledResult<T>[]): unknown[] {
  return results
    .filter((result) => result.status === 'rejected')
    .map((result) => (result as PromiseRejectedResult).reason);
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

  it.each([1, 2, 3, 4, 5])(
    'never loses a reservation when many orders compete for the same product (round %i)',
    async (round) => {
      const productId = await createProduct(app, `KB-${round}`, 34990);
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
      for (const reason of rejectedReasons(results)) {
        expect(reason).toBeInstanceOf(ConcurrencyConflictError);
      }
    },
  );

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
    for (const reason of rejectedReasons(results)) {
      expect(reason).toBeInstanceOf(ConcurrencyConflictError);
    }
  });

  describe('optimistic locking', () => {
    it('rejects saving an order loaded before another change was saved', async () => {
      const customerId = await createCustomer(app);
      const productId = await createProduct(app, 'KB-001', 100);
      const created = await request(app.getHttpServer())
        .post('/orders')
        .send({ customerId })
        .expect(201);
      const orders = app.get(OrderRepository);

      const first = await orders.getById(created.body.id);
      const second = await orders.getById(created.body.id);

      first.addItem({
        productId,
        quantity: 1,
        unitPrice: Money.fromCents(100),
      });
      await orders.save(first);

      second.cancel();
      await expect(orders.save(second)).rejects.toBeInstanceOf(
        ConcurrencyConflictError,
      );

      const current = await orders.getById(created.body.id);
      expect(current.items).toHaveLength(1);
      expect(current.version).toBe(2);
    });

    it('rejects saving a product stock loaded before another change was saved', async () => {
      const productId = await createProduct(app, 'KB-001', 100);
      const stocks = app.get(ProductStockRepository);
      const initial = await stocks.get(productId);
      initial.registerEntry(10);
      await stocks.saveAll([initial]);

      const first = await stocks.get(productId);
      const second = await stocks.get(productId);

      first.registerEntry(5);
      await stocks.saveAll([first]);

      second.registerEntry(3);
      await expect(stocks.saveAll([second])).rejects.toBeInstanceOf(
        ConcurrencyConflictError,
      );

      const current = await stocks.get(productId);
      expect(current.onHand).toBe(15);
      expect(current.version).toBe(2);
    });

    it('rejects creating the same product stock twice', async () => {
      const productId = await createProduct(app, 'KB-001', 100);
      const stocks = app.get(ProductStockRepository);

      const first = await stocks.get(productId);
      const second = await stocks.get(productId);

      first.registerEntry(5);
      await stocks.saveAll([first]);

      second.registerEntry(3);
      await expect(stocks.saveAll([second])).rejects.toBeInstanceOf(
        ConcurrencyConflictError,
      );
      expect((await stocks.get(productId)).onHand).toBe(5);
    });

    it('rolls back every product when one of them conflicts', async () => {
      const keyboardId = await createProduct(app, 'KB-001', 100);
      const mouseId = await createProduct(app, 'MS-001', 100);
      const stocks = app.get(ProductStockRepository);
      for (const productId of [keyboardId, mouseId]) {
        const stock = await stocks.get(productId);
        stock.registerEntry(10);
        await stocks.saveAll([stock]);
      }

      const stale = await stocks.getMany([keyboardId, mouseId]);
      const mouse = await stocks.get(mouseId);
      mouse.registerEntry(1);
      await stocks.saveAll([mouse]);

      const orderId = randomUUID();
      for (const stock of stale) {
        stock.reserve(orderId, 2);
      }
      await expect(stocks.saveAll(stale)).rejects.toBeInstanceOf(
        ConcurrencyConflictError,
      );

      expect((await stocks.get(keyboardId)).reserved).toBe(0);
      expect((await stocks.get(mouseId)).reserved).toBe(0);
    });
  });
});
