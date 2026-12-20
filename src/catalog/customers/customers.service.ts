import { randomUUID } from 'node:crypto';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Kysely, Selectable } from 'kysely';
import { CustomersTable, DATABASE, Database } from '../../database/database.js';
import {
  CreateCustomerDto,
  CustomerResponse,
  UpdateCustomerDto,
} from './customer.dto.js';

@Injectable()
export class CustomersService {
  constructor(@Inject(DATABASE) private readonly db: Kysely<Database>) {}

  async create(dto: CreateCustomerDto): Promise<CustomerResponse> {
    const row = await this.db
      .insertInto('customers')
      .values({ id: randomUUID(), name: dto.name, email: dto.email ?? null })
      .returningAll()
      .executeTakeFirstOrThrow();
    return toResponse(row);
  }

  async list(): Promise<CustomerResponse[]> {
    const rows = await this.db
      .selectFrom('customers')
      .selectAll()
      .orderBy('name')
      .execute();
    return rows.map(toResponse);
  }

  async get(id: string): Promise<CustomerResponse> {
    const row = await this.db
      .selectFrom('customers')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
    if (!row) {
      throw new NotFoundException(`Customer ${id} not found`);
    }
    return toResponse(row);
  }

  async update(id: string, dto: UpdateCustomerDto): Promise<CustomerResponse> {
    if (dto.name === undefined && dto.email === undefined) {
      return this.get(id);
    }

    const row = await this.db
      .updateTable('customers')
      .set({ name: dto.name, email: dto.email })
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
    if (!row) {
      throw new NotFoundException(`Customer ${id} not found`);
    }
    return toResponse(row);
  }
}

function toResponse(row: Selectable<CustomersTable>): CustomerResponse {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    createdAt: row.created_at,
  };
}
