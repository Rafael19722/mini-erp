import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { OrderRepository } from '../order.repository.js';

export class CancelOrderCommand extends Command<void> {
  constructor(readonly orderId: string) {
    super();
  }
}

@CommandHandler(CancelOrderCommand)
export class CancelOrderHandler implements ICommandHandler<CancelOrderCommand> {
  constructor(private readonly orders: OrderRepository) {}

  async execute({ orderId }: CancelOrderCommand) {
    const order = await this.orders.getById(orderId);
    order.cancel();
    await this.orders.save(order);
  }
}
