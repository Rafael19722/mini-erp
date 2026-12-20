import { Money } from '../../shared/domain/money.js';

export abstract class Catalog {
  abstract customerExists(customerId: string): Promise<boolean>;
  abstract findListPrice(productId: string): Promise<Money | undefined>;
}
