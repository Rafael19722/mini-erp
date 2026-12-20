import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { createTestApp, resetDatabase } from './support/test-app.js';

describe('Products', () => {
  let app: INestApplication<App>;

  const keyboard = {
    code: 'KB-001',
    description: 'Mechanical keyboard',
    listPriceCents: 34990,
  };

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDatabase(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it('creates, reads, lists and updates a product', async () => {
    const created = await request(app.getHttpServer())
      .post('/products')
      .send(keyboard)
      .expect(201);

    expect(created.body).toMatchObject({ id: expect.any(String), ...keyboard });
    const id = created.body.id as string;

    await request(app.getHttpServer())
      .get(`/products/${id}`)
      .expect(200)
      .expect((response) => expect(response.body.code).toBe('KB-001'));

    await request(app.getHttpServer())
      .patch(`/products/${id}`)
      .send({ listPriceCents: 29990 })
      .expect(200)
      .expect((response) => {
        expect(response.body.listPriceCents).toBe(29990);
        expect(response.body.description).toBe('Mechanical keyboard');
      });

    const list = await request(app.getHttpServer())
      .get('/products')
      .expect(200);
    expect(list.body).toHaveLength(1);
  });

  it('rejects a duplicated code on create', async () => {
    await request(app.getHttpServer())
      .post('/products')
      .send(keyboard)
      .expect(201);

    await request(app.getHttpServer())
      .post('/products')
      .send({ ...keyboard, description: 'Another one' })
      .expect(409);
  });

  it('rejects a duplicated code on update', async () => {
    await request(app.getHttpServer())
      .post('/products')
      .send(keyboard)
      .expect(201);
    const mouse = await request(app.getHttpServer())
      .post('/products')
      .send({ code: 'MS-001', description: 'Mouse', listPriceCents: 9990 })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/products/${mouse.body.id}`)
      .send({ code: 'KB-001' })
      .expect(409);
  });

  it.each([
    [{ ...keyboard, listPriceCents: -1 }],
    [{ ...keyboard, listPriceCents: 10.5 }],
    [{ ...keyboard, listPriceCents: '100' }],
    [{ ...keyboard, code: '' }],
    [{ description: 'No code', listPriceCents: 100 }],
  ])('rejects invalid payload %j', async (payload) => {
    await request(app.getHttpServer())
      .post('/products')
      .send(payload)
      .expect(400);
  });

  it('returns 404 when updating an unknown product', async () => {
    await request(app.getHttpServer())
      .patch('/products/7b0a4c3e-0d55-4f5b-9a57-0c2c3f1b7e10')
      .send({ description: 'Ghost' })
      .expect(404);
  });
});
