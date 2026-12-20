import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';

export async function createCustomer(
  app: INestApplication<App>,
  name = 'Acme Ltda',
): Promise<string> {
  const response = await request(app.getHttpServer())
    .post('/customers')
    .send({ name })
    .expect(201);
  return response.body.id as string;
}

export async function createProduct(
  app: INestApplication<App>,
  code: string,
  listPriceCents: number,
): Promise<string> {
  const response = await request(app.getHttpServer())
    .post('/products')
    .send({ code, description: `Product ${code}`, listPriceCents })
    .expect(201);
  return response.body.id as string;
}
