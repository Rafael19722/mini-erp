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

export interface OrdersTable {
  id: string;
  customer_id: string;
  status: string;
  created_at: Date;
  version: number;
}

export interface OrderItemsTable {
  order_id: string;
  product_id: string;
  line_number: number;
  quantity: number;
  unit_price_cents: number;
}

export interface ProductStocksTable {
  product_id: string;
  on_hand: number;
  version: number;
}

export interface StockReservationsTable {
  product_id: string;
  order_id: string;
  quantity: number;
}

export interface Database {
  customers: CustomersTable;
  products: ProductsTable;
  orders: OrdersTable;
  order_items: OrderItemsTable;
  product_stocks: ProductStocksTable;
  stock_reservations: StockReservationsTable;
}

export const DATABASE = Symbol('DATABASE');

export function createDatabase(connectionString: string): Kysely<Database> {
  return new Kysely<Database>({
    dialect: new PostgresDialect({
      pool: new pg.Pool({ connectionString }),
    }),
  });
}
