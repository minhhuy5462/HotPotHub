import { applyDecorators, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { RolesGuard } from '../roles.guard';
import { Roles } from './roles.decorator';

/**
 * Bảo vệ endpoint bằng JWT. Khi truyền role, người dùng phải có một trong
 * các role được cho phép.
 */
export const Auth = (...roles: Role[]) =>
  applyDecorators(Roles(...roles), UseGuards(RolesGuard));
