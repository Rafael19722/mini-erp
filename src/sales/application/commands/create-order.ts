import { randomUUID } from 'node:crypto';
import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Order } from '../../domain/order.js';
import { Catalog } from '../catalog.js';
import { CustomerNotFoundError } from '../errors.js';
import { OrderRepository } from '../order.repository.js';

export class CreateOrderCommand extends Command<string> {
  constructor(readonly customerId: string) {
    super();
  }
}

@CommandHandler(CreateOrderCommand)
export class CreateOrderHandler implements ICommandHandler<CreateOrderCommand> {
  constructor(
    private readonly orders: OrderRepository,
    private readonly catalog: Catalog,
  ) {}

  async execute({ customerId }: CreateOrderCommand): Promise<string> {
    if (!(await this.catalog.customerExists(customerId))) {
      throw new CustomerNotFoundError(customerId);
    }

    const order = Order.create({
      id: randomUUID(),
      customerId,
      createdAt: new Date(),
    });
    await this.orders.save(order);
    return order.id;
  }
}
