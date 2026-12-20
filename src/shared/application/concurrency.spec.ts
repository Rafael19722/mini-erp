import { ConcurrencyConflictError, retryOnConflict } from './concurrency.js';

function failingTimes(times: number, error: Error = conflict()) {
  let calls = 0;
  const operation = vi.fn(async () => {
    calls++;
    if (calls <= times) {
      throw error;
    }
    return 'done';
  });
  return operation;
}

function conflict() {
  return new ConcurrencyConflictError('Order', 'order-1');
}

describe('retryOnConflict', () => {
  it('returns the result when there is no conflict', async () => {
    const operation = failingTimes(0);

    await expect(retryOnConflict(operation)).resolves.toBe('done');
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it('runs the operation again after a conflict', async () => {
    const operation = failingTimes(2);

    await expect(retryOnConflict(operation, 3)).resolves.toBe('done');
    expect(operation).toHaveBeenCalledTimes(3);
  });

  it('gives up after the maximum number of attempts', async () => {
    const operation = failingTimes(3);

    await expect(retryOnConflict(operation, 3)).rejects.toBeInstanceOf(
      ConcurrencyConflictError,
    );
    expect(operation).toHaveBeenCalledTimes(3);
  });

  it('does not retry other errors', async () => {
    const operation = failingTimes(1, new Error('boom'));

    await expect(retryOnConflict(operation)).rejects.toThrow('boom');
    expect(operation).toHaveBeenCalledTimes(1);
  });
});
