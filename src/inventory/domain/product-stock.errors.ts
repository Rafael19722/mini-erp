import { DomainError } from '../../shared/domain/domain-error.js';

export class ReservationNotFoundError extends DomainError {
  readonly code = 'RESERVATION_NOT_FOUND';

  constructor(
    readonly productId: string,
    readonly orderId: string,
  ) {
    super(`Product ${productId} has no reservation for order ${orderId}`);
  }
}
