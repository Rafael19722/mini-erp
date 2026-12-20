import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { RetryOnConflict } from '../../../shared/application/concurrency.js';
import { OrderRepository } from '../order.repository.js';

export class RemoveItemCommand extends Command<void> {
  constructor(
    readonly orderId: string,
    readonly productId: string,
  ) {
    super();
  }
}

@CommandHandler(RemoveItemCommand)
export class RemoveItemHandler implements ICommandHandler<RemoveItemCommand> {
  constructor(private readonly orders: OrderRepository) {}

  @RetryOnConflict()
  async execute({ orderId, productId }: RemoveItemCommand) {
    const order = await this.orders.getById(orderId);
    order.removeItem(productId);
    await this.orders.save(order);
  }
}
