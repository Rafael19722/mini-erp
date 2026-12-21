import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { RetryOnConflict } from '../../../shared/application/concurrency.js';
import { StockShortage } from '../../domain/order.events.js';
import { OrderRepository } from '../order.repository.js';

export class RejectApprovalCommand extends Command<void> {
  constructor(
    readonly orderId: string,
    readonly shortages: StockShortage[],
  ) {
    super();
  }
}

@CommandHandler(RejectApprovalCommand)
export class RejectApprovalHandler implements ICommandHandler<RejectApprovalCommand> {
  constructor(private readonly orders: OrderRepository) {}

  @RetryOnConflict()
  async execute({ orderId, shortages }: RejectApprovalCommand) {
    const order = await this.orders.getById(orderId);
    order.rejectApproval(shortages);
    await this.orders.save(order);
  }
}
