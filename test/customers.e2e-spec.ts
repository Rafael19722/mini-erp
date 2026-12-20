import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { createTestApp, resetDatabase } from './support/test-app.js';

describe('Customers', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it('creates, reads, lists and updates a customer', async () => {
    const created = await request(app.getHttpServer())
      .post('/customers')
      .send({ name: 'Acme Ltda', email: 'compras@acme.test' })
      .expect(201);

    expect(created.body).toMatchObject({
      id: expect.any(String),
      name: 'Acme Ltda',
      email: 'compras@acme.test',
    });
    const id = created.body.id as string;

    await request(app.getHttpServer())
      .get(`/customers/${id}`)
      .expect(200)
      .expect((response) => expect(response.body.name).toBe('Acme Ltda'));

    await request(app.getHttpServer())
      .patch(`/customers/${id}`)
      .send({ name: 'Acme S.A.' })
      .expect(200)
      .expect((response) => {
        expect(response.body.name).toBe('Acme S.A.');
        expect(response.body.email).toBe('compras@acme.test');
      });

    const list = await request(app.getHttpServer())
      .get('/customers')
      .expect(200);
    expect(list.body).toHaveLength(1);
  });

  it('creates a customer without email', async () => {
    const created = await request(app.getHttpServer())
      .post('/customers')
      .send({ name: 'Maria' })
      .expect(201);

    expect(created.body.email).toBeNull();
  });

  it.each([
    [{}],
    [{ name: '' }],
    [{ name: 'Maria', email: 'not-an-email' }],
    [{ name: 'Maria', unknownField: true }],
  ])('rejects invalid payload %j', async (payload) => {
    await request(app.getHttpServer())
      .post('/customers')
      .send(payload)
      .expect(400);
  });

  it('returns 404 for an unknown customer', async () => {
    await request(app.getHttpServer())
      .get('/customers/7b0a4c3e-0d55-4f5b-9a57-0c2c3f1b7e10')
      .expect(404);
  });

  it('returns 400 for an id that is not a uuid', async () => {
    await request(app.getHttpServer()).get('/customers/123').expect(400);
  });
});
