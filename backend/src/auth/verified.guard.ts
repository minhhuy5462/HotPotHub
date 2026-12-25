import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { AuthenticatedUser } from './interfaces/authenticated-user.interface';
import { ConfigService } from '@nestjs/config';
import { emailVerificationEnabled } from './email-verification';
@Injectable()
export class VerifiedGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext) {
    if (!emailVerificationEnabled(this.config)) return true;
    if (
      !context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>().user
        ?.emailVerifiedAt
    ) {
      throw new ForbiddenException({
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Vui lòng xác thực email trước khi sử dụng chức năng này.',
      });
    }
    return true;
  }
}
