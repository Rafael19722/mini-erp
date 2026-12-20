import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Kysely, Selectable } from 'kysely';
import { DATABASE, Database, ProductsTable } from '../../database/database.js';
import { isUniqueViolation } from '../../database/errors.js';
import {
  CreateProductDto,
  ProductResponse,
  UpdateProductDto,
} from './product.dto.js';

@Injectable()
export class ProductsService {
  constructor(@Inject(DATABASE) private readonly db: Kysely<Database>) {}

  async create(dto: CreateProductDto): Promise<ProductResponse> {
    try {
      const row = await this.db
        .insertInto('products')
        .values({
          id: randomUUID(),
          code: dto.code,
          description: dto.description,
          list_price_cents: dto.listPriceCents,
        })
        .returningAll()
        .executeTakeFirstOrThrow();
      return toResponse(row);
    } catch (error) {
      throw translateUniqueViolation(error, dto.code);
    }
  }

  async list(): Promise<ProductResponse[]> {
    const rows = await this.db
      .selectFrom('products')
      .selectAll()
      .orderBy('code')
      .execute();
    return rows.map(toResponse);
  }

  async get(id: string): Promise<ProductResponse> {
    const row = await this.db
      .selectFrom('products')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
    if (!row) {
      throw new NotFoundException(`Product ${id} not found`);
    }
    return toResponse(row);
  }

  async update(id: string, dto: UpdateProductDto): Promise<ProductResponse> {
    if (
      dto.code === undefined &&
      dto.description === undefined &&
      dto.listPriceCents === undefined
    ) {
      return this.get(id);
    }

    try {
      const row = await this.db
        .updateTable('products')
        .set({
          code: dto.code,
          description: dto.description,
          list_price_cents: dto.listPriceCents,
        })
        .where('id', '=', id)
        .returningAll()
        .executeTakeFirst();
      if (!row) {
        throw new NotFoundException(`Product ${id} not found`);
      }
      return toResponse(row);
    } catch (error) {
      throw translateUniqueViolation(error, dto.code);
    }
  }
}

function translateUniqueViolation(error: unknown, code?: string): unknown {
  if (isUniqueViolation(error)) {
    return new ConflictException(`Product code ${code} is already in use`);
  }
  return error;
}

function toResponse(row: Selectable<ProductsTable>): ProductResponse {
  return {
    id: row.id,
    code: row.code,
    description: row.description,
    listPriceCents: row.list_price_cents,
    createdAt: row.created_at,
  };
}
