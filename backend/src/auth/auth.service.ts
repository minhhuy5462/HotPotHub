import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { AuthTokenPurpose, Prisma, Role, User } from '@prisma/client';
import { compare, hash } from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from './mail.service';
import { RegisterDto } from './dto/register.dto';
import { CreateAdminDto, internalRoles } from './dto/create-admin.dto';
import { LoginDto } from './dto/login.dto';
import {
  emailVerificationEnabled,
  verificationPausedMessage,
} from './email-verification';

import {
  publicProfile,
  publicUserSelect,
} from './interfaces/authenticated-user.interface';
const digest = (token: string) =>
  createHash('sha256').update(token).digest('hex');
const genericEmailMessage = {
  message:
    'Nếu tài khoản hợp lệ, hướng dẫn sẽ được gửi tới email. Vui lòng kiểm tra hộp thư.',
};
@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}
  verificationPolicy() {
    return { emailVerificationRequired: emailVerificationEnabled(this.config) };
  }
  private withVerificationPolicy<T>(user: T) {
    return {
      ...user,
      ...this.verificationPolicy(),
    };
  }
  async register(dto: RegisterDto) {
    const user = await this.createUser(dto, Role.CUSTOMER);
    await this.sendAction(user.id, 'VERIFY_EMAIL');
    return this.startSession(user);
  }
  private async createUser(dto: RegisterDto, role: Role) {
    const passwordHash = await hash(dto.password, 12);
    try {
      return await this.prisma.user.create({
        data: {
          fullName: dto.fullName,
          email: dto.email,
          phone: dto.phone,
          passwordHash,
          role,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        throw new ConflictException(
          'Email hoặc số điện thoại đã được sử dụng.',
        );
      throw error;
    }
  }
  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    // A real bcrypt comparison also runs for missing accounts.
    const dummy =
      '$2b$12$C6UzMDM.H6dfI/f/IKcEe.5kZJ/Mr6H5.q6W8yq1NBM4v8QJMdWwq';
    const valid = await compare(dto.password, user?.passwordHash ?? dummy);
    if (!user || !valid || user.status !== 'ACTIVE')
      throw new UnauthorizedException(
        'Email hoặc mật khẩu không đúng, hoặc tài khoản không hoạt động.',
      );
    return this.startSession(user);
  }
  private async startSession(user: User) {
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const session = await this.prisma.authSession.create({
      data: { userId: user.id, authVersion: user.authVersion, expiresAt },
    });
    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      sid: session.id,
    });
    const publicUser = publicProfile(user);
    return {
      user: this.withVerificationPolicy(publicUser),
      accessToken,
      expiresAt,
    };
  }
  async createAdmin(dto: CreateAdminDto) {
    const user = await this.createUser(dto, dto.role);
    await this.sendAction(user.id, 'VERIFY_EMAIL');
    return {
      user: this.withVerificationPolicy(
        await this.prisma.user.findUniqueOrThrow({
          where: { id: user.id },
          select: publicUserSelect,
        }),
      ),
    };
  }
  listAdmins() {
    return this.prisma.user.findMany({
      where: { role: { in: [...internalRoles] } },
      select: publicUserSelect,
      orderBy: { createdAt: 'desc' },
    });
  }
  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user?.status === 'ACTIVE')
      await this.sendAction(user.id, 'RESET_PASSWORD');
    return genericEmailMessage;
  }
  async resendVerification(email: string) {
    if (!emailVerificationEnabled(this.config))
      return verificationPausedMessage;
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user?.status === 'ACTIVE' && !user.emailVerifiedAt)
      await this.sendAction(user.id, 'VERIFY_EMAIL');
    return genericEmailMessage;
  }
  private async sendAction(userId: string, purpose: AuthTokenPurpose) {
    if (purpose === 'VERIFY_EMAIL' && !emailVerificationEnabled(this.config))
      return;
    const raw = randomBytes(32).toString('hex');
    const user = await this.prisma.$transaction(async (tx) => {
      // Serialize issuance with password changes/reset; only one unconsumed link per purpose.
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      await tx.authActionToken.updateMany({
        where: { userId, purpose, consumedAt: null },
        data: { consumedAt: new Date() },
      });
      await tx.authActionToken.create({
        data: {
          userId,
          purpose,
          tokenHash: digest(raw),
          expiresAt: new Date(
            Date.now() + (purpose === 'VERIFY_EMAIL' ? 24 * 60 : 30) * 60000,
          ),
        },
      });
      return user;
    });
    try {
      await this.mail.sendAction(user.email, purpose, raw);
    } catch {
      this.mail.reportFailure();
    }
  }
  async consumeAction(
    token: string,
    purpose: AuthTokenPurpose,
    password?: string,
  ) {
    if (purpose === 'VERIFY_EMAIL' && !emailVerificationEnabled(this.config))
      return verificationPausedMessage;
    const passwordHash = password ? await hash(password, 12) : null;
    await this.prisma.$transaction(async (tx) => {
      const action = await tx.authActionToken.findUnique({
        where: { tokenHash: digest(token) },
      });
      if (!action || action.purpose !== purpose)
        throw new BadRequestException('Liên kết không hợp lệ hoặc đã hết hạn.');
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${action.userId} FOR UPDATE`;
      const user = await tx.user.findUniqueOrThrow({
        where: { id: action.userId },
      });
      if (user.status !== 'ACTIVE')
        throw new BadRequestException('Liên kết không hợp lệ hoặc đã hết hạn.');
      const used = await tx.authActionToken.updateMany({
        where: {
          id: action.id,
          purpose,
          consumedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: { consumedAt: new Date() },
      });
      if (used.count !== 1)
        throw new BadRequestException('Liên kết không hợp lệ hoặc đã hết hạn.');
      if (purpose === 'VERIFY_EMAIL') {
        await tx.user.update({
          where: { id: user.id },
          data: { emailVerifiedAt: new Date() },
        });
      } else {
        await tx.user.update({
          where: { id: user.id },
          data: { passwordHash: passwordHash!, authVersion: { increment: 1 } },
        });
        await tx.authSession.updateMany({
          where: { userId: user.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        await tx.authActionToken.updateMany({
          where: { userId: user.id, consumedAt: null },
          data: { consumedAt: new Date() },
        });
      }
    });
    return {
      message:
        purpose === 'VERIFY_EMAIL'
          ? 'Email đã được xác thực.'
          : 'Đã đặt lại mật khẩu. Vui lòng đăng nhập lại.',
    };
  }
  async changePassword(
    userId: string,
    currentPassword: string,
    password: string,
  ) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    if (!(await compare(currentPassword, user.passwordHash)))
      throw new BadRequestException('Mật khẩu hiện tại không đúng.');
    const passwordHash = await hash(password, 12);
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.updateMany({
        where: { id: userId, authVersion: user.authVersion, status: 'ACTIVE' },
        data: { passwordHash, authVersion: { increment: 1 } },
      });
      if (!updated.count)
        throw new UnauthorizedException(
          'Phiên đã thay đổi. Vui lòng đăng nhập lại.',
        );
      await tx.authSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.authActionToken.updateMany({
        where: { userId, consumedAt: null },
        data: { consumedAt: new Date() },
      });
    });
    return {
      message:
        'Đã đổi mật khẩu và thu hồi tất cả phiên. Vui lòng đăng nhập lại.',
    };
  }
  async logout(userId: string, sessionId?: string) {
    if (sessionId)
      await this.prisma.authSession.updateMany({
        where: { id: sessionId, userId },
        data: { revokedAt: new Date() },
      });
    else
      await this.prisma.$transaction([
        this.prisma.user.update({
          where: { id: userId },
          data: { authVersion: { increment: 1 } },
        }),
        this.prisma.authSession.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
      ]);
    return { message: 'Đã đăng xuất.' };
  }
  sessions(userId: string) {
    return this.prisma.authSession.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true, createdAt: true, expiresAt: true },
      orderBy: { createdAt: 'desc' },
    });
  }
  async revoke(userId: string, id: string) {
    const result = await this.prisma.authSession.updateMany({
      where: { id, userId },
      data: { revokedAt: new Date() },
    });
    if (!result.count) throw new NotFoundException('Không tìm thấy phiên.');
    return { message: 'Đã thu hồi phiên.' };
  }
  async updateProfile(userId: string, fullName: string, phone?: string | null) {
    try {
      return await this.prisma.user.update({
        where: { id: userId },
        data: { fullName, phone },
        select: publicUserSelect,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        throw new ConflictException('Số điện thoại này đã được sử dụng.');
      throw error;
    }
  }
}
