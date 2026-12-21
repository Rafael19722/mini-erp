import { DomainEvent } from '../../shared/domain/domain-event.js';

export interface StockItem {
  productId: string;
  quantity: number;
}

export interface StockShortage {
  productId: string;
  requested: number;
  available: number;
}

export class StockEntryRegistered extends DomainEvent {
  constructor(
    readonly productId: string,
    readonly quantity: number,
  ) {
    super();
  }
}

export class StockReserved extends DomainEvent {
  constructor(
    readonly orderId: string,
    readonly items: StockItem[],
  ) {
    super();
  }
}

export class ReservationRejected extends DomainEvent {
  constructor(
    readonly orderId: string,
    readonly shortages: StockShortage[],
  ) {
    super();
  }
}

export class ReservationReleased extends DomainEvent {
  constructor(
    readonly orderId: string,
    readonly items: StockItem[],
  ) {
    super();
  }
}

export class StockDeducted extends DomainEvent {
  constructor(
    readonly orderId: string,
    readonly items: StockItem[],
  ) {
    super();
  }
}
