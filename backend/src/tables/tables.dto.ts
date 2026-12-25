import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsUUID,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { DiningMode, StoveType } from '@prisma/client';
export class AreaDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;
  @IsBoolean() isActive!: boolean;
}
export class TypeDto extends AreaDto {
  @IsInt() @Min(1) @Max(100) capacity!: number;
  @IsEnum(StoveType) stoveType!: StoveType;
  @IsInt() @Min(0) @Max(20) stoveCount!: number;
  @IsBoolean() hasHood!: boolean;
  @IsInt() @Min(0) @Max(10000000) surcharge!: number;
}
export class TableDto extends AreaDto {
  @IsString() @MinLength(1) tableTypeId!: string;
  @IsString() @MinLength(1) areaId!: string;
}
export class GuestsDto {
  @IsInt() @Min(0) @Max(100) adultCount!: number;
  @IsInt() @Min(0) @Max(100) childCount!: number;
  @IsInt() @Min(0) @Max(100) freeChildCount!: number;
  @IsOptional() @IsString() assignedEmployeeId?: string | null;
}
export class WalkInDto extends GuestsDto {
  @IsOptional() @IsInt() @Min(1) diningMinutes?: number;
  @IsString() @MinLength(1) @MaxLength(120) customerName!: string;
  @IsOptional() @IsString() @MaxLength(25) customerPhone?: string;
  @IsEnum(DiningMode) diningMode!: DiningMode;
  @IsOptional() @IsString() buffetPackageId?: string;
}
export class StateDto {
  @IsIn(['AVAILABLE', 'CLEANING', 'MAINTENANCE']) status!:
    'AVAILABLE' | 'CLEANING' | 'MAINTENANCE';
}
export class MoveDto {
  @IsString() @MinLength(1) targetTableId!: string;
}
export class FinishDto {
  @IsIn(['CLOSE', 'CANCEL_EMPTY']) action!: 'CLOSE' | 'CANCEL_EMPTY';
  @IsOptional() @IsString() @MaxLength(500) reason?: string;
}
export class AddDishDto {
  @IsUUID() sessionId!: string;
  @IsUUID() itemId!: string;
  @IsInt() @Min(0) expectedPrice!: number;
  @IsInt() @Min(1) @Max(99) quantity!: number;
}
export class ChangeDishDto {
  @IsUUID() sessionId!: string;
  @IsDateString() updatedAt!: string;
  @IsIn(['MORE', 'LESS', 'PREPARING', 'READY', 'SERVED', 'CANCELLED'])
  action!: 'MORE' | 'LESS' | 'PREPARING' | 'READY' | 'SERVED' | 'CANCELLED';
}
export class PayTableDto {
  @IsUUID() sessionId!: string;
  @IsInt() @Min(0) @Max(2147483647) expectedAmount!: number;
}
