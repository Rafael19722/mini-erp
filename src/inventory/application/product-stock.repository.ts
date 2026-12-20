import { ProductStock } from '../domain/product-stock.js';

export abstract class ProductStockRepository {
  abstract getMany(productIds: string[]): Promise<ProductStock[]>;
  abstract findReservedFor(orderId: string): Promise<ProductStock[]>;
  abstract saveAll(stocks: ProductStock[]): Promise<void>;

  async get(productId: string): Promise<ProductStock> {
    const [stock] = await this.getMany([productId]);
    return stock;
  }
}
