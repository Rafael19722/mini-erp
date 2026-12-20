import { setTimeout as sleep } from 'node:timers/promises';
import { DomainError } from '../domain/domain-error.js';

export class ConcurrencyConflictError extends DomainError {
  readonly code = 'CONCURRENCY_CONFLICT';

  constructor(
    readonly aggregate: string,
    readonly id: string,
  ) {
    super(`${aggregate} ${id} was changed by another operation, try again`);
  }
}

export const DEFAULT_MAX_ATTEMPTS = 3;

export async function retryOnConflict<T>(
  operation: () => Promise<T>,
  maxAttempts = DEFAULT_MAX_ATTEMPTS,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (
        !(error instanceof ConcurrencyConflictError) ||
        attempt >= maxAttempts
      ) {
        throw error;
      }
      await sleep(Math.random() * 20 * attempt);
    }
  }
}

export function RetryOnConflict(
  maxAttempts = DEFAULT_MAX_ATTEMPTS,
): MethodDecorator {
  return (_target, _propertyKey, descriptor: PropertyDescriptor) => {
    const original = descriptor.value as (
      ...args: unknown[]
    ) => Promise<unknown>;
    descriptor.value = function (this: unknown, ...args: unknown[]) {
      return retryOnConflict(() => original.apply(this, args), maxAttempts);
    };
  };
}
