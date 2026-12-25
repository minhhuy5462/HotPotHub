import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createTransport } from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  constructor(private readonly config: ConfigService) {
    if (
      config.get('NODE_ENV') === 'production' &&
      config.get('MAIL_TRANSPORT') !== 'smtp'
    ) {
      throw new Error('Production requires MAIL_TRANSPORT=smtp');
    }
  }
  async sendAction(email: string, purpose: string, token: string) {
    const origin =
      this.config.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';
    const page = purpose === 'VERIFY_EMAIL' ? 'verify-email' : 'reset-password';
    const url = new URL('/' + page, origin);
    url.hash = new URLSearchParams({ token }).toString();
    const subject =
      purpose === 'VERIFY_EMAIL'
        ? 'Xác thực email HotpotHub'
        : 'Đặt lại mật khẩu HotpotHub';
    const text =
      subject +
      '\nMở liên kết và xác nhận: ' +
      url.toString() +
      '\nLiên kết chỉ dùng một lần. Nếu không yêu cầu, hãy bỏ qua email này.';
    if (this.config.get('MAIL_TRANSPORT') === 'smtp') {
      const transport = createTransport({
        host: this.config.getOrThrow<string>('SMTP_HOST'),
        port: Number(this.config.get('SMTP_PORT') ?? 587),
        secure: this.config.get('SMTP_SECURE') === 'true',
        auth: {
          user: this.config.getOrThrow<string>('SMTP_USER'),
          pass: this.config.getOrThrow<string>('SMTP_PASSWORD'),
        },
      });
      await transport.sendMail({
        from: this.config.getOrThrow<string>('MAIL_FROM'),
        to: email,
        subject,
        text,
      });
    } else {
      const dir = resolve(process.cwd(), '.mail-outbox');
      await mkdir(dir, { recursive: true, mode: 0o700 });
      await writeFile(
        resolve(dir, randomUUID() + '.json'),
        JSON.stringify({ to: email, subject, text }, null, 2),
        { mode: 0o600, flag: 'wx' },
      );
    }
  }
  reportFailure() {
    this.logger.error(
      'Không thể gửi email xác thực. Kiểm tra cấu hình email; có thể yêu cầu gửi lại.',
    );
  }
}
