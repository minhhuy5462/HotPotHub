import { ConfigService } from '@nestjs/config';
import { emailVerificationEnabled } from './email-verification';

describe('email verification configuration', () => {
  it('is paused by default and requires an explicit opt-in', () => {
    expect(emailVerificationEnabled(new ConfigService())).toBe(false);
    expect(
      emailVerificationEnabled(
        new ConfigService({ EMAIL_VERIFICATION_ENABLED: 'false' }),
      ),
    ).toBe(false);
    expect(
      emailVerificationEnabled(
        new ConfigService({ EMAIL_VERIFICATION_ENABLED: 'true' }),
      ),
    ).toBe(true);
  });
});
