import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ProduceGrade, ProduceUnit } from '@prisma/client';

export class CreateProduceDto {
  @IsString()
  farmerId!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(64)
  crop!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  variety?: string;

  @IsEnum(ProduceGrade)
  grade!: ProduceGrade;

  // Actual quantity in the chosen unit (e.g. 2.5). Stored internally x100.
  @IsNumber()
  @IsPositive()
  quantity!: number;

  @IsEnum(ProduceUnit)
  unit!: ProduceUnit;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  warehouse?: string;

  // ISO date string; defaults to now when omitted.
  @IsOptional()
  @IsString()
  dateReceived?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  // Estimated unit price in Naira. Optional — defaults to the crop/unit market
  // price when one exists; required otherwise.
  @IsOptional()
  @IsNumber()
  @IsPositive()
  unitPriceNaira?: number;
}

export class UpdateProduceDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(64)
  crop?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  variety?: string;

  @IsOptional()
  @IsEnum(ProduceGrade)
  grade?: ProduceGrade;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  quantity?: number;

  @IsOptional()
  @IsEnum(ProduceUnit)
  unit?: ProduceUnit;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  warehouse?: string;

  @IsOptional()
  @IsString()
  dateReceived?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  unitPriceNaira?: number;
}

// Query filters for the produce table (all optional).
export class ListProduceQuery {
  @IsOptional()
  @IsString()
  crop?: string;

  @IsOptional()
  @IsString()
  farmerId?: string;

  @IsOptional()
  @IsEnum({ AVAILABLE: 'AVAILABLE', ASSIGNED: 'ASSIGNED', SOLD: 'SOLD' })
  status?: 'AVAILABLE' | 'ASSIGNED' | 'SOLD';

  @IsOptional()
  @IsString()
  q?: string;
}

export class UpsertMarketPriceDto {
  @IsString()
  @MinLength(2)
  @MaxLength(64)
  crop!: string;

  @IsEnum(ProduceUnit)
  unit!: ProduceUnit;

  @IsNumber()
  @IsPositive()
  unitPriceNaira!: number;
}
