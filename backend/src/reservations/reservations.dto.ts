import { Type, Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsObject,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { DiningMode } from '@prisma/client';
export class AvailabilityQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) diningMinutes?: number;
  @IsISO8601({ strict: true }) @Matches(/(Z|[+-]\d{2}:\d{2})$/) at!: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(100) guests!: number;
  @IsOptional() @IsString() @MaxLength(100) areaId?: string;
}
export class BrothChoice {
  @IsInt() @Min(1) @Max(4) compartment!: number;
  @IsUUID() brothId!: string;
}
export class DishChoice {
  @IsUUID() itemId!: string;
  @IsInt() @Min(1) @Max(99) quantity!: number;
  @IsInt() @Min(0) @Max(100000000) expectedPrice!: number;
}
export class ReservationDto {
  @IsOptional() @IsInt() @Min(1) diningMinutes?: number;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => DishChoice)
  items?: DishChoice[];
  @IsUUID() requestKey!: string;
  @IsISO8601({ strict: true })
  @Matches(/(Z|[+-]\d{2}:\d{2})$/)
  bookingAt!: string;
  @IsString() @MinLength(1) @MaxLength(100) tableId!: string;
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  customerName!: string;
  @IsString() @Matches(/^[+\d ()-]{8,25}$/) customerPhone!: string;
  @IsInt() @Min(0) @Max(100) adultCount!: number;
  @IsInt() @Min(0) @Max(100) childCount!: number;
  @IsInt() @Min(0) @Max(100) freeChildCount!: number;
  @IsEnum(DiningMode) diningMode!: DiningMode;
  @IsOptional() @IsUUID() buffetPackageId?: string;
  @IsOptional() @IsUUID() potTypeId?: string;
  @IsArray()
  @ArrayMaxSize(4)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => BrothChoice)
  broths!: BrothChoice[];
  @IsOptional() @IsString() @MaxLength(1000) note?: string;
}
export class ReasonDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}
export class BookingActionDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
  @IsIn([
    'CONFIRM',
    'REJECT',
    'CANCEL',
    'CHECK_IN',
    'NO_SHOW',
    'EXTEND',
    'COMPLETE',
  ])
  action!:
    | 'CONFIRM'
    | 'REJECT'
    | 'CANCEL'
    | 'CHECK_IN'
    | 'NO_SHOW'
    | 'EXTEND'
    | 'COMPLETE';
  @IsOptional() @IsUUID() assignedEmployeeId?: string;
}
export class BookingListQuery {
  @IsOptional()
  @IsIn([
    'PENDING',
    'CONFIRMED',
    'CHECKED_IN',
    'COMPLETED',
    'CANCELLED',
    'REJECTED',
    'NO_SHOW',
  ])
  status?:
    | 'PENDING'
    | 'CONFIRMED'
    | 'CHECKED_IN'
    | 'COMPLETED'
    | 'CANCELLED'
    | 'REJECTED'
    | 'NO_SHOW';
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100000) page?: number;
}
