import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateCooperativeDto {
  @IsString()
  @MinLength(2)
  @MaxLength(64)
  name!: string;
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
