import {
  ArrayMinSize,
  IsArray,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateBatchDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  produceRecordIds!: string[];
}

export class AddRecordsDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  produceRecordIds!: string[];
}
