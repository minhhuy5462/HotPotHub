import { Role } from '@prisma/client';
import { IsIn } from 'class-validator';
import { RegisterDto } from './register.dto';

export const internalRoles = [Role.ADMIN, Role.OWNER, Role.STAFF] as const;

export class CreateAdminDto extends RegisterDto {
  @IsIn(internalRoles, { message: 'Hãy chọn ADMIN, OWNER hoặc STAFF.' })
  role!: (typeof internalRoles)[number];
}
