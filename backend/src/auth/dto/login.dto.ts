import { Transform } from 'class-transformer';
import { IsEmail, IsString, IsByteLength, MaxLength } from 'class-validator';

export class LoginDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @IsString()
  @IsByteLength(1, 72)
  password!: string;
}
