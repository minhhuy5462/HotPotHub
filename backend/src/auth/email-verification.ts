import { ConfigService } from '@nestjs/config';

// Temporarily opt in: keep the original verification state for re-enabling later.
export function emailVerificationEnabled(config: ConfigService): boolean {
  return config.get<string>('EMAIL_VERIFICATION_ENABLED', 'false') === 'true';
}

export const verificationPausedMessage = {
  message:
    'Xác thực email đang tạm dừng. Bạn có thể tiếp tục sử dụng tài khoản.',
};
