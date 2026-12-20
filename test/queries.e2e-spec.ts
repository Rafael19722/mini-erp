import { INestApplication } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { ReserveStockCommand } from '../src/inventory/application/commands/reserve-stock.js';
import { ConfirmApprovalCommand } from '../src/sales/application/commands/confirm-approval.js';
import { createCustomer, createProduct } from './support/fixtures.js';
import { createTestApp, resetDatabase } from './support/test-app.js';

const UNKNOWN_ID = '7b0a4c3e-0d55-4f5b-9a57-0c2c3f1b7e10';

describe('Queries', () => {
  let app: INestApplication<App>;
  let commandBus: CommandBus;
  let acmeId: string;
  let betaId: string;
  let keyboardId: string;
  let mouseId: string;
  let cableId: string;
  let draftOrderId: string;
  let approvedOrderId: string;
  let emptyOrderId: string;

  const http = () => request(app.getHttpServer());

  async function createOrder(customerId: string): Promise<string> {
    const response = await http()
      .post('/orders')
      .send({ customerId })
      .expect(201);
    return response.body.id as string;
  }

  async function addItem(orderId: string, productId: string, quantity: number) {
    await http()
      .post(`/orders/${orderId}/items`)
      .send({ productId, quantity })
      .expect(204);
  }

  beforeAll(async () => {
    app = await createTestApp();
    commandBus = app.get(CommandBus);
  });

  beforeEach(async () => {
    await resetDatabase(app);
    acmeId = await createCustomer(app, 'Acme Ltda');
    betaId = await createCustomer(app, 'Beta S.A.');
    keyboardId = await createProduct(app, 'KB-001', 34990);
    mouseId = await createProduct(app, 'MS-001', 9990);
    cableId = await createProduct(app, 'CB-001', 1990);
    await http().post(`/stock/${keyboardId}/entries`).send({ quantity: 5 });
    await http().post(`/stock/${mouseId}/entries`).send({ quantity: 10 });

    draftOrderId = await createOrder(acmeId);
    await addItem(draftOrderId, keyboardId, 1);
    await addItem(draftOrderId, mouseId, 2);

    approvedOrderId = await createOrder(betaId);
    await addItem(approvedOrderId, keyboardId, 2);
    await http()
      .post(`/orders/${approvedOrderId}/approval-request`)
      .expect(202);
    await commandBus.execute(
      new ReserveStockCommand(approvedOrderId, [
        { productId: keyboardId, quantity: 2 },
      ]),
    );
    await commandBus.execute(new ConfirmApprovalCommand(approvedOrderId));

    emptyOrderId = await createOrder(acmeId);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /orders', () => {
    it('lists orders newest first with customer, item count and total', async () => {
      const response = await http().get('/orders').expect(200);

      expect(response.body).toHaveLength(3);
      const createdAt = response.body.map((order: { createdAt: string }) =>
        Date.parse(order.createdAt),
      );
      expect(createdAt).toEqual([...createdAt].sort((a, b) => b - a));

      const byId = new Map(
        response.body.map((order: { id: string }) => [order.id, order]),
      );
      expect(byId.get(draftOrderId)).toMatchObject({
        customer: { id: acmeId, name: 'Acme Ltda' },
        status: 'draft',
        itemCount: 2,
        totalCents: 34990 + 2 * 9990,
      });
      expect(byId.get(approvedOrderId)).toMatchObject({
        customer: { name: 'Beta S.A.' },
        status: 'approved',
        itemCount: 1,
        totalCents: 2 * 34990,
      });
      expect(byId.get(emptyOrderId)).toMatchObject({
        itemCount: 0,
        totalCents: 0,
      });
    });

    it('filters by status', async () => {
      const response = await http()
        .get('/orders')
        .query({ status: 'approved' })
        .expect(200);

      expect(response.body.map((order: { id: string }) => order.id)).toEqual([
        approvedOrderId,
      ]);
    });

    it('paginates', async () => {
      const all = await http().get('/orders').expect(200);
      const page = await http()
        .get('/orders')
        .query({ limit: 1, offset: 1 })
        .expect(200);

      expect(page.body).toHaveLength(1);
      expect(page.body[0].id).toBe(all.body[1].id);
    });

    it.each([
      [{ status: 'shipped' }],
      [{ limit: 0 }],
      [{ limit: 101 }],
      [{ offset: -1 }],
      [{ limit: 'ten' }],
    ])('rejects invalid filters %j', async (filters) => {
      await http().get('/orders').query(filters).expect(400);
    });
  });

  describe('GET /orders/:id', () => {
    it('returns the order with its items and totals', async () => {
      const response = await http().get(`/orders/${draftOrderId}`).expect(200);

      expect(response.body).toMatchObject({
        id: draftOrderId,
        customer: { id: acmeId, name: 'Acme Ltda' },
        status: 'draft',
        totalCents: 34990 + 2 * 9990,
        items: [
          {
            productId: keyboardId,
            productCode: 'KB-001',
            description: 'Product KB-001',
            quantity: 1,
            unitPriceCents: 34990,
            totalCents: 34990,
          },
          {
            productId: mouseId,
            productCode: 'MS-001',
            quantity: 2,
            unitPriceCents: 9990,
            totalCents: 19980,
          },
        ],
      });
    });

    it('shows the current product description but the frozen price', async () => {
      await http()
        .patch(`/products/${keyboardId}`)
        .send({ description: 'Mechanical keyboard', listPriceCents: 39990 })
        .expect(200);

      const response = await http().get(`/orders/${draftOrderId}`).expect(200);

      expect(response.body.items[0]).toMatchObject({
        description: 'Mechanical keyboard',
        unitPriceCents: 34990,
      });
    });

    it('returns 404 for an unknown order', async () => {
      await http()
        .get(`/orders/${UNKNOWN_ID}`)
        .expect(404)
        .expect((response) =>
          expect(response.body.code).toBe('ORDER_NOT_FOUND'),
        );
    });
  });

  describe('GET /stock', () => {
    it('lists on hand, reserved and available for every product', async () => {
      const response = await http().get('/stock').expect(200);

      expect(response.body).toEqual([
        expect.objectContaining({
          productId: cableId,
          onHand: 0,
          reserved: 0,
          available: 0,
        }),
        expect.objectContaining({
          productId: keyboardId,
          productCode: 'KB-001',
          onHand: 5,
          reserved: 2,
          available: 3,
        }),
        expect.objectContaining({
          productId: mouseId,
          onHand: 10,
          reserved: 0,
          available: 10,
        }),
      ]);
    });

    it('returns a single product', async () => {
      const response = await http().get(`/stock/${keyboardId}`).expect(200);

      expect(response.body).toMatchObject({
        onHand: 5,
        reserved: 2,
        available: 3,
      });
    });

    it('returns 404 for an unknown product', async () => {
      await http().get(`/stock/${UNKNOWN_ID}`).expect(404);
    });
  });
});
