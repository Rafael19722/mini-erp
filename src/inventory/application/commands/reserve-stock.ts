import {
  Command,
  CommandHandler,
  EventBus,
  ICommandHandler,
} from '@nestjs/cqrs';
import { RetryOnConflict } from '../../../shared/application/concurrency.js';
import {
  ReservationRejected,
  StockItem,
  StockReserved,
  StockShortage,
} from '../../domain/stock.events.js';
import { ProductStockRepository } from '../product-stock.repository.js';

export type ReserveStockResult =
  { type: 'reserved' } | { type: 'rejected'; shortages: StockShortage[] };

export class ReserveStockCommand extends Command<ReserveStockResult> {
  constructor(
    readonly orderId: string,
    readonly items: StockItem[],
  ) {
    super();
  }
}

@CommandHandler(ReserveStockCommand)
export class ReserveStockHandler implements ICommandHandler<ReserveStockCommand> {
  constructor(
    private readonly stocks: ProductStockRepository,
    private readonly eventBus: EventBus,
  ) {}

  @RetryOnConflict()
  async execute({
    orderId,
    items,
  }: ReserveStockCommand): Promise<ReserveStockResult> {
    const stocks = await this.stocks.getMany(
      items.map((item) => item.productId),
    );
    const stockByProduct = new Map(
      stocks.map((stock) => [stock.productId, stock]),
    );

    const shortages: StockShortage[] = [];
    for (const item of items) {
      const stock = stockByProduct.get(item.productId)!;
      const outcome = stock.reserve(orderId, item.quantity);
      if (outcome.type === 'insufficient') {
        shortages.push({
          productId: item.productId,
          requested: outcome.requested,
          available: outcome.available,
        });
      }
    }

    if (shortages.length > 0) {
      this.eventBus.publish(new ReservationRejected(orderId, shortages));
      return { type: 'rejected', shortages };
    }

    await this.stocks.saveAll(stocks);
    this.eventBus.publish(new StockReserved(orderId, items));
    return { type: 'reserved' };
  }
}
