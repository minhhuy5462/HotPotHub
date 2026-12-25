import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Patch,
  Delete,
  Param,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { Request } from 'express';
import { AuthService } from './auth.service';
import { Auth } from './decorators/auth.decorator';
import { CreateAdminDto } from './dto/create-admin.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { AuthenticatedUser } from './interfaces/authenticated-user.interface';
import { Public } from './decorators/public.decorator';
import { AuthRateGuard } from './auth-rate.guard';
import { VerifiedGuard } from './verified.guard';
import {
  EmailDto,
  TokenDto,
  ResetPasswordDto,
  ChangePasswordDto,
  UpdateProfileDto,
} from './dto/security.dto';

type AuthenticatedRequest = Request & { user: AuthenticatedUser };

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Get('config')
  config() {
    return this.authService.verificationPolicy();
  }

  @Post('register')
  @Public()
  @UseGuards(AuthRateGuard)
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('login')
  @Public()
  @UseGuards(AuthRateGuard)
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Auth()
  @Get('me')
  me(@Req() request: AuthenticatedRequest) {
    return {
      ...request.user,
      ...this.authService.verificationPolicy(),
    };
  }

  @Patch('me')
  updateProfile(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.authService.updateProfile(req.user.id, dto.fullName, dto.phone);
  }

  @Public()
  @UseGuards(AuthRateGuard)
  @Post('forgot-password')
  @HttpCode(200)
  forgot(@Body() dto: EmailDto) {
    return this.authService.forgotPassword(dto.email);
  }

  @Public()
  @UseGuards(AuthRateGuard)
  @Post('resend-verification')
  @HttpCode(200)
  resend(@Body() dto: EmailDto) {
    return this.authService.resendVerification(dto.email);
  }

  @Public()
  @UseGuards(AuthRateGuard)
  @Post('verify-email')
  @HttpCode(200)
  verify(@Body() dto: TokenDto) {
    return this.authService.consumeAction(dto.token, 'VERIFY_EMAIL');
  }

  @Public()
  @UseGuards(AuthRateGuard)
  @Post('reset-password')
  @HttpCode(200)
  reset(@Body() dto: ResetPasswordDto) {
    return this.authService.consumeAction(
      dto.token,
      'RESET_PASSWORD',
      dto.password,
    );
  }

  @Post('change-password')
  @UseGuards(AuthRateGuard)
  @HttpCode(200)
  change(@Req() req: AuthenticatedRequest, @Body() dto: ChangePasswordDto) {
    return this.authService.changePassword(
      req.user.id,
      dto.currentPassword,
      dto.password,
    );
  }

  @Post('logout')
  @HttpCode(200)
  logout(@Req() req: AuthenticatedRequest) {
    return this.authService.logout(req.user.id, req.user.sessionId);
  }

  @Post('logout-all')
  @HttpCode(200)
  logoutAll(@Req() req: AuthenticatedRequest) {
    return this.authService.logout(req.user.id);
  }

  @Get('sessions')
  sessions(@Req() req: AuthenticatedRequest) {
    return this.authService.sessions(req.user.id);
  }

  @Delete('sessions/:id')
  revoke(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.authService.revoke(req.user.id, id);
  }

  @Auth(Role.ADMIN)
  @Get('admins')
  @UseGuards(VerifiedGuard)
  listAdmins() {
    return this.authService.listAdmins();
  }

  @Auth(Role.ADMIN)
  @Post('admins')
  @UseGuards(VerifiedGuard, AuthRateGuard)
  createAdmin(@Body() dto: CreateAdminDto) {
    return this.authService.createAdmin(dto);
  }
}
