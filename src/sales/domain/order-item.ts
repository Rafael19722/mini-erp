import { Money } from '../../shared/domain/money.js';
import { assertPositiveQuantity } from '../../shared/domain/quantity.js';

export class OrderItem {
  private constructor(
    readonly productId: string,
    readonly quantity: number,
    readonly unitPrice: Money,
  ) {}

  static create(productId: string, quantity: number, unitPrice: Money) {
    assertPositiveQuantity(quantity);
    return new OrderItem(productId, quantity, unitPrice);
  }

  increaseQuantity(quantity: number): OrderItem {
    assertPositiveQuantity(quantity);
    return new OrderItem(
      this.productId,
      this.quantity + quantity,
      this.unitPrice,
    );
  }

  get total(): Money {
    return this.unitPrice.multiply(this.quantity);
  }
}
