import { assertPositiveQuantity } from '../../shared/domain/quantity.js';
import { ReservationNotFoundError } from './product-stock.errors.js';
import { Reservation } from './reservation.js';

export type ReservationOutcome =
  | { type: 'reserved' }
  | { type: 'already_reserved' }
  | { type: 'insufficient'; requested: number; available: number };

export class ProductStock {
  private constructor(
    readonly productId: string,
    readonly version: number,
    private currentOnHand: number,
    private currentReservations: Map<string, Reservation>,
  ) {}

  static empty(productId: string): ProductStock {
    return new ProductStock(productId, 0, 0, new Map());
  }

  static restore(params: {
    productId: string;
    version: number;
    onHand: number;
    reservations: { orderId: string; quantity: number }[];
  }): ProductStock {
    return new ProductStock(
      params.productId,
      params.version,
      params.onHand,
      new Map(
        params.reservations.map((reservation) => [
          reservation.orderId,
          Reservation.create(reservation.orderId, reservation.quantity),
        ]),
      ),
    );
  }

  get onHand(): number {
    return this.currentOnHand;
  }

  get reserved(): number {
    let total = 0;
    for (const reservation of this.currentReservations.values()) {
      total += reservation.quantity;
    }
    return total;
  }

  get available(): number {
    return this.currentOnHand - this.reserved;
  }

  get reservations(): readonly Reservation[] {
    return [...this.currentReservations.values()];
  }

  reservationFor(orderId: string): Reservation | undefined {
    return this.currentReservations.get(orderId);
  }

  registerEntry(quantity: number): void {
    assertPositiveQuantity(quantity);
    this.currentOnHand += quantity;
  }

  reserve(orderId: string, quantity: number): ReservationOutcome {
    const reservation = Reservation.create(orderId, quantity);

    if (this.currentReservations.has(orderId)) {
      return { type: 'already_reserved' };
    }

    if (quantity > this.available) {
      return {
        type: 'insufficient',
        requested: quantity,
        available: this.available,
      };
    }

    this.currentReservations.set(orderId, reservation);
    return { type: 'reserved' };
  }

  release(orderId: string): boolean {
    return this.currentReservations.delete(orderId);
  }

  deduct(orderId: string): void {
    const reservation = this.currentReservations.get(orderId);
    if (!reservation) {
      throw new ReservationNotFoundError(this.productId, orderId);
    }

    this.currentReservations.delete(orderId);
    this.currentOnHand -= reservation.quantity;
  }
}
