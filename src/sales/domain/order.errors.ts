import { DomainError } from '../../shared/domain/domain-error.js';
import { OrderStatus } from './order-status.js';

export type OrderAction =
  | 'addItem'
  | 'removeItem'
  | 'requestApproval'
  | 'confirmApproval'
  | 'rejectApproval'
  | 'invoice'
  | 'cancel';

export class InvalidOrderStateError extends DomainError {
  readonly code = 'ORDER_INVALID_STATE';

  constructor(
    readonly action: OrderAction,
    readonly status: OrderStatus,
  ) {
    super(`Cannot ${action} an order with status ${status}`);
  }
}

export class OrderHasNoItemsError extends DomainError {
  readonly code = 'ORDER_HAS_NO_ITEMS';

  constructor() {
    super('Cannot request approval for an order without items');
  }
}

export class OrderItemNotFoundError extends DomainError {
  readonly code = 'ORDER_ITEM_NOT_FOUND';

  constructor(readonly productId: string) {
    super(`Order has no item for product ${productId}`);
  }
}
