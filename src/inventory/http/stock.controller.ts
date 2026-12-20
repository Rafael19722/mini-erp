import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { RegisterStockEntryCommand } from '../application/commands/register-stock-entry.js';
import { RegisterStockEntryDto } from './stock.dto.js';

@Controller('stock')
export class StockController {
  constructor(private readonly commandBus: CommandBus) {}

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
