import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { AddItemCommand } from '../application/commands/add-item.js';
import { CancelOrderCommand } from '../application/commands/cancel-order.js';
import { CreateOrderCommand } from '../application/commands/create-order.js';
import { InvoiceOrderCommand } from '../application/commands/invoice-order.js';
import { RemoveItemCommand } from '../application/commands/remove-item.js';
import { RequestApprovalCommand } from '../application/commands/request-approval.js';
import { AddItemDto, CreateOrderDto } from './order.dto.js';

@Controller('orders')
export class OrdersController {
  constructor(private readonly commandBus: CommandBus) {}

  @Post()
  async create(@Body() dto: CreateOrderDto): Promise<{ id: string }> {
    const id = await this.commandBus.execute(
      new CreateOrderCommand(dto.customerId),
    );
    return { id };
  }

  @Post(':id/items')
  @HttpCode(HttpStatus.NO_CONTENT)
  async addItem(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddItemDto,
  ): Promise<void> {
    await this.commandBus.execute(
      new AddItemCommand(id, dto.productId, dto.quantity),
    );
  }

  @Delete(':id/items/:productId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeItem(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('productId', ParseUUIDPipe) productId: string,
  ): Promise<void> {
    await this.commandBus.execute(new RemoveItemCommand(id, productId));
  }

  @Post(':id/approval-request')
  @HttpCode(HttpStatus.ACCEPTED)
  async requestApproval(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.commandBus.execute(new RequestApprovalCommand(id));
  }

  @Post(':id/invoice')
  @HttpCode(HttpStatus.NO_CONTENT)
  async invoice(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.commandBus.execute(new InvoiceOrderCommand(id));
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.NO_CONTENT)
  async cancel(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.commandBus.execute(new CancelOrderCommand(id));
  }
}
