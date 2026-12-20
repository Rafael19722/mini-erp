import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { DeductStockCommand } from '../src/inventory/application/commands/deduct-stock.js';
import { ReleaseReservationCommand } from '../src/inventory/application/commands/release-reservation.js';
import { ReserveStockCommand } from '../src/inventory/application/commands/reserve-stock.js';
import { ProductStockRepository } from '../src/inventory/application/product-stock.repository.js';
import { OrderReservationNotFoundError } from '../src/inventory/application/errors.js';
import { createProduct } from './support/fixtures.js';
import { createTestApp, resetDatabase } from './support/test-app.js';

const UNKNOWN_ID = '7b0a4c3e-0d55-4f5b-9a57-0c2c3f1b7e10';

describe('Stock', () => {
  let app: INestApplication<App>;
  let stocks: ProductStockRepository;
  let commandBus: CommandBus;
  let keyboardId: string;
  let mouseId: string;

  const http = () => request(app.getHttpServer());

  function registerEntry(productId: string, quantity: number) {
    return http().post(`/stock/${productId}/entries`).send({ quantity });
  }

  beforeAll(async () => {
    app = await createTestApp();
    stocks = app.get(ProductStockRepository);
    commandBus = app.get(CommandBus);
  });

  beforeEach(async () => {
    await resetDatabase(app);
    keyboardId = await createProduct(app, 'KB-001', 34990);
    mouseId = await createProduct(app, 'MS-001', 9990);
    await registerEntry(keyboardId, 5).expect(204);
    await registerEntry(mouseId, 10).expect(204);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('entries', () => {
    it('adds to the quantity on hand', async () => {
      await registerEntry(keyboardId, 3).expect(204);

      expect((await stocks.get(keyboardId)).onHand).toBe(8);
    });

    it('rejects an unknown product', async () => {
      await registerEntry(UNKNOWN_ID, 1)
        .expect(422)
        .expect((response) =>
          expect(response.body.code).toBe('PRODUCT_NOT_FOUND'),
        );
    });

    it.each([0, -1, 1.5])('rejects quantity %s', async (quantity) => {
      await registerEntry(keyboardId, quantity).expect(400);
    });
  });

  describe('reservation', () => {
    it('reserves every item of the order', async () => {
      const orderId = randomUUID();

      const result = await commandBus.execute(
        new ReserveStockCommand(orderId, [
          { productId: keyboardId, quantity: 2 },
          { productId: mouseId, quantity: 4 },
        ]),
      );

      expect(result).toEqual({ type: 'reserved' });
      expect((await stocks.get(keyboardId)).available).toBe(3);
      expect((await stocks.get(mouseId)).available).toBe(6);
    });

    it('reserves nothing when any item is short', async () => {
      const orderId = randomUUID();

      const result = await commandBus.execute(
        new ReserveStockCommand(orderId, [
          { productId: mouseId, quantity: 4 },
          { productId: keyboardId, quantity: 6 },
        ]),
      );

      expect(result).toEqual({
        type: 'rejected',
        shortages: [{ productId: keyboardId, requested: 6, available: 5 }],
      });
      expect((await stocks.get(mouseId)).reserved).toBe(0);
      expect((await stocks.get(keyboardId)).reserved).toBe(0);
    });

    it('reports every product that is short', async () => {
      const result = await commandBus.execute(
        new ReserveStockCommand(randomUUID(), [
          { productId: keyboardId, quantity: 6 },
          { productId: mouseId, quantity: 11 },
        ]),
      );

      expect(result).toMatchObject({ type: 'rejected' });
      expect(
        result.type === 'rejected' && result.shortages.map((s) => s.productId),
      ).toEqual(expect.arrayContaining([keyboardId, mouseId]));
    });

    it('treats a product without stock as zero available', async () => {
      const cableId = await createProduct(app, 'CB-001', 1990);

      const result = await commandBus.execute(
        new ReserveStockCommand(randomUUID(), [
          { productId: cableId, quantity: 1 },
        ]),
      );

      expect(result).toEqual({
        type: 'rejected',
        shortages: [{ productId: cableId, requested: 1, available: 0 }],
      });
    });

    it('is idempotent per order', async () => {
      const command = new ReserveStockCommand(randomUUID(), [
        { productId: keyboardId, quantity: 2 },
      ]);

      await commandBus.execute(command);
      const result = await commandBus.execute(command);

      expect(result).toEqual({ type: 'reserved' });
      expect((await stocks.get(keyboardId)).reserved).toBe(2);
    });

    it('does not let a second order take units already reserved', async () => {
      await commandBus.execute(
        new ReserveStockCommand(randomUUID(), [
          { productId: keyboardId, quantity: 4 },
        ]),
      );

      const result = await commandBus.execute(
        new ReserveStockCommand(randomUUID(), [
          { productId: keyboardId, quantity: 4 },
        ]),
      );

      expect(result).toEqual({
        type: 'rejected',
        shortages: [{ productId: keyboardId, requested: 4, available: 1 }],
      });
    });
  });

  describe('release', () => {
    it('frees every product reserved for the order', async () => {
      const orderId = randomUUID();
      await commandBus.execute(
        new ReserveStockCommand(orderId, [
          { productId: keyboardId, quantity: 2 },
          { productId: mouseId, quantity: 4 },
        ]),
      );

      await commandBus.execute(new ReleaseReservationCommand(orderId));

      expect((await stocks.get(keyboardId)).available).toBe(5);
      expect((await stocks.get(mouseId)).available).toBe(10);
    });

    it('keeps the reservations of other orders', async () => {
      const orderA = randomUUID();
      const orderB = randomUUID();
      await commandBus.execute(
        new ReserveStockCommand(orderA, [
          { productId: keyboardId, quantity: 2 },
        ]),
      );
      await commandBus.execute(
        new ReserveStockCommand(orderB, [
          { productId: keyboardId, quantity: 1 },
        ]),
      );

      await commandBus.execute(new ReleaseReservationCommand(orderA));

      const keyboard = await stocks.get(keyboardId);
      expect(keyboard.reserved).toBe(1);
      expect(keyboard.reservationFor(orderB)?.quantity).toBe(1);
    });

    it('does nothing for an order without reservations', async () => {
      await expect(
        commandBus.execute(new ReleaseReservationCommand(randomUUID())),
      ).resolves.toBeUndefined();
    });
  });

  describe('deduction', () => {
    it('consumes the reserved quantities from the stock on hand', async () => {
      const orderId = randomUUID();
      await commandBus.execute(
        new ReserveStockCommand(orderId, [
          { productId: keyboardId, quantity: 2 },
          { productId: mouseId, quantity: 4 },
        ]),
      );

      await commandBus.execute(new DeductStockCommand(orderId));

      const keyboard = await stocks.get(keyboardId);
      const mouse = await stocks.get(mouseId);
      expect([keyboard.onHand, keyboard.reserved]).toEqual([3, 0]);
      expect([mouse.onHand, mouse.reserved]).toEqual([6, 0]);
    });

    it('fails when the order has no reservation', async () => {
      await expect(
        commandBus.execute(new DeductStockCommand(randomUUID())),
      ).rejects.toBeInstanceOf(OrderReservationNotFoundError);
    });
  });
});
