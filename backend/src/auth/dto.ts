import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class SignupDto {
  // Account holder (also the cooperative's contact person)
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @IsEmail({}, { message: 'email must be a valid email' })
  email!: string;

  @Matches(/^\+[1-9]\d{7,14}$/, {
    message: 'phone must be E.164 format, e.g. +2348012345678',
  })
  phone!: string;

  @IsString()
  @MinLength(8, { message: 'password must be at least 8 characters' })
  @MaxLength(72)
  password!: string;

  // Cooperative being registered
  @IsString()
  @MinLength(2)
  @MaxLength(64)
  cooperativeName!: string;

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
}

export class LoginDto {
  @IsEmail({}, { message: 'email must be a valid email' })
  email!: string;

  @IsString()
  @MinLength(1)
  password!: string;
}
