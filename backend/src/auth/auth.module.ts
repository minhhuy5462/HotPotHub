import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { JwtStrategy } from './jwt.strategy';
import { RolesGuard } from './roles.guard';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { AuthRateGuard } from './auth-rate.guard';
import { MailService } from './mail.service';
import { VerifiedGuard } from './verified.guard';
import { ApiExceptionFilter } from './api-exception.filter';
import { BookingsController } from './bookings.controller';

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: { expiresIn: '1d' },
      }),
    }),
  ],
  controllers: [AuthController, BookingsController],
  providers: [
    AuthService,
    JwtStrategy,
    JwtAuthGuard,
    RolesGuard,
    AuthRateGuard,
    MailService,
    VerifiedGuard,
    { provide: APP_GUARD, useExisting: JwtAuthGuard },
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
  ],
  exports: [JwtAuthGuard, RolesGuard, JwtModule, VerifiedGuard],
})
export class AuthModule {}
