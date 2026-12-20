import { IsInt, Min } from 'class-validator';

export class RegisterStockEntryDto {
  @IsInt()
  @Min(1)
  quantity: number;
}
