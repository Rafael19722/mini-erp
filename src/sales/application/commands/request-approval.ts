import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { OrderRepository } from '../order.repository.js';

export class RequestApprovalCommand extends Command<void> {
  constructor(readonly orderId: string) {
    super();
  }
}

@CommandHandler(RequestApprovalCommand)
export class RequestApprovalHandler implements ICommandHandler<RequestApprovalCommand> {
  constructor(private readonly orders: OrderRepository) {}

  async execute({ orderId }: RequestApprovalCommand) {
    const order = await this.orders.getById(orderId);
    order.requestApproval();
    await this.orders.save(order);
  }
}
