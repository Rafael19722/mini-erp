import {
  Command,
  CommandHandler,
  EventBus,
  ICommandHandler,
} from '@nestjs/cqrs';
import { RetryOnConflict } from '../../../shared/application/concurrency.js';
import { StockDeducted } from '../../domain/stock.events.js';
import { OrderReservationNotFoundError } from '../errors.js';
import { ProductStockRepository } from '../product-stock.repository.js';

export class DeductStockCommand extends Command<void> {
  constructor(readonly orderId: string) {
    super();
  }
}

@CommandHandler(DeductStockCommand)
export class DeductStockHandler implements ICommandHandler<DeductStockCommand> {
  constructor(
    private readonly stocks: ProductStockRepository,
    private readonly eventBus: EventBus,
  ) {}

  @RetryOnConflict()
  async execute({ orderId }: DeductStockCommand) {
    const stocks = await this.stocks.findReservedFor(orderId);
    if (stocks.length === 0) {
      throw new OrderReservationNotFoundError(orderId);
    }

    const items = stocks.map((stock) => ({
      productId: stock.productId,
      quantity: stock.reservationFor(orderId)!.quantity,
    }));
    for (const stock of stocks) {
      stock.deduct(orderId);
    }
    await this.stocks.saveAll(stocks);
    this.eventBus.publish(new StockDeducted(orderId, items));
  }
}
