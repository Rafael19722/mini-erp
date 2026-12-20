import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { RetryOnConflict } from '../../../shared/application/concurrency.js';
import { Catalog } from '../catalog.js';
import { ProductNotFoundError } from '../errors.js';
import { OrderRepository } from '../order.repository.js';

export class AddItemCommand extends Command<void> {
  constructor(
    readonly orderId: string,
    readonly productId: string,
    readonly quantity: number,
  ) {
    super();
  }
}

@CommandHandler(AddItemCommand)
export class AddItemHandler implements ICommandHandler<AddItemCommand> {
  constructor(
    private readonly orders: OrderRepository,
    private readonly catalog: Catalog,
  ) {}

  @RetryOnConflict()
  async execute({ orderId, productId, quantity }: AddItemCommand) {
    const order = await this.orders.getById(orderId);

    const unitPrice = await this.catalog.findListPrice(productId);
    if (!unitPrice) {
      throw new ProductNotFoundError(productId);
    }

    order.addItem({ productId, quantity, unitPrice });
    await this.orders.save(order);
  }
}
