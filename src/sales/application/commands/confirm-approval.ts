import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { RetryOnConflict } from '../../../shared/application/concurrency.js';
import { ApprovalOutcome } from '../../domain/order.js';
import { OrderRepository } from '../order.repository.js';

export class ConfirmApprovalCommand extends Command<ApprovalOutcome> {
  constructor(readonly orderId: string) {
    super();
  }
}

@CommandHandler(ConfirmApprovalCommand)
export class ConfirmApprovalHandler implements ICommandHandler<ConfirmApprovalCommand> {
  constructor(private readonly orders: OrderRepository) {}

  @RetryOnConflict()
  async execute({ orderId }: ConfirmApprovalCommand): Promise<ApprovalOutcome> {
    const order = await this.orders.getById(orderId);
    const outcome = order.confirmApproval();
    await this.orders.save(order);
    return outcome;
  }
}
