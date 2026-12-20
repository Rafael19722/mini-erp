import { Command, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { RetryOnConflict } from '../../../shared/application/concurrency.js';
import { ProductNotFoundError } from '../errors.js';
import { ProductCatalog } from '../product-catalog.js';
import { ProductStockRepository } from '../product-stock.repository.js';

export class RegisterStockEntryCommand extends Command<void> {
  constructor(
    readonly productId: string,
    readonly quantity: number,
  ) {
    super();
  }
}

@CommandHandler(RegisterStockEntryCommand)
export class RegisterStockEntryHandler implements ICommandHandler<RegisterStockEntryCommand> {
  constructor(
    private readonly stocks: ProductStockRepository,
    private readonly catalog: ProductCatalog,
  ) {}

  @RetryOnConflict()
  async execute({ productId, quantity }: RegisterStockEntryCommand) {
    if (!(await this.catalog.productExists(productId))) {
      throw new ProductNotFoundError(productId);
    }

    const stock = await this.stocks.get(productId);
    stock.registerEntry(quantity);
    await this.stocks.saveAll([stock]);
  }
}
