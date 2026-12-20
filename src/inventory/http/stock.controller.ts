import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { RegisterStockEntryCommand } from '../application/commands/register-stock-entry.js';
import {
  GetStockAvailabilityQuery,
  StockAvailability,
} from '../queries/get-stock-availability.js';
import { RegisterStockEntryDto } from './stock.dto.js';

@Controller('stock')
export class StockController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Get()
  list(): Promise<StockAvailability[]> {
    return this.queryBus.execute(new GetStockAvailabilityQuery());
  }

  @Get(':productId')
  async get(
    @Param('productId', ParseUUIDPipe) productId: string,
  ): Promise<StockAvailability> {
    const [availability] = await this.queryBus.execute(
      new GetStockAvailabilityQuery([productId]),
    );
    if (!availability) {
      throw new NotFoundException(`Product ${productId} not found`);
    }
    return availability;
  }

  @Post(':productId/entries')
  @HttpCode(HttpStatus.NO_CONTENT)
  async registerEntry(
    @Param('productId', ParseUUIDPipe) productId: string,
    @Body() dto: RegisterStockEntryDto,
  ): Promise<void> {
    await this.commandBus.execute(
      new RegisterStockEntryCommand(productId, dto.quantity),
    );
  }
}
