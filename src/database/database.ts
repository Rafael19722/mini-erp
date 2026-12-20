import { Generated, Kysely, PostgresDialect } from 'kysely';
import pg from 'pg';

export interface CustomersTable {
  id: string;
  name: string;
  email: string | null;
  created_at: Generated<Date>;
}

export interface ProductsTable {
  id: string;
  code: string;
  description: string;
  list_price_cents: number;
  created_at: Generated<Date>;
}

export interface Database {
  customers: CustomersTable;
  products: ProductsTable;
}

export const DATABASE = Symbol('DATABASE');

export function createDatabase(connectionString: string): Kysely<Database> {
  return new Kysely<Database>({
    dialect: new PostgresDialect({
      pool: new pg.Pool({ connectionString }),
    }),
  });
}
