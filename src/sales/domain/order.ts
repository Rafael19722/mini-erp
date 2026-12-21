import { AggregateRoot } from '../../shared/domain/aggregate-root.js';
import { Money } from '../../shared/domain/money.js';
import {
  InvalidOrderStateError,
  OrderAction,
  OrderHasNoItemsError,
  OrderItemNotFoundError,
} from './order.errors.js';
import {
  ApprovalDiscarded,
  ApprovalRejected,
  ApprovalRequested,
  ItemAdded,
  ItemRemoved,
  OrderApproved,
  OrderCancelled,
  OrderCreated,
  OrderInvoiced,
  StockShortage,
} from './order.events.js';
import { OrderItem } from './order-item.js';
import { OrderStatus } from './order-status.js';

export type ApprovalOutcome = 'approved' | 'discarded';

export class Order extends AggregateRoot {
  private constructor(
    readonly id: string,
    readonly customerId: string,
    readonly createdAt: Date,
    readonly version: number,
    private currentStatus: OrderStatus,
    private currentItems: OrderItem[],
  ) {
    super();
  }

  static create(params: {
    id: string;
    customerId: string;
    createdAt: Date;
  }): Order {
    const order = new Order(
      params.id,
      params.customerId,
      params.createdAt,
      0,
      OrderStatus.Draft,
      [],
    );
    order.record(
      new OrderCreated(params.id, params.customerId, params.createdAt),
    );
    return order;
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
    const item = existing
      ? existing.increaseQuantity(params.quantity)
      : OrderItem.create(params.productId, params.quantity, params.unitPrice);

    if (existing) {
      this.replaceItem(item);
    } else {
      this.currentItems = [...this.currentItems, item];
    }

    this.record(
      new ItemAdded(
        this.id,
        params.productId,
        params.quantity,
        item.unitPrice.cents,
      ),
    );
  }

  removeItem(productId: string): void {
    this.ensureStatus('removeItem', OrderStatus.Draft);

    if (!this.findItem(productId)) {
      throw new OrderItemNotFoundError(productId);
    }

    this.currentItems = this.currentItems.filter(
      (item) => item.productId !== productId,
    );
    this.record(new ItemRemoved(this.id, productId));
  }

  requestApproval(): void {
    this.ensureStatus('requestApproval', OrderStatus.Draft);

    if (this.currentItems.length === 0) {
      throw new OrderHasNoItemsError();
    }

    this.currentStatus = OrderStatus.PendingReservation;
    this.record(
      new ApprovalRequested(
        this.id,
        this.currentItems.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
        })),
      ),
    );
  }

  confirmApproval(): ApprovalOutcome {
    if (this.currentStatus === OrderStatus.Cancelled) {
      this.record(new ApprovalDiscarded(this.id));
      return 'discarded';
    }

    this.ensureStatus('confirmApproval', OrderStatus.PendingReservation);
    this.currentStatus = OrderStatus.Approved;
    this.record(new OrderApproved(this.id));
    return 'approved';
  }

  rejectApproval(shortages: StockShortage[]): void {
    this.ensureStatus('rejectApproval', OrderStatus.PendingReservation);
    this.currentStatus = OrderStatus.Draft;
    this.record(new ApprovalRejected(this.id, shortages));
  }

  invoice(): void {
    this.ensureStatus('invoice', OrderStatus.Approved);
    this.currentStatus = OrderStatus.Invoiced;
    this.record(new OrderInvoiced(this.id, this.total.cents));
  }

  cancel(): void {
    this.ensureStatus(
      'cancel',
      OrderStatus.Draft,
      OrderStatus.PendingReservation,
      OrderStatus.Approved,
    );
    const previousStatus = this.currentStatus;
    this.currentStatus = OrderStatus.Cancelled;
    this.record(new OrderCancelled(this.id, previousStatus));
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
