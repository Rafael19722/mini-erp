import { assertPositiveQuantity } from '../../shared/domain/quantity.js';

export class Reservation {
  private constructor(
    readonly orderId: string,
    readonly quantity: number,
  ) {}

  static create(orderId: string, quantity: number): Reservation {
    assertPositiveQuantity(quantity);
    return new Reservation(orderId, quantity);
  }
}
