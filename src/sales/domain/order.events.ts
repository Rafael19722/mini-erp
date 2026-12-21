import { DomainEvent } from '../../shared/domain/domain-event.js';
import { OrderStatus } from './order-status.js';

export interface StockShortage {
  productId: string;
  requested: number;
  available: number;
}

export class OrderCreated extends DomainEvent {
  constructor(
    readonly orderId: string,
    readonly customerId: string,
    readonly createdAt: Date,
  ) {
    super();
  }
}

export class ItemAdded extends DomainEvent {
  constructor(
    readonly orderId: string,
    readonly productId: string,
    readonly quantity: number,
    readonly unitPriceCents: number,
  ) {
    super();
  }
}

export class ItemRemoved extends DomainEvent {
  constructor(
    readonly orderId: string,
    readonly productId: string,
  ) {
    super();
  }
}

export class ApprovalRequested extends DomainEvent {
  constructor(
    readonly orderId: string,
    readonly items: { productId: string; quantity: number }[],
  ) {
    super();
  }
}

export class OrderApproved extends DomainEvent {
  constructor(readonly orderId: string) {
    super();
  }
}

export class ApprovalDiscarded extends DomainEvent {
  constructor(readonly orderId: string) {
    super();
  }
}

export class ApprovalRejected extends DomainEvent {
  constructor(
    readonly orderId: string,
    readonly shortages: StockShortage[],
  ) {
    super();
  }
}

export class OrderInvoiced extends DomainEvent {
  constructor(
    readonly orderId: string,
    readonly totalCents: number,
  ) {
    super();
  }
}

export class OrderCancelled extends DomainEvent {
  constructor(
    readonly orderId: string,
    readonly previousStatus: OrderStatus,
  ) {
    super();
  }
}
