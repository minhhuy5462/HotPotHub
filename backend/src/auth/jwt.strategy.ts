import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../prisma/prisma.service';
import {
  AuthenticatedUser,
  publicProfile,
  publicUserSelect,
} from './interfaces/authenticated-user.interface';
import { JwtPayload } from './interfaces/jwt-payload.interface';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    const secret = configService.get<string>('JWT_SECRET');
    if (!secret) throw new Error('JWT_SECRET chưa được cấu hình');

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      algorithms: ['HS256'],
      secretOrKey: secret,
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    if (
      typeof payload.sid !== 'string' ||
      typeof payload.sub !== 'string' ||
      !payload.sid ||
      !payload.sub ||
      payload.sid.length > 128 ||
      payload.sub.length > 128
    )
      throw new UnauthorizedException('Vui lòng đăng nhập lại.');
    const session = await this.prisma.authSession.findUnique({
      where: { id: payload.sid },
      select: {
        id: true,
        userId: true,
        expiresAt: true,
        revokedAt: true,
        authVersion: true,
        user: { select: { ...publicUserSelect, authVersion: true } },
      },
    });
    if (
      !session ||
      session.userId !== payload.sub ||
      session.revokedAt ||
      session.expiresAt <= new Date() ||
      session.authVersion !== session.user.authVersion
    )
      throw new UnauthorizedException('Phiên đã hết hạn hoặc bị thu hồi.');
    const user = publicProfile(session.user);
    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Tài khoản không còn hoạt động');
    }
    return {
      ...user,
      sessionId: session.id,
      expiresAt: session.expiresAt,
    };
  }
}
