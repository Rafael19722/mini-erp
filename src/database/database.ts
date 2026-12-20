import { Kysely, PostgresDialect } from 'kysely';
import pg from 'pg';

export type Database = Record<string, never>;

export const DATABASE = Symbol('DATABASE');

export function createDatabase(connectionString: string): Kysely<Database> {
  return new Kysely<Database>({
    dialect: new PostgresDialect({
      pool: new pg.Pool({ connectionString }),
    }),
  });
}
