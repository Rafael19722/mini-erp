import { InvalidMoneyError, Money } from '../../shared/domain/money.js';
import { InvalidQuantityError } from '../../shared/domain/quantity.js';
import { Order } from './order.js';
import {
  InvalidOrderStateError,
  OrderAction,
  OrderHasNoItemsError,
  OrderItemNotFoundError,
} from './order.errors.js';
import { OrderStatus } from './order-status.js';

const PRODUCT_A = 'product-a';
const PRODUCT_B = 'product-b';

function draftOrder(): Order {
  return Order.create({
    id: 'order-1',
    customerId: 'customer-1',
    createdAt: new Date('2026-12-20T10:00:00Z'),
  });
}

function orderWithItem(): Order {
  const order = draftOrder();
  order.addItem({
    productId: PRODUCT_A,
    quantity: 2,
    unitPrice: Money.fromCents(1000),
  });
  return order;
}

function orderIn(status: OrderStatus): Order {
  const order = orderWithItem();
  switch (status) {
    case OrderStatus.Draft:
      break;
    case OrderStatus.PendingReservation:
      order.requestApproval();
      break;
    case OrderStatus.Approved:
      order.requestApproval();
      order.confirmApproval();
      break;
    case OrderStatus.Invoiced:
      order.requestApproval();
      order.confirmApproval();
      order.invoice();
      break;
    case OrderStatus.Cancelled:
      order.cancel();
      break;
  }
  return order;
}

const actions: Record<OrderAction, (order: Order) => unknown> = {
  addItem: (order) =>
    order.addItem({
      productId: PRODUCT_B,
      quantity: 1,
      unitPrice: Money.fromCents(500),
    }),
  removeItem: (order) => order.removeItem(PRODUCT_A),
  requestApproval: (order) => order.requestApproval(),
  confirmApproval: (order) => order.confirmApproval(),
  rejectApproval: (order) => order.rejectApproval(),
  invoice: (order) => order.invoice(),
  cancel: (order) => order.cancel(),
};

const allowedTransitions: Record<OrderAction, OrderStatus[]> = {
  addItem: [OrderStatus.Draft],
  removeItem: [OrderStatus.Draft],
  requestApproval: [OrderStatus.Draft],
  confirmApproval: [OrderStatus.PendingReservation, OrderStatus.Cancelled],
  rejectApproval: [OrderStatus.PendingReservation],
  invoice: [OrderStatus.Approved],
  cancel: [
    OrderStatus.Draft,
    OrderStatus.PendingReservation,
    OrderStatus.Approved,
  ],
};

const forbiddenTransitions = (
  Object.keys(allowedTransitions) as OrderAction[]
).flatMap((action) =>
  Object.values(OrderStatus)
    .filter((status) => !allowedTransitions[action].includes(status))
    .map((status) => ({ action, status })),
);

describe('Order', () => {
  describe('creation', () => {
    it('starts as an empty draft', () => {
      const order = draftOrder();

      expect(order.status).toBe(OrderStatus.Draft);
      expect(order.items).toHaveLength(0);
      expect(order.total.cents).toBe(0);
      expect(order.version).toBe(0);
    });
  });

  describe('restoration', () => {
    it('rebuilds an order from its persisted state', () => {
      const order = Order.restore({
        id: 'order-9',
        customerId: 'customer-1',
        createdAt: new Date('2026-12-20T10:00:00Z'),
        version: 4,
        status: OrderStatus.Approved,
        items: [
          {
            productId: PRODUCT_A,
            quantity: 2,
            unitPrice: Money.fromCents(1000),
          },
        ],
      });

      expect(order.status).toBe(OrderStatus.Approved);
      expect(order.version).toBe(4);
      expect(order.total.cents).toBe(2000);
      expect(() => order.invoice()).not.toThrow();
    });
  });

  describe('items', () => {
    it('adds an item with the unit price frozen at that moment', () => {
      const order = orderWithItem();

      expect(order.items).toHaveLength(1);
      expect(order.items[0].productId).toBe(PRODUCT_A);
      expect(order.items[0].quantity).toBe(2);
      expect(order.items[0].unitPrice.cents).toBe(1000);
    });

    it('sums the quantity when the same product is added again', () => {
      const order = orderWithItem();

      order.addItem({
        productId: PRODUCT_A,
        quantity: 3,
        unitPrice: Money.fromCents(1500),
      });

      expect(order.items).toHaveLength(1);
      expect(order.items[0].quantity).toBe(5);
      expect(order.items[0].unitPrice.cents).toBe(1000);
    });

    it.each([0, -1, 1.5])('rejects quantity %s', (quantity) => {
      const order = orderWithItem();

      expect(() =>
        order.addItem({
          productId: PRODUCT_B,
          quantity,
          unitPrice: Money.fromCents(500),
        }),
      ).toThrow(InvalidQuantityError);
      expect(() =>
        order.addItem({
          productId: PRODUCT_A,
          quantity,
          unitPrice: Money.fromCents(1000),
        }),
      ).toThrow(InvalidQuantityError);
      expect(order.items).toHaveLength(1);
      expect(order.items[0].quantity).toBe(2);
    });

    it('cannot have a negative unit price', () => {
      expect(() => Money.fromCents(-1)).toThrow(InvalidMoneyError);
    });

    it('removes an item', () => {
      const order = orderWithItem();

      order.removeItem(PRODUCT_A);

      expect(order.items).toHaveLength(0);
    });

    it('rejects removing an item that does not exist', () => {
      const order = orderWithItem();

      expect(() => order.removeItem(PRODUCT_B)).toThrow(OrderItemNotFoundError);
    });

    it('computes the total from all items', () => {
      const order = orderWithItem();
      order.addItem({
        productId: PRODUCT_B,
        quantity: 3,
        unitPrice: Money.fromCents(250),
      });

      expect(order.total.cents).toBe(2 * 1000 + 3 * 250);
    });
  });

  describe('approval', () => {
    it('cannot request approval without items', () => {
      expect(() => draftOrder().requestApproval()).toThrow(
        OrderHasNoItemsError,
      );
    });

    it('waits for the stock reservation after requesting approval', () => {
      const order = orderWithItem();

      order.requestApproval();

      expect(order.status).toBe(OrderStatus.PendingReservation);
    });

    it('is approved when the reservation is confirmed', () => {
      const order = orderIn(OrderStatus.PendingReservation);

      expect(order.confirmApproval()).toBe('approved');
      expect(order.status).toBe(OrderStatus.Approved);
    });

    it('goes back to an editable draft when the reservation is rejected', () => {
      const order = orderIn(OrderStatus.PendingReservation);

      order.rejectApproval();
      order.addItem({
        productId: PRODUCT_B,
        quantity: 1,
        unitPrice: Money.fromCents(500),
      });

      expect(order.status).toBe(OrderStatus.Draft);
      expect(order.items).toHaveLength(2);
    });

    it('discards a confirmation that arrives after the order was cancelled', () => {
      const order = orderIn(OrderStatus.PendingReservation);
      order.cancel();

      expect(order.confirmApproval()).toBe('discarded');
      expect(order.status).toBe(OrderStatus.Cancelled);
    });
  });

  describe('invoicing', () => {
    it('invoices an approved order', () => {
      const order = orderIn(OrderStatus.Approved);

      order.invoice();

      expect(order.status).toBe(OrderStatus.Invoiced);
    });
  });

  describe('cancellation', () => {
    it.each([
      OrderStatus.Draft,
      OrderStatus.PendingReservation,
      OrderStatus.Approved,
    ])('cancels an order with status %s', (status) => {
      const order = orderIn(status);

      order.cancel();

      expect(order.status).toBe(OrderStatus.Cancelled);
    });
  });

  describe('state machine', () => {
    it.each(forbiddenTransitions)(
      'rejects $action when status is $status',
      ({ action, status }) => {
        const order = orderIn(status);

        let error: unknown;
        try {
          actions[action](order);
        } catch (caught) {
          error = caught;
        }

        expect(error).toBeInstanceOf(InvalidOrderStateError);
        expect(error).toMatchObject({ action, status });
        expect(order.status).toBe(status);
      },
    );
  });
});
