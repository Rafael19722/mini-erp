import { InvalidMoneyError, Money } from './money.js';

describe('Money', () => {
  it('is created from a non-negative integer amount of cents', () => {
    expect(Money.fromCents(1990).cents).toBe(1990);
    expect(Money.fromCents(0).cents).toBe(0);
  });

  it.each([-1, 10.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects %s cents',
    (cents) => {
      expect(() => Money.fromCents(cents)).toThrow(InvalidMoneyError);
    },
  );

  it('adds and multiplies without floating point errors', () => {
    const price = Money.fromCents(10);

    expect(price.add(Money.fromCents(20)).cents).toBe(30);
    expect(price.multiply(3).cents).toBe(30);
  });

  it('compares by value', () => {
    expect(Money.fromCents(100).equals(Money.fromCents(100))).toBe(true);
    expect(Money.fromCents(100).equals(Money.fromCents(101))).toBe(false);
  });
});
