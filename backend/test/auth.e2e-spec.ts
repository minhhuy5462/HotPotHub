import { Test } from '@nestjs/testing';
import {
  describe,
  it,
  expect,
  jest,
  beforeAll,
  beforeEach,
  afterAll,
} from '@jest/globals';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { App } from 'supertest/types';
import request from 'supertest';
import { hash } from 'bcryptjs';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Role } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { MailService } from '../src/auth/mail.service';

// Supertest's body is untyped; keep assertions explicit without propagating any.
type ApiBody = {
  accessToken: string;
  user: { id: string; role: Role; emailVerifiedAt: string | null; passwordHash?: string };
  code: string;
  sessionId: string;
};
const body = (response: request.Response) => response.body as ApiBody;

describe('Authentication and direct API authorization', () => {
  let app: INestApplication<App>;
  let db: PrismaService;
  const password = 'StrongPassword123';
  const outbox: { email: string; purpose: string; token: string }[] = [];
  let passwordHash: string;
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const api = () => request(app.getHttpServer());
  async function account(role: Role = 'CUSTOMER', verified = true) {
    const user = await db.user.create({
      data: {
        fullName: 'Test User',
        email: randomUUID() + '@example.invalid',
        passwordHash,
        role,
        emailVerifiedAt: verified ? new Date() : null,
      },
    });
    const response = await api()
      .post('/api/auth/login')
      .send({ email: user.email, password })
      .expect(200);
    return { ...user, token: body(response).accessToken };
  }
  function latestToken(email: string, purpose: string) {
    return outbox
      .filter((item) => item.email === email && item.purpose === purpose)
      .at(-1)!.token;
  }
  beforeAll(async () => {
    // Refuse to write fixtures into an application database.
    if (
      !new URL(process.env.DATABASE_URL!).searchParams
        .get('schema')
        ?.startsWith('hotpothub_verify_')
    )
      throw new Error('Use npm run test:auth (isolated schema only)');
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailService)
      .useValue({
        sendAction: (email: string, purpose: string, token: string) => {
          outbox.push({ email, purpose, token });
        },
        reportFailure: jest.fn(),
      })
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    db = app.get(PrismaService);
    passwordHash = await hash(password, 12);
  });
  beforeEach(async () => {
    app.get(ConfigService).set('EMAIL_VERIFICATION_ENABLED', 'true');
    await db.authRateBucket.deleteMany();
  });
  afterAll(async () => {
    await app?.close();
  });

  it('denies protected APIs without JWT; health remains public', async () => {
    await api().get('/api').expect(200);
    for (const path of [
      '/auth/me',
      '/auth/admins',
      '/auth/sessions',
      '/bookings/my',
      '/bookings/any-id',
    ])
      await api()
        .get('/api' + path)
        .expect(401);
    const response = await api()
      .patch('/api/auth/me')
      .send({ fullName: 'Other' })
      .expect(401);
    expect(response.body).toMatchObject({ code: 'HTTP_401', statusCode: 401 });
  });
  it('registration cannot assign roles; validates malformed JSON fields and byte length', async () => {
    const data = {
      fullName: 'New User',
      email: randomUUID() + '@example.invalid',
      password,
    };
    await api()
      .post('/api/auth/register')
      .send({ ...data, role: 'ADMIN' })
      .expect(400);
    await api()
      .post('/api/auth/register')
      .send({ ...data, email: {} })
      .expect(400);
    await api()
      .post('/api/auth/register')
      .send({ ...data, password: 'Aa1' + 'ễ'.repeat(24) })
      .expect(400);
    const response = await api()
      .post('/api/auth/register')
      .send(data)
      .expect(201);
    expect(body(response).user).toMatchObject({
      role: 'CUSTOMER',
      emailVerifiedAt: null,
    });
    expect(body(response).user.passwordHash).toBeUndefined();
    expect(body(response).accessToken).toBeTruthy();
    expect(
      outbox.some(
        (item) => item.email === data.email && item.purpose === 'VERIFY_EMAIL',
      ),
    ).toBe(true);
  });
  it('email verification blocks business APIs until single-use link is consumed', async () => {
    const user = await account('CUSTOMER', false);
    const denied = await api()
      .get('/api/bookings/my')
      .set(auth(user.token))
      .expect(403);
    expect(body(denied).code).toBe('EMAIL_NOT_VERIFIED');
    await api()
      .post('/api/auth/resend-verification')
      .send({ email: user.email })
      .expect(200);
    const token = latestToken(user.email, 'VERIFY_EMAIL');
    const stored = await db.authActionToken.findFirstOrThrow({
      where: { userId: user.id },
    });
    expect(stored.tokenHash).not.toBe(token);
    await api().post('/api/auth/verify-email').send({ token }).expect(200);
    await api().post('/api/auth/verify-email').send({ token }).expect(400);
    await api().get('/api/bookings/my').set(auth(user.token)).expect(200);
  });
  it('pauses verification without changing verification state, roles or password recovery', async () => {
    const existing = await account('CUSTOMER', false);
    await api()
      .post('/api/auth/resend-verification')
      .send({ email: existing.email })
      .expect(200);
    const oldToken = latestToken(existing.email, 'VERIFY_EMAIL');
    app.get(ConfigService).set('EMAIL_VERIFICATION_ENABLED', 'false');
    outbox.length = 0;
    await api()
      .get('/api/auth/config')
      .expect(200, { emailVerificationRequired: false });

    const email = randomUUID() + '@example.invalid';
    const registered = await api()
      .post('/api/auth/register')
      .send({ fullName: 'Paused Verification', email, password })
      .expect(201);
    expect(body(registered).user).toMatchObject({
      emailVerifiedAt: null,
      emailVerificationRequired: false,
    });
    await api()
      .get('/api/bookings/my')
      .set(auth(body(registered).accessToken))
      .expect(200);
    await api().get('/api/bookings/my').set(auth(existing.token)).expect(200);
    await api().get('/api/bookings/my').expect(401);
    await api().get('/api/auth/admins').set(auth(existing.token)).expect(403);
    const profile = await api()
      .get('/api/auth/me')
      .set(auth(existing.token))
      .expect(200);
    expect(profile.body).toMatchObject({
      emailVerifiedAt: null,
      emailVerificationRequired: false,
    });

    const admin = await account('ADMIN', false);
    const created = await api()
      .post('/api/auth/admins')
      .set(auth(admin.token))
      .send({
        fullName: 'New Admin',
        role: 'ADMIN',
        email: randomUUID() + '@example.invalid',
        password,
      })
      .expect(201);
    expect(body(created).user).toMatchObject({
      emailVerifiedAt: null,
      emailVerificationRequired: false,
    });
    const resent = await api()
      .post('/api/auth/resend-verification')
      .send({ email })
      .expect(200);
    const unknown = await api()
      .post('/api/auth/resend-verification')
      .send({ email: 'missing@example.invalid' })
      .expect(200);
    expect(resent.body).toEqual(unknown.body);
    await api()
      .post('/api/auth/verify-email')
      .send({ token: oldToken })
      .expect(200);
    expect(outbox).toHaveLength(0);
    const newUser = await db.user.findUniqueOrThrow({ where: { email } });
    expect(
      await db.authActionToken.count({ where: { userId: newUser.id } }),
    ).toBe(0);

    await api().post('/api/auth/forgot-password').send({ email }).expect(200);
    expect(outbox).toHaveLength(1);
    const resetToken = latestToken(email, 'RESET_PASSWORD');
    await api()
      .post('/api/auth/reset-password')
      .send({ token: resetToken, password: 'NewStrongPassword123' })
      .expect(200);
    await api()
      .get('/api/auth/me')
      .set(auth(body(registered).accessToken))
      .expect(401);

    // Re-enabling restores the gate and the unconsumed original link still works.
    app.get(ConfigService).set('EMAIL_VERIFICATION_ENABLED', 'true');
    await api()
      .get('/api/auth/config')
      .expect(200, { emailVerificationRequired: true });
    await api().get('/api/bookings/my').set(auth(existing.token)).expect(403);
    await api()
      .post('/api/auth/verify-email')
      .send({ token: oldToken })
      .expect(200);
    await api().get('/api/bookings/my').set(auth(existing.token)).expect(200);
  });

  it('rejects expired, superseded and wrong-purpose tokens', async () => {
    const user = await account('CUSTOMER', false);
    await api()
      .post('/api/auth/resend-verification')
      .send({ email: user.email })
      .expect(200);
    const old = latestToken(user.email, 'VERIFY_EMAIL');
    await api()
      .post('/api/auth/resend-verification')
      .send({ email: user.email })
      .expect(200);
    const fresh = latestToken(user.email, 'VERIFY_EMAIL');
    await api().post('/api/auth/verify-email').send({ token: old }).expect(400);
    await api()
      .post('/api/auth/reset-password')
      .send({ token: fresh, password })
      .expect(400);
    await db.authActionToken.updateMany({
      where: { userId: user.id },
      data: { expiresAt: new Date(0) },
    });
    await api()
      .post('/api/auth/verify-email')
      .send({ token: fresh })
      .expect(400);
  });
  it('forgot-password hides account existence and reset revokes every session', async () => {
    const user = await account();
    const login2 = await api()
      .post('/api/auth/login')
      .send({ email: user.email, password })
      .expect(200);
    const known = await api()
      .post('/api/auth/forgot-password')
      .send({ email: user.email })
      .expect(200);
    const unknown = await api()
      .post('/api/auth/forgot-password')
      .send({ email: 'missing@example.invalid' })
      .expect(200);
    expect(known.body).toEqual(unknown.body);
    const token = latestToken(user.email, 'RESET_PASSWORD');
    await api()
      .post('/api/auth/reset-password')
      .send({ token, password: 'NewPassword123' })
      .expect(200);
    await api()
      .post('/api/auth/reset-password')
      .send({ token, password })
      .expect(400);
    await api().get('/api/auth/me').set(auth(user.token)).expect(401);
    await api()
      .get('/api/auth/me')
      .set(auth(body(login2).accessToken))
      .expect(401);
    await api()
      .post('/api/auth/login')
      .send({ email: user.email, password })
      .expect(401);
    await api()
      .post('/api/auth/login')
      .send({ email: user.email, password: 'NewPassword123' })
      .expect(200);
  });
  it('allows exactly one concurrent use of a reset token', async () => {
    const user = await account();
    await api()
      .post('/api/auth/forgot-password')
      .send({ email: user.email })
      .expect(200);
    const token = latestToken(user.email, 'RESET_PASSWORD');
    const results = await Promise.all(
      [1, 2].map(() =>
        api()
          .post('/api/auth/reset-password')
          .send({ token, password: 'ChangedPassword123' }),
      ),
    );
    expect(results.map((result) => result.status).sort()).toEqual([200, 400]);
  });
  it('change-password needs current password and revokes all sessions', async () => {
    const user = await account();
    await api()
      .post('/api/auth/change-password')
      .set(auth(user.token))
      .send({ currentPassword: 'incorrect', password: 'ChangedPassword123' })
      .expect(400);
    await api().get('/api/auth/me').set(auth(user.token)).expect(200);
    await api()
      .post('/api/auth/change-password')
      .set(auth(user.token))
      .send({ currentPassword: password, password: 'ChangedPassword123' })
      .expect(200);
    await api().get('/api/auth/me').set(auth(user.token)).expect(401);
  });
  it('logout revokes only current session, logout-all revokes the remainder', async () => {
    const user = await account();
    const second = await api()
      .post('/api/auth/login')
      .send({ email: user.email, password })
      .expect(200);
    await api().post('/api/auth/logout').set(auth(user.token)).expect(200);
    await api().get('/api/auth/me').set(auth(user.token)).expect(401);
    await api()
      .get('/api/auth/me')
      .set(auth(body(second).accessToken))
      .expect(200);
    await api()
      .post('/api/auth/logout-all')
      .set(auth(body(second).accessToken))
      .expect(200);
    await api()
      .get('/api/auth/me')
      .set(auth(body(second).accessToken))
      .expect(401);
  });
  it('session list/revocation and profile updates are owner-scoped', async () => {
    const a = await account();
    const b = await account();
    const profile = await api()
      .get('/api/auth/me')
      .set(auth(b.token))
      .expect(200);
    expect(profile.body).toMatchObject({
      email: b.email,
      fullName: 'Test User',
    });
    expect(profile.body).not.toHaveProperty('authVersion');
    expect(profile.body).not.toHaveProperty('passwordHash');
    const list = await api()
      .get('/api/auth/sessions')
      .set(auth(a.token))
      .expect(200);
    expect(
      (list.body as { id: string }[]).some(
        (item) => item.id === body(profile).sessionId,
      ),
    ).toBe(false);
    await api()
      .delete('/api/auth/sessions/' + body(profile).sessionId)
      .set(auth(a.token))
      .expect(404);
    await api()
      .patch('/api/auth/me')
      .set(auth(a.token))
      .send({ fullName: 'Changed', id: b.id, role: 'ADMIN' })
      .expect(400);
    const update = (token: string, phone?: string | null) =>
      api().patch('/api/auth/me').set(auth(token)).send({ fullName: 'Changed', phone });
    await update(a.token, '123').expect(400);
    await update(a.token, '0912345678').expect(200);
    await update(b.token, '0912345678').expect(409);
    await update(a.token, '+84998765432').expect(200);
    await update(a.token).expect(200);
    const saved = await api().get('/api/auth/me').set(auth(a.token)).expect(200);
    expect(saved.body).toMatchObject({ phone: '+84998765432' });
    const cleared = await update(a.token, null).expect(200);
    expect(cleared.body).toMatchObject({ phone: null });
    expect(
      (await db.user.findUniqueOrThrow({ where: { id: b.id } })).fullName,
    ).toBe('Test User');
    await api()
      .delete('/api/auth/sessions/' + body(profile).sessionId)
      .set(auth(b.token))
      .expect(200);
    await api().get('/api/auth/me').set(auth(b.token)).expect(401);
  });
  it('rejects expired/revoked/legacy tokens and blocked users', async () => {
    const user = await account();
    const jwt = app.get(JwtService);
    await api()
      .get('/api/auth/me')
      .set(auth(await jwt.signAsync({ sub: user.id, role: 'ADMIN' })))
      .expect(401);
    const session = await db.authSession.findFirstOrThrow({
      where: { userId: user.id },
    });
    await api()
      .get('/api/auth/me')
      .set(
        auth(
          await jwt.signAsync(
            { sub: user.id, sid: session.id },
            { expiresIn: -1 },
          ),
        ),
      )
      .expect(401);
    await db.authSession.update({
      where: { id: session.id },
      data: { expiresAt: new Date(0) },
    });
    await api().get('/api/auth/me').set(auth(user.token)).expect(401);
    const blocked = await account();
    await db.user.update({
      where: { id: blocked.id },
      data: { status: 'BLOCKED' },
    });
    await api().get('/api/auth/me').set(auth(blocked.token)).expect(401);
    await api()
      .post('/api/auth/login')
      .send({ email: blocked.email, password })
      .expect(401);
  });
  it.each(['CUSTOMER', 'STAFF', 'OWNER'] as Role[])(
    'denies %s direct admin API reads and writes',
    async (role) => {
      const user = await account(role);
      await api().get('/api/auth/admins').set(auth(user.token)).expect(403);
      await api()
        .post('/api/auth/admins')
        .set(auth(user.token))
        .send({
          fullName: 'Forbidden',
          email: randomUUID() + '@example.invalid',
          password,
        })
        .expect(403);
    },
  );
  it('creates and lists internal roles only with an explicit valid choice', async () => {
    const admin = await account('ADMIN');
    const path = '/api/auth/admins';
    const create = (role?: string) =>
      api().post(path).set(auth(admin.token)).send({
        fullName: 'Test Team',
        role,
        email: randomUUID() + '@example.invalid',
        password,
      });
    await create().expect(400);
    await create('CUSTOMER').expect(400);
    const people: unknown[] = [];
    for (const role of ['STAFF', 'OWNER']) {
      const result = await create(role).expect(201);
      expect(body(result).user).toMatchObject({ role });
      people.push(expect.objectContaining({ id: body(result).user.id, role }));
    }
    const list = await api().get(path).set(auth(admin.token)).expect(200);
    expect(list.body).toEqual(expect.arrayContaining(people));
    expect(list.body).not.toContainEqual(expect.objectContaining({ role: 'CUSTOMER' }));
  });
  it('admin must verify; DB role changes apply to existing JWT immediately', async () => {
    const admin = await account('ADMIN', false);
    await api().get('/api/auth/admins').set(auth(admin.token)).expect(403);
    await db.user.update({
      where: { id: admin.id },
      data: { emailVerifiedAt: new Date() },
    });
    await api().get('/api/auth/admins').set(auth(admin.token)).expect(200);
    const created = await api()
      .post('/api/auth/admins')
      .set(auth(admin.token))
      .send({
        fullName: 'New Admin',
        role: 'ADMIN',
        email: randomUUID() + '@example.invalid',
        password,
      })
      .expect(201);
    expect(body(created).user).toMatchObject({
      role: 'ADMIN',
      emailVerifiedAt: null,
    });
    await db.user.update({
      where: { id: admin.id },
      data: { role: 'CUSTOMER' },
    });
    await api().get('/api/auth/admins').set(auth(admin.token)).expect(403);
  });
  it('customer cannot read/write another booking or alter ownership, price or status', async () => {
    const a = await account();
    const b = await account();
    const staff = await account('STAFF');
    const restaurant = await db.restaurant.upsert({
      where: { code: 'HOTPOT_HUB' },
      update: {},
      create: {
        name: 'Auth Test',
        address: 'Test address',
        openTime: '10:00',
        closeTime: '23:00',
      },
    });
    const booking = await db.booking.create({
      data: {
        bookingCode: randomUUID(),
        userId: b.id,
        restaurantId: restaurant.id,
        customerName: 'Customer B',
        customerPhone: '0901234567',
        guestCount: 1,
        bookingAt: new Date(Date.now() + 3600000),
        endsAt: new Date(Date.now() + 10800000),
      },
    });
    const mine = await api()
      .get('/api/bookings/my')
      .set(auth(a.token))
      .expect(200);
    expect(mine.body).toEqual([]);
    await api()
      .get('/api/bookings/' + booking.id)
      .set(auth(a.token))
      .expect(404);
    await api()
      .patch('/api/bookings/' + booking.id)
      .set(auth(a.token))
      .send({ note: 'hacked' })
      .expect(404);
    await api()
      .get('/api/bookings/' + booking.id)
      .set(auth(b.token))
      .expect(200);
    await api()
      .get('/api/bookings/' + booking.id)
      .set(auth(staff.token))
      .expect(200);
    await api()
      .patch('/api/bookings/' + booking.id)
      .set(auth(b.token))
      .send({
        note: 'New',
        userId: a.id,
        status: 'COMPLETED',
        depositAmount: 0,
      })
      .expect(400);
    await api()
      .patch('/api/bookings/' + booking.id)
      .set(auth(b.token))
      .send({ note: 'New' })
      .expect(200);
    expect(
      (await db.booking.findUniqueOrThrow({ where: { id: booking.id } })).note,
    ).toBe('New');
    await db.booking.update({
      where: { id: booking.id },
      data: { status: 'CANCELLED' },
    });
    await api()
      .patch('/api/bookings/' + booking.id)
      .set(auth(b.token))
      .send({ note: 'Too late' })
      .expect(404);
  });
  it('rate limit persists in DB and ignores spoofed X-Forwarded-For', async () => {
    for (let index = 0; index < 5; index++)
      await api()
        .post('/api/auth/login')
        .set('X-Forwarded-For', `1.2.3.${index}`)
        .send({ email: 'unknown@example.invalid', password })
        .expect(401);
    const response = await api()
      .post('/api/auth/login')
      .send({ email: ' UNKNOWN@example.invalid ', password })
      .expect(429);
    expect(response.headers['retry-after']).toBe('900');
    expect(body(response).code).toBe('HTTP_429');
    for (let index = 0; index < 20; index++)
      await api()
        .post('/api/auth/forgot-password')
        .set('X-Forwarded-For', `1.2.3.${index}`)
        .send({ email: `missing${index}@example.invalid` })
        .expect(200);
    await api()
      .post('/api/auth/forgot-password')
      .set('X-Forwarded-For', '8.8.8.8')
      .send({ email: 'different@example.invalid' })
      .expect(429);
    expect(await db.authRateBucket.count()).toBeGreaterThan(0);
  });
});
