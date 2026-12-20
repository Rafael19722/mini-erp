import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { RetryOnConflict } from '../../../shared/application/concurrency.js';
import { ProductStockRepository } from '../product-stock.repository.js';

export class ReleaseReservationCommand extends Command<void> {
  constructor(readonly orderId: string) {
    super();
  }
}

@CommandHandler(ReleaseReservationCommand)
export class ReleaseReservationHandler implements ICommandHandler<ReleaseReservationCommand> {
  constructor(private readonly stocks: ProductStockRepository) {}

  @RetryOnConflict()
  async execute({ orderId }: ReleaseReservationCommand) {
    const stocks = await this.stocks.findReservedFor(orderId);
    if (stocks.length === 0) {
      return;
    }

    for (const stock of stocks) {
      stock.release(orderId);
    }
    await this.stocks.saveAll(stocks);
  }
}
