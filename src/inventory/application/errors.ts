import { DomainError } from '../../shared/domain/domain-error.js';

export class ProductNotFoundError extends DomainError {
  readonly code = 'PRODUCT_NOT_FOUND';

  constructor(readonly productId: string) {
    super(`Product ${productId} not found`);
  }
}

export class OrderReservationNotFoundError extends DomainError {
  readonly code = 'RESERVATION_NOT_FOUND';

  constructor(readonly orderId: string) {
    super(`There is no stock reserved for order ${orderId}`);
  }
}
