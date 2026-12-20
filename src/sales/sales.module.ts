import { Module } from '@nestjs/common';
import { Catalog } from './application/catalog.js';
import { orderCommandHandlers } from './application/commands/index.js';
import { OrderRepository } from './application/order.repository.js';
import { OrdersController } from './http/orders.controller.js';
import { KyselyCatalog } from './infrastructure/kysely-catalog.js';
import { KyselyOrderRepository } from './infrastructure/kysely-order.repository.js';
import { orderQueryHandlers } from './queries/index.js';

@Module({
  controllers: [OrdersController],
  providers: [
    ...orderCommandHandlers,
    ...orderQueryHandlers,
    { provide: OrderRepository, useClass: KyselyOrderRepository },
    { provide: Catalog, useClass: KyselyCatalog },
  ],
})
export class SalesModule {}
