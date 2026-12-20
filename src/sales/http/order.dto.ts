import { IsInt, IsUUID, Min } from 'class-validator';

export class CreateOrderDto {
  @IsUUID()
  customerId: string;
}

export class AddItemDto {
  @IsUUID()
  productId: string;

  @IsInt()
  @Min(1)
  quantity: number;
}
