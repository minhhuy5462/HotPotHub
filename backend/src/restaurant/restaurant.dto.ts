import {
  IsBoolean,
  IsDateString,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class RestaurantDto {
  @IsString() @MinLength(2) @MaxLength(120) name!: string;
  @IsString() @MaxLength(4000) description!: string;
  @IsString() @MinLength(5) @MaxLength(500) address!: string;
  @IsString() @Matches(/^[+\d ()-]{8,30}$/) phone!: string;
  @IsEmail() @MaxLength(255) email!: string;
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) openTime!: string;
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) closeTime!: string;
  @IsString() @MaxLength(10000) policies!: string;
  @IsBoolean() isDemo!: boolean;
  @IsDateString() updatedAt!: string;
}
export class ClosureDto {
  @IsDateString() startsAt!: string;
  @IsDateString() endsAt!: string;
  @IsOptional() @IsString() @MaxLength(500) reason?: string;
}

export class MediaDto {
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  altText!: string;
}
export class ContentDto {
  @IsIn(['BANNER', 'OFFER']) kind!: string;
  @IsString() @MinLength(2) @MaxLength(200) title!: string;
  @IsString() @MaxLength(4000) body!: string;
  @IsString() @MaxLength(100) badge!: string;
  @IsOptional() @IsUUID() imageId?: string | null;
  @IsInt() @Min(0) @Max(9999) position!: number;
  @IsBoolean() isPublished!: boolean;
}
