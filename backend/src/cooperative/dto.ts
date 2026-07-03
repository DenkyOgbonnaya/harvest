import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class CreateCooperativeDto {
  @IsString()
  @MinLength(2)
  @MaxLength(64)
  name!: string;

  // CAC/registration number — optional (not all cooperatives are registered).
  @IsOptional()
  @IsString()
  @MaxLength(32)
  cacNumber?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(64)
  state!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(64)
  lga!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(80)
  contactPerson!: string;

  @Matches(/^\+[1-9]\d{7,14}$/, {
    message: 'contactPhone must be E.164 format, e.g. +2348012345678',
  })
  contactPhone!: string;

  @IsEmail({}, { message: 'contactEmail must be a valid email' })
  contactEmail!: string;
}

export class CreateFarmerDto {
  @IsString()
  @MinLength(2)
  @MaxLength(64)
  name!: string;

  // E.164, Nigeria e.g. +2348012345678
  @Matches(/^\+[1-9]\d{7,14}$/, {
    message: 'phoneE164 must be E.164 format, e.g. +2348012345678',
  })
  phoneE164!: string;

  // Payout destination: the farmer's bank/OPay/Moniepoint account.
  @Matches(/^\d{10}$/, { message: 'accountNumber must be exactly 10 digits' })
  accountNumber!: string;

  @IsString()
  @MinLength(2)
  bankCode!: string;
}

// A single CSV/Excel row. Values are validated softly per-row in the service
// so one bad row doesn't fail the whole import.
export class ImportFarmerRow {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  // A bank name (e.g. "Access Bank") or a CBN code (e.g. "044").
  @IsOptional()
  @IsString()
  bank?: string;

  @IsOptional()
  @IsString()
  accountNumber?: string;
}

export class ImportFarmersDto {
  @IsArray()
  @ArrayMaxSize(1000)
  @ValidateNested({ each: true })
  @Type(() => ImportFarmerRow)
  farmers!: ImportFarmerRow[];
}

export class LookupAccountDto {
  @Matches(/^\d{10}$/, { message: 'accountNumber must be exactly 10 digits' })
  accountNumber!: string;

  @IsString()
  @MinLength(2)
  bankCode!: string;
}

export class CreateHarvestDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  label?: string;
}

export class CreateContributionDto {
  @IsString()
  farmerId!: string;

  // proportional weight (e.g. kg x100 stored as int)
  @IsInt()
  @Min(0)
  weightUnits!: number;
}
