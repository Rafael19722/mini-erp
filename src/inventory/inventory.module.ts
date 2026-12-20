import { Module } from '@nestjs/common';
import { stockCommandHandlers } from './application/commands/index.js';
import { ProductCatalog } from './application/product-catalog.js';
import { ProductStockRepository } from './application/product-stock.repository.js';
import { StockController } from './http/stock.controller.js';
import { KyselyProductCatalog } from './infrastructure/kysely-product-catalog.js';
import { KyselyProductStockRepository } from './infrastructure/kysely-product-stock.repository.js';
import { GetStockAvailabilityHandler } from './queries/get-stock-availability.js';

@Module({
  controllers: [StockController],
  providers: [
    ...stockCommandHandlers,
    GetStockAvailabilityHandler,
    { provide: ProductStockRepository, useClass: KyselyProductStockRepository },
    { provide: ProductCatalog, useClass: KyselyProductCatalog },
  ],
})
export class InventoryModule {}
