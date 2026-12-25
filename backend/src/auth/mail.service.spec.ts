import { describe, it, expect, jest } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { MailService } from './mail.service';

describe('Development mail', () => {
  it('writes private local JSON with verification/reset links, without SMTP', async () => {
    const root = await mkdtemp(join(tmpdir(), 'hotpothub-mail-test-'));
    if (
      dirname(root) !== resolve(tmpdir()) ||
      !root.includes('hotpothub-mail-test-')
    )
      throw new Error('Unsafe temporary path');
    const cwd = jest.spyOn(process, 'cwd').mockReturnValue(root);
    try {
      const mail = new MailService(
        new ConfigService({
          NODE_ENV: 'test',
          MAIL_TRANSPORT: 'local',
          FRONTEND_URL: 'http://localhost:3000',
        }),
      );
      await mail.sendAction(
        'local@example.invalid',
        'VERIFY_EMAIL',
        'a'.repeat(64),
      );
      await mail.sendAction(
        'local@example.invalid',
        'RESET_PASSWORD',
        'b'.repeat(64),
      );
      const files = await readdir(join(root, '.mail-outbox'));
      expect(files).toHaveLength(2);
      const letters = await Promise.all(
        files.map(
          async (file) =>
            JSON.parse(
              await readFile(join(root, '.mail-outbox', file), 'utf8'),
            ) as { to: string; text: string },
        ),
      );
      expect(
        letters.every((letter) => letter.to === 'local@example.invalid'),
      ).toBe(true);
      expect(
        letters.some((letter) =>
          letter.text.includes('/verify-email#token=' + 'a'.repeat(64)),
        ),
      ).toBe(true);
      expect(
        letters.some((letter) =>
          letter.text.includes('/reset-password#token=' + 'b'.repeat(64)),
        ),
      ).toBe(true);
    } finally {
      cwd.mockRestore();
      // Only remove the freshly-created temporary test folder.
      await rm(root, { recursive: true, force: true });
    }
  });
  it('refuses local email mode in production', () => {
    expect(
      () =>
        new MailService(
          new ConfigService({
            NODE_ENV: 'production',
            MAIL_TRANSPORT: 'local',
          }),
        ),
    ).toThrow('Production requires');
  });
});
