import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { describe, it, expect, jest } from '@jest/globals';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  const context = (role?: Role) =>
    ({
      getHandler: () => RolesGuard,
      getClass: () => RolesGuard,
      switchToHttp: () => ({
        getRequest: () => ({
          user: role
            ? { id: 'user-id', email: 'user@hotpothub.vn', role }
            : undefined,
        }),
      }),
    }) as unknown as ExecutionContext;

  it('cho phép endpoint không khai báo role', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(undefined),
    };
    const guard = new RolesGuard(reflector as unknown as Reflector);

    expect(guard.canActivate(context(Role.CUSTOMER))).toBe(true);
  });

  it.each([Role.CUSTOMER, Role.OWNER, Role.STAFF, Role.ADMIN])(
    'cho phép role %s khi nằm trong danh sách',
    (role) => {
      const reflector = {
        getAllAndOverride: jest.fn().mockReturnValue([role]),
      };
      const guard = new RolesGuard(reflector as unknown as Reflector);

      expect(guard.canActivate(context(role))).toBe(true);
    },
  );

  it('từ chối role không được cấp quyền', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue([Role.ADMIN]),
    };
    const guard = new RolesGuard(reflector as unknown as Reflector);

    expect(() => guard.canActivate(context(Role.CUSTOMER))).toThrow(
      ForbiddenException,
    );
  });

  it('từ chối request không có người dùng khi endpoint yêu cầu role', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue([Role.STAFF]),
    };
    const guard = new RolesGuard(reflector as unknown as Reflector);

    expect(() => guard.canActivate(context())).toThrow(ForbiddenException);
  });
});
