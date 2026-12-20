import { Migration } from 'kysely';
import * as createCatalogTables from './0001_create_catalog_tables.js';

export const migrations: Record<string, Migration> = {
  '0001_create_catalog_tables': createCatalogTables,
};
