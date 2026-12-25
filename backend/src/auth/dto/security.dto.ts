import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsOptional,
  IsString,
  IsByteLength,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class EmailDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(255)
  email!: string;
}
export class PasswordDto {
  @IsString()
  @MinLength(8)
  @IsByteLength(8, 72)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/)
  password!: string;
}
export class TokenDto {
  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  token!: string;
}
export class ResetPasswordDto extends PasswordDto {
  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  token!: string;
}
export class ChangePasswordDto extends PasswordDto {
  @IsString()
  @IsByteLength(1, 72)
  currentPassword!: string;
}
export class UpdateProfileDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  fullName!: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @Matches(/^(0|\+84)\d{9}$/, {
    message: 'Dùng định dạng 0912345678 hoặc +84912345678.',
  })
  phone?: string | null;
}
