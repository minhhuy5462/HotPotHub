import { Transform } from 'class-transformer';
import { FoodCategory } from '@prisma/client';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class FoodDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;
  @IsString() @MaxLength(3000) description!: string;
  @IsInt() @Min(0) @Max(100000000) price!: number;
  @IsInt() @Min(0) @Max(5) spicyLevel!: number;
  @IsBoolean() isVegetarian!: boolean;
  @IsArray()
  @ArrayMaxSize(30)
  @ArrayUnique()
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(80, { each: true })
  allergens!: string[];
  @IsBoolean() isAvailable!: boolean;
  @IsOptional() @IsUUID() imageId?: string | null;
}
export class ItemDto extends FoodDto {
  @IsEnum(FoodCategory) category!: FoodCategory;
  @IsBoolean() containsSeafood!: boolean;
  @IsIn([409000, 509000, 559000]) minimumBuffetPrice!: number;
}
export class BrothDto extends FoodDto {
  @IsString() @MinLength(2) @MaxLength(200) taste!: string;
}
export class PotDto {
  @IsString() @MinLength(2) @MaxLength(120) name!: string;
  @IsIn([1, 2, 4]) compartmentCount!: number;
  @IsInt() @Min(0) @Max(10000000) surcharge!: number;
  @IsBoolean() isAvailable!: boolean;
}
export class AvailabilityDto {
  @IsBoolean() isAvailable!: boolean;
}
export class PackageDto {
  @IsString() @MinLength(2) @MaxLength(120) name!: string;
  @IsBoolean() isAvailable!: boolean;
  @IsOptional() @IsBoolean() includesDrinks?: boolean | null;
  @IsOptional() @IsBoolean() includesBroths?: boolean | null;
  @IsArray()
  @ArrayMaxSize(1000)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  itemIds!: string[];
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  brothIds!: string[];
}
