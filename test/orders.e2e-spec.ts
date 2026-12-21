import { INestApplication } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { ConfirmApprovalCommand } from '../src/sales/application/commands/confirm-approval.js';
import { RejectApprovalCommand } from '../src/sales/application/commands/reject-approval.js';
import { OrderRepository } from '../src/sales/application/order.repository.js';
import { OrderStatus } from '../src/sales/domain/order-status.js';
import { createCustomer, createProduct } from './support/fixtures.js';
import { createTestApp, resetDatabase } from './support/test-app.js';

const UNKNOWN_ID = '7b0a4c3e-0d55-4f5b-9a57-0c2c3f1b7e10';

describe('Orders', () => {
  let app: INestApplication<App>;
  let orders: OrderRepository;
  let commandBus: CommandBus;
  let customerId: string;
  let keyboardId: string;
  let mouseId: string;

  const http = () => request(app.getHttpServer());

  async function createOrder(): Promise<string> {
    const response = await http()
      .post('/orders')
      .send({ customerId })
      .expect(201);
    return response.body.id as string;
  }

  function addItem(orderId: string, productId: string, quantity: number) {
    return http()
      .post(`/orders/${orderId}/items`)
      .send({ productId, quantity });
  }

  async function pendingOrder(): Promise<string> {
    const orderId = await createOrder();
    await addItem(orderId, keyboardId, 1).expect(204);
    await http().post(`/orders/${orderId}/approval-request`).expect(202);
    return orderId;
  }

  beforeAll(async () => {
    app = await createTestApp();
    orders = app.get(OrderRepository);
    commandBus = app.get(CommandBus);
  });

  beforeEach(async () => {
    await resetDatabase(app);
    customerId = await createCustomer(app);
    keyboardId = await createProduct(app, 'KB-001', 34990);
    mouseId = await createProduct(app, 'MS-001', 9990);
  });

  afterAll(async () => {
    await app.close();
  });

  it('creates a draft order and persists its items', async () => {
    const orderId = await createOrder();

    await addItem(orderId, keyboardId, 1).expect(204);
    await addItem(orderId, mouseId, 2).expect(204);

    const order = await orders.getById(orderId);
    expect(order.status).toBe(OrderStatus.Draft);
    expect(order.customerId).toBe(customerId);
    expect(order.items.map((item) => item.productId)).toEqual([
      keyboardId,
      mouseId,
    ]);
    expect(order.total.cents).toBe(34990 + 2 * 9990);
  });

  it('freezes the unit price when the item is added', async () => {
    const orderId = await createOrder();
    await addItem(orderId, keyboardId, 1).expect(204);

    await http()
      .patch(`/products/${keyboardId}`)
      .send({ listPriceCents: 39990 })
      .expect(200);
    await addItem(orderId, keyboardId, 2).expect(204);

    const order = await orders.getById(orderId);
    expect(order.items).toHaveLength(1);
    expect(order.items[0].quantity).toBe(3);
    expect(order.items[0].unitPrice.cents).toBe(34990);
  });

  it('removes an item', async () => {
    const orderId = await createOrder();
    await addItem(orderId, keyboardId, 1).expect(204);

    await http().delete(`/orders/${orderId}/items/${keyboardId}`).expect(204);

    expect((await orders.getById(orderId)).items).toHaveLength(0);
  });

  it('goes through approval, confirmation and invoicing', async () => {
    const orderId = await pendingOrder();
    expect((await orders.getById(orderId)).status).toBe(
      OrderStatus.PendingReservation,
    );

    const outcome = await commandBus.execute(
      new ConfirmApprovalCommand(orderId),
    );
    expect(outcome).toBe('approved');

    await http().post(`/orders/${orderId}/invoice`).expect(204);
    expect((await orders.getById(orderId)).status).toBe(OrderStatus.Invoiced);
  });

  it('returns to an editable draft when the approval is rejected', async () => {
    const orderId = await pendingOrder();

    await commandBus.execute(new RejectApprovalCommand(orderId, []));
    await addItem(orderId, mouseId, 1).expect(204);

    const order = await orders.getById(orderId);
    expect(order.status).toBe(OrderStatus.Draft);
    expect(order.items).toHaveLength(2);
  });

  it('discards a confirmation that arrives after cancellation', async () => {
    const orderId = await pendingOrder();

    await http().post(`/orders/${orderId}/cancel`).expect(204);
    const outcome = await commandBus.execute(
      new ConfirmApprovalCommand(orderId),
    );

    expect(outcome).toBe('discarded');
    expect((await orders.getById(orderId)).status).toBe(OrderStatus.Cancelled);
  });

  describe('errors', () => {
    it('rejects an order for an unknown customer', async () => {
      await http()
        .post('/orders')
        .send({ customerId: UNKNOWN_ID })
        .expect(422)
        .expect((response) =>
          expect(response.body.code).toBe('CUSTOMER_NOT_FOUND'),
        );
    });

    it('rejects an unknown product', async () => {
      const orderId = await createOrder();

      await addItem(orderId, UNKNOWN_ID, 1)
        .expect(422)
        .expect((response) =>
          expect(response.body.code).toBe('PRODUCT_NOT_FOUND'),
        );
    });

    it('returns 404 for an unknown order', async () => {
      await addItem(UNKNOWN_ID, keyboardId, 1)
        .expect(404)
        .expect((response) =>
          expect(response.body.code).toBe('ORDER_NOT_FOUND'),
        );
    });

    it('returns 404 when removing an item that is not in the order', async () => {
      const orderId = await createOrder();

      await http()
        .delete(`/orders/${orderId}/items/${keyboardId}`)
        .expect(404)
        .expect((response) =>
          expect(response.body.code).toBe('ORDER_ITEM_NOT_FOUND'),
        );
    });

    it('rejects approval of an order without items', async () => {
      const orderId = await createOrder();

      await http()
        .post(`/orders/${orderId}/approval-request`)
        .expect(422)
        .expect((response) =>
          expect(response.body.code).toBe('ORDER_HAS_NO_ITEMS'),
        );
    });

    it('returns 409 when the order is not in the right status', async () => {
      const orderId = await pendingOrder();

      await addItem(orderId, mouseId, 1)
        .expect(409)
        .expect((response) =>
          expect(response.body).toMatchObject({
            code: 'ORDER_INVALID_STATE',
            message: 'Cannot addItem an order with status pending_reservation',
          }),
        );
      await http().post(`/orders/${orderId}/invoice`).expect(409);
    });

    it.each([
      [{ productId: 'not-a-uuid', quantity: 1 }],
      [{ quantity: 1 }],
      [{ productId: UNKNOWN_ID, quantity: 0 }],
      [{ productId: UNKNOWN_ID, quantity: 1.5 }],
    ])('rejects invalid item payload %j', async (payload) => {
      const orderId = await createOrder();

      await http().post(`/orders/${orderId}/items`).send(payload).expect(400);
    });
  });
});
