import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { CommandBus, EventBus } from '@nestjs/cqrs';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { DeductStockCommand } from '../src/inventory/application/commands/deduct-stock.js';
import { ReleaseReservationCommand } from '../src/inventory/application/commands/release-reservation.js';
import { ReserveStockCommand } from '../src/inventory/application/commands/reserve-stock.js';
import {
  ReservationRejected,
  ReservationReleased,
  StockDeducted,
  StockEntryRegistered,
  StockReserved,
} from '../src/inventory/domain/stock.events.js';
import { ConfirmApprovalCommand } from '../src/sales/application/commands/confirm-approval.js';
import { OrderRepository } from '../src/sales/application/order.repository.js';
import {
  ApprovalRequested,
  ItemAdded,
  OrderApproved,
  OrderCancelled,
  OrderCreated,
  OrderInvoiced,
} from '../src/sales/domain/order.events.js';
import { OrderStatus } from '../src/sales/domain/order-status.js';
import { ConcurrencyConflictError } from '../src/shared/application/concurrency.js';
import { EventSpy, spyOnEvents } from './support/event-spy.js';
import { createCustomer, createProduct } from './support/fixtures.js';
import { createTestApp, resetDatabase } from './support/test-app.js';

describe('Domain events', () => {
  let app: INestApplication<App>;
  let commandBus: CommandBus;
  let spy: EventSpy;
  let customerId: string;
  let keyboardId: string;

  const http = () => request(app.getHttpServer());

  async function createOrder(): Promise<string> {
    const response = await http()
      .post('/orders')
      .send({ customerId })
      .expect(201);
    return response.body.id as string;
  }

  beforeAll(async () => {
    app = await createTestApp();
    commandBus = app.get(CommandBus);
  });

  beforeEach(async () => {
    await resetDatabase(app);
    customerId = await createCustomer(app);
    keyboardId = await createProduct(app, 'KB-001', 34990);
    await http().post(`/stock/${keyboardId}/entries`).send({ quantity: 5 });
    spy = spyOnEvents(app);
  });

  afterEach(() => {
    spy.stop();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('order', () => {
    it('publishes one event for each change, in order', async () => {
      const orderId = await createOrder();
      await http()
        .post(`/orders/${orderId}/items`)
        .send({ productId: keyboardId, quantity: 2 })
        .expect(204);
      await http().post(`/orders/${orderId}/approval-request`).expect(202);
      await commandBus.execute(new ConfirmApprovalCommand(orderId));
      await http().post(`/orders/${orderId}/invoice`).expect(204);

      expect(spy.events).toEqual([
        expect.any(OrderCreated),
        new ItemAdded(orderId, keyboardId, 2, 34990),
        new ApprovalRequested(orderId, [
          { productId: keyboardId, quantity: 2 },
        ]),
        new OrderApproved(orderId),
        new OrderInvoiced(orderId, 2 * 34990),
      ]);
    });

    it('publishes nothing when the command is rejected', async () => {
      const orderId = await createOrder();
      spy.clear();

      await http().post(`/orders/${orderId}/invoice`).expect(409);

      expect(spy.events).toEqual([]);
    });

    it('publishes nothing when the save conflicts', async () => {
      const orderId = await createOrder();
      const orders = app.get(OrderRepository);
      const first = await orders.getById(orderId);
      const second = await orders.getById(orderId);
      first.cancel();
      await orders.save(first);
      spy.clear();

      second.cancel();
      await expect(orders.save(second)).rejects.toBeInstanceOf(
        ConcurrencyConflictError,
      );

      expect(spy.events).toEqual([]);
    });

    it('publishes only after the change is committed', async () => {
      const orderId = await createOrder();
      await http()
        .post(`/orders/${orderId}/items`)
        .send({ productId: keyboardId, quantity: 1 })
        .expect(204);
      const orders = app.get(OrderRepository);
      const statusSeen: Promise<string>[] = [];
      const subscription = app.get(EventBus).subscribe((event: object) => {
        if (event instanceof ApprovalRequested) {
          statusSeen.push(
            orders.getById(orderId).then((order) => order.status),
          );
        }
      });

      await http().post(`/orders/${orderId}/approval-request`).expect(202);
      subscription.unsubscribe();

      expect(await Promise.all(statusSeen)).toEqual([
        OrderStatus.PendingReservation,
      ]);
    });

    it('tells which status the order was cancelled from', async () => {
      const orderId = await createOrder();
      await http()
        .post(`/orders/${orderId}/items`)
        .send({ productId: keyboardId, quantity: 1 })
        .expect(204);
      await http().post(`/orders/${orderId}/approval-request`).expect(202);
      spy.clear();

      await http().post(`/orders/${orderId}/cancel`).expect(204);

      expect(spy.events).toEqual([
        new OrderCancelled(orderId, OrderStatus.PendingReservation),
      ]);
    });
  });

  describe('stock', () => {
    it('publishes registered entries', async () => {
      await http().post(`/stock/${keyboardId}/entries`).send({ quantity: 3 });

      expect(spy.events).toEqual([new StockEntryRegistered(keyboardId, 3)]);
    });

    it('publishes one event per order for a successful reservation', async () => {
      const orderId = randomUUID();
      const items = [{ productId: keyboardId, quantity: 2 }];

      await commandBus.execute(new ReserveStockCommand(orderId, items));

      expect(spy.events).toEqual([new StockReserved(orderId, items)]);
    });

    it('publishes the shortages when the reservation is rejected', async () => {
      const orderId = randomUUID();

      await commandBus.execute(
        new ReserveStockCommand(orderId, [
          { productId: keyboardId, quantity: 9 },
        ]),
      );

      expect(spy.events).toEqual([
        new ReservationRejected(orderId, [
          { productId: keyboardId, requested: 9, available: 5 },
        ]),
      ]);
    });

    it('publishes released and deducted quantities', async () => {
      const released = randomUUID();
      const invoiced = randomUUID();
      await commandBus.execute(
        new ReserveStockCommand(released, [
          { productId: keyboardId, quantity: 1 },
        ]),
      );
      await commandBus.execute(
        new ReserveStockCommand(invoiced, [
          { productId: keyboardId, quantity: 2 },
        ]),
      );
      spy.clear();

      await commandBus.execute(new ReleaseReservationCommand(released));
      await commandBus.execute(new DeductStockCommand(invoiced));

      expect(spy.events).toEqual([
        new ReservationReleased(released, [
          { productId: keyboardId, quantity: 1 },
        ]),
        new StockDeducted(invoiced, [{ productId: keyboardId, quantity: 2 }]),
      ]);
    });

    it('publishes nothing when there is no reservation to release', async () => {
      await commandBus.execute(new ReleaseReservationCommand(randomUUID()));

      expect(spy.events).toEqual([]);
    });
  });
});
