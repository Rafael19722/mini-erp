import {
  Command,
  CommandHandler,
  EventBus,
  ICommandHandler,
} from '@nestjs/cqrs';
import { RetryOnConflict } from '../../../shared/application/concurrency.js';
import { ReservationReleased } from '../../domain/stock.events.js';
import { ProductStockRepository } from '../product-stock.repository.js';

export class ReleaseReservationCommand extends Command<void> {
  constructor(readonly orderId: string) {
    super();
  }
}

@CommandHandler(ReleaseReservationCommand)
export class ReleaseReservationHandler implements ICommandHandler<ReleaseReservationCommand> {
  constructor(
    private readonly stocks: ProductStockRepository,
    private readonly eventBus: EventBus,
  ) {}

  @RetryOnConflict()
  async execute({ orderId }: ReleaseReservationCommand) {
    const stocks = await this.stocks.findReservedFor(orderId);
    if (stocks.length === 0) {
      return;
    }

    const items = stocks.map((stock) => ({
      productId: stock.productId,
      quantity: stock.reservationFor(orderId)!.quantity,
    }));
    for (const stock of stocks) {
      stock.release(orderId);
    }
    await this.stocks.saveAll(stocks);
    this.eventBus.publish(new ReservationReleased(orderId, items));
  }
}
