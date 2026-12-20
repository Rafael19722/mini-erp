import { InvalidQuantityError } from '../../shared/domain/quantity.js';
import { ProductStock } from './product-stock.js';
import { ReservationNotFoundError } from './product-stock.errors.js';

const PRODUCT = 'product-a';
const ORDER_A = 'order-a';
const ORDER_B = 'order-b';

function stockWith(onHand: number): ProductStock {
  const stock = ProductStock.empty(PRODUCT);
  stock.registerEntry(onHand);
  return stock;
}

function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

describe('ProductStock', () => {
  it('starts empty', () => {
    const stock = ProductStock.empty(PRODUCT);

    expect(stock.onHand).toBe(0);
    expect(stock.reserved).toBe(0);
    expect(stock.available).toBe(0);
    expect(stock.version).toBe(0);
  });

  it('is restored from its persisted state', () => {
    const stock = ProductStock.restore({
      productId: PRODUCT,
      version: 7,
      onHand: 10,
      reservations: [
        { orderId: ORDER_A, quantity: 4 },
        { orderId: ORDER_B, quantity: 3 },
      ],
    });

    expect(stock.version).toBe(7);
    expect(stock.reserved).toBe(7);
    expect(stock.available).toBe(3);
    expect(stock.reserve(ORDER_A, 4)).toEqual({ type: 'already_reserved' });
  });

  describe('entries', () => {
    it('increases the quantity on hand', () => {
      const stock = stockWith(10);

      stock.registerEntry(5);

      expect(stock.onHand).toBe(15);
      expect(stock.available).toBe(15);
    });

    it.each([0, -1, 2.5])('rejects quantity %s', (quantity) => {
      const stock = stockWith(10);

      expect(() => stock.registerEntry(quantity)).toThrow(InvalidQuantityError);
      expect(stock.onHand).toBe(10);
    });
  });

  describe('reservation', () => {
    it('reserves within the available quantity', () => {
      const stock = stockWith(10);

      expect(stock.reserve(ORDER_A, 4)).toEqual({ type: 'reserved' });
      expect(stock.onHand).toBe(10);
      expect(stock.reserved).toBe(4);
      expect(stock.available).toBe(6);
      expect(stock.reservationFor(ORDER_A)?.quantity).toBe(4);
    });

    it('reserves exactly what is available', () => {
      const stock = stockWith(5);

      expect(stock.reserve(ORDER_A, 5)).toEqual({ type: 'reserved' });
      expect(stock.available).toBe(0);
    });

    it('refuses to reserve more than is available, without changing anything', () => {
      const stock = stockWith(5);

      expect(stock.reserve(ORDER_A, 6)).toEqual({
        type: 'insufficient',
        requested: 6,
        available: 5,
      });
      expect(stock.reserved).toBe(0);
      expect(stock.reservationFor(ORDER_A)).toBeUndefined();
    });

    it('does not let two orders reserve the same units', () => {
      const stock = stockWith(5);

      stock.reserve(ORDER_A, 4);

      expect(stock.reserve(ORDER_B, 4)).toEqual({
        type: 'insufficient',
        requested: 4,
        available: 1,
      });
      expect(stock.reserved).toBe(4);
    });

    it('ignores a second reservation for the same order', () => {
      const stock = stockWith(10);
      stock.reserve(ORDER_A, 4);

      expect(stock.reserve(ORDER_A, 4)).toEqual({ type: 'already_reserved' });
      expect(stock.reserve(ORDER_A, 7)).toEqual({ type: 'already_reserved' });
      expect(stock.reserved).toBe(4);
      expect(stock.reservations).toHaveLength(1);
    });

    it.each([0, -1, 1.5])('rejects quantity %s', (quantity) => {
      const stock = stockWith(10);

      expect(() => stock.reserve(ORDER_A, quantity)).toThrow(
        InvalidQuantityError,
      );
      expect(stock.reserved).toBe(0);
    });
  });

  describe('release', () => {
    it('frees the reserved quantity', () => {
      const stock = stockWith(10);
      stock.reserve(ORDER_A, 4);

      expect(stock.release(ORDER_A)).toBe(true);
      expect(stock.reserved).toBe(0);
      expect(stock.available).toBe(10);
    });

    it('does nothing when there is no reservation', () => {
      const stock = stockWith(10);

      expect(stock.release(ORDER_A)).toBe(false);
      expect(stock.available).toBe(10);
    });

    it('is idempotent', () => {
      const stock = stockWith(10);
      stock.reserve(ORDER_A, 4);

      stock.release(ORDER_A);

      expect(stock.release(ORDER_A)).toBe(false);
      expect(stock.available).toBe(10);
    });

    it('only frees the reservation of the given order', () => {
      const stock = stockWith(10);
      stock.reserve(ORDER_A, 4);
      stock.reserve(ORDER_B, 3);

      stock.release(ORDER_A);

      expect(stock.reserved).toBe(3);
      expect(stock.reservationFor(ORDER_B)?.quantity).toBe(3);
    });
  });

  describe('deduction', () => {
    it('consumes exactly the quantity reserved for the order', () => {
      const stock = stockWith(10);
      stock.reserve(ORDER_A, 4);
      stock.reserve(ORDER_B, 3);

      stock.deduct(ORDER_A);

      expect(stock.onHand).toBe(6);
      expect(stock.reserved).toBe(3);
      expect(stock.available).toBe(3);
      expect(stock.reservationFor(ORDER_A)).toBeUndefined();
    });

    it('rejects deducting without a reservation', () => {
      const stock = stockWith(10);

      expect(() => stock.deduct(ORDER_A)).toThrow(ReservationNotFoundError);
      expect(stock.onHand).toBe(10);
    });

    it('cannot deduct the same reservation twice', () => {
      const stock = stockWith(10);
      stock.reserve(ORDER_A, 4);
      stock.deduct(ORDER_A);

      expect(() => stock.deduct(ORDER_A)).toThrow(ReservationNotFoundError);
      expect(stock.onHand).toBe(6);
    });
  });

  it('never lets the available quantity go below zero', () => {
    const random = seededRandom(42);
    const stock = ProductStock.empty(PRODUCT);
    const orders = ['o1', 'o2', 'o3', 'o4', 'o5'];
    const pick = () => orders[Math.floor(random() * orders.length)];
    const amount = () => 1 + Math.floor(random() * 8);

    for (let step = 0; step < 500; step++) {
      const operation = Math.floor(random() * 4);
      if (operation === 0) stock.registerEntry(amount());
      if (operation === 1) stock.reserve(pick(), amount());
      if (operation === 2) stock.release(pick());
      if (operation === 3) {
        const orderId = pick();
        if (stock.reservationFor(orderId)) stock.deduct(orderId);
      }

      expect(stock.available).toBeGreaterThanOrEqual(0);
      expect(stock.reserved).toBeLessThanOrEqual(stock.onHand);
    }
  });
});
