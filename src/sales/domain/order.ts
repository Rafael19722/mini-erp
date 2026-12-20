import { Money } from '../../shared/domain/money.js';
import {
  InvalidOrderStateError,
  OrderAction,
  OrderHasNoItemsError,
  OrderItemNotFoundError,
} from './order.errors.js';
import { OrderItem } from './order-item.js';
import { OrderStatus } from './order-status.js';

export type ApprovalOutcome = 'approved' | 'discarded';

export class Order {
  private constructor(
    readonly id: string,
    readonly customerId: string,
    readonly createdAt: Date,
    readonly version: number,
    private currentStatus: OrderStatus,
    private currentItems: OrderItem[],
  ) {}

  static create(params: {
    id: string;
    customerId: string;
    createdAt: Date;
  }): Order {
    return new Order(
      params.id,
      params.customerId,
      params.createdAt,
      0,
      OrderStatus.Draft,
      [],
    );
  }

  static restore(params: {
    id: string;
    customerId: string;
    createdAt: Date;
    version: number;
    status: OrderStatus;
    items: { productId: string; quantity: number; unitPrice: Money }[];
  }): Order {
    return new Order(
      params.id,
      params.customerId,
      params.createdAt,
      params.version,
      params.status,
      params.items.map((item) =>
        OrderItem.create(item.productId, item.quantity, item.unitPrice),
      ),
    );
  }

  get status(): OrderStatus {
    return this.currentStatus;
  }

  get items(): readonly OrderItem[] {
    return this.currentItems;
  }

  get total(): Money {
    return this.currentItems.reduce(
      (sum, item) => sum.add(item.total),
      Money.zero(),
    );
  }

  addItem(params: {
    productId: string;
    quantity: number;
    unitPrice: Money;
  }): void {
    this.ensureStatus('addItem', OrderStatus.Draft);

    const existing = this.findItem(params.productId);
    if (existing) {
      this.replaceItem(existing.increaseQuantity(params.quantity));
      return;
    }

    this.currentItems = [
      ...this.currentItems,
      OrderItem.create(params.productId, params.quantity, params.unitPrice),
    ];
  }

  removeItem(productId: string): void {
    this.ensureStatus('removeItem', OrderStatus.Draft);

    if (!this.findItem(productId)) {
      throw new OrderItemNotFoundError(productId);
    }

    this.currentItems = this.currentItems.filter(
      (item) => item.productId !== productId,
    );
  }

  requestApproval(): void {
    this.ensureStatus('requestApproval', OrderStatus.Draft);

    if (this.currentItems.length === 0) {
      throw new OrderHasNoItemsError();
    }

    this.currentStatus = OrderStatus.PendingReservation;
  }

  confirmApproval(): ApprovalOutcome {
    if (this.currentStatus === OrderStatus.Cancelled) {
      return 'discarded';
    }

    this.ensureStatus('confirmApproval', OrderStatus.PendingReservation);
    this.currentStatus = OrderStatus.Approved;
    return 'approved';
  }

  rejectApproval(): void {
    this.ensureStatus('rejectApproval', OrderStatus.PendingReservation);
    this.currentStatus = OrderStatus.Draft;
  }

  invoice(): void {
    this.ensureStatus('invoice', OrderStatus.Approved);
    this.currentStatus = OrderStatus.Invoiced;
  }

  cancel(): void {
    this.ensureStatus(
      'cancel',
      OrderStatus.Draft,
      OrderStatus.PendingReservation,
      OrderStatus.Approved,
    );
    this.currentStatus = OrderStatus.Cancelled;
  }

  private ensureStatus(action: OrderAction, ...allowed: OrderStatus[]): void {
    if (!allowed.includes(this.currentStatus)) {
      throw new InvalidOrderStateError(action, this.currentStatus);
    }
  }

  private findItem(productId: string): OrderItem | undefined {
    return this.currentItems.find((item) => item.productId === productId);
  }

  private replaceItem(updated: OrderItem): void {
    this.currentItems = this.currentItems.map((item) =>
      item.productId === updated.productId ? updated : item,
    );
  }
}
