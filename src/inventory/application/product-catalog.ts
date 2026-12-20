export abstract class ProductCatalog {
  abstract productExists(productId: string): Promise<boolean>;
}
