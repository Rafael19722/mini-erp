import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { OrderRepository } from '../order.repository.js';

export class InvoiceOrderCommand extends Command<void> {
  constructor(readonly orderId: string) {
    super();
  }
}

@CommandHandler(InvoiceOrderCommand)
export class InvoiceOrderHandler implements ICommandHandler<InvoiceOrderCommand> {
  constructor(private readonly orders: OrderRepository) {}

  async execute({ orderId }: InvoiceOrderCommand) {
    const order = await this.orders.getById(orderId);
    order.invoice();
    await this.orders.save(order);
  }
}
