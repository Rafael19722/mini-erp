import { Migration } from 'kysely';
import * as createCatalogTables from './0001_create_catalog_tables.js';
import * as createOrderTables from './0002_create_order_tables.js';
import * as createStockTables from './0003_create_stock_tables.js';
import * as addAggregateVersions from './0004_add_aggregate_versions.js';

export const migrations: Record<string, Migration> = {
  '0001_create_catalog_tables': createCatalogTables,
  '0002_create_order_tables': createOrderTables,
  '0003_create_stock_tables': createStockTables,
  '0004_add_aggregate_versions': addAggregateVersions,
};
