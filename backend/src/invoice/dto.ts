import {
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class GenerateInvoiceDto {
  @IsString()
  buyerId!: string;

  @IsNumber()
  @IsPositive()
  unitPriceNaira!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  discountNaira?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  transportNaira?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  otherChargesNaira?: number;

  // Days until due (defaults to 14).
  @IsOptional()
  @IsInt()
  @Min(0)
  dueInDays?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  paymentInstructions?: string;
}
