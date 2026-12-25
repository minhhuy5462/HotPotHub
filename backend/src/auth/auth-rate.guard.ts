import {
  CanActivate,
  ExecutionContext,
  HttpException,
  Injectable,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import type { Request, Response } from 'express';

@Injectable()
export class AuthRateGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}
  async canActivate(context: ExecutionContext) {
    const req = context
      .switchToHttp()
      .getRequest<
        Request<
          Record<string, string>,
          unknown,
          { email?: unknown } | undefined
        >
      >();
    const res = context.switchToHttp().getResponse<Response>();
    const route = context.getClass().name + '.' + context.getHandler().name;
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase().slice(0, 255)
        : null;
    const keys: [string, number][] = [
      [route + ':ip:' + (req.ip ?? req.socket.remoteAddress), 20],
    ];
    if (email) keys.push([route + ':email:' + email, 5]);
    for (const [raw, limit] of keys) {
      const key = createHash('sha256').update(raw).digest('hex');
      const [bucket] = await this.prisma.$queryRaw<{ count: number }[]>`
        INSERT INTO "AuthRateBucket" ("key","count","expiresAt") VALUES (${key},1,NOW() + INTERVAL '15 minutes')
        ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "AuthRateBucket"."expiresAt" <= NOW() THEN 1 ELSE "AuthRateBucket"."count" + 1 END,
        "expiresAt" = CASE WHEN "AuthRateBucket"."expiresAt" <= NOW() THEN NOW() + INTERVAL '15 minutes' ELSE "AuthRateBucket"."expiresAt" END
        RETURNING "count"`;
      if (bucket.count > limit) {
        res.setHeader('Retry-After', '900');
        throw new HttpException(
          'Quá nhiều yêu cầu. Vui lòng thử lại sau 15 phút.',
          429,
        );
      }
    }
    return true;
  }
}
