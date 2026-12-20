import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { RetryOnConflict } from '../../../shared/application/concurrency.js';
import { OrderRepository } from '../order.repository.js';

export class InvoiceOrderCommand extends Command<void> {
  constructor(readonly orderId: string) {
    super();
  }
}

@CommandHandler(InvoiceOrderCommand)
export class InvoiceOrderHandler implements ICommandHandler<InvoiceOrderCommand> {
  constructor(private readonly orders: OrderRepository) {}

  @RetryOnConflict()
  async execute({ orderId }: InvoiceOrderCommand) {
    const order = await this.orders.getById(orderId);
    order.invoice();
    await this.orders.save(order);
  }
}
