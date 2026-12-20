import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { RetryOnConflict } from '../../../shared/application/concurrency.js';
import { OrderReservationNotFoundError } from '../errors.js';
import { ProductStockRepository } from '../product-stock.repository.js';

export class DeductStockCommand extends Command<void> {
  constructor(readonly orderId: string) {
    super();
  }
}

@CommandHandler(DeductStockCommand)
export class DeductStockHandler implements ICommandHandler<DeductStockCommand> {
  constructor(private readonly stocks: ProductStockRepository) {}

  @RetryOnConflict()
  async execute({ orderId }: DeductStockCommand) {
    const stocks = await this.stocks.findReservedFor(orderId);
    if (stocks.length === 0) {
      throw new OrderReservationNotFoundError(orderId);
    }

    for (const stock of stocks) {
      stock.deduct(orderId);
    }
    await this.stocks.saveAll(stocks);
  }
}
