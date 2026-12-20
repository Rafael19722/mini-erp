import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { RetryOnConflict } from '../../../shared/application/concurrency.js';
import { OrderRepository } from '../order.repository.js';

export class RequestApprovalCommand extends Command<void> {
  constructor(readonly orderId: string) {
    super();
  }
}

@CommandHandler(RequestApprovalCommand)
export class RequestApprovalHandler implements ICommandHandler<RequestApprovalCommand> {
  constructor(private readonly orders: OrderRepository) {}

  @RetryOnConflict()
  async execute({ orderId }: RequestApprovalCommand) {
    const order = await this.orders.getById(orderId);
    order.requestApproval();
    await this.orders.save(order);
  }
}
