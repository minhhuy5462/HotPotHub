import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { App } from 'supertest/types';
import request from 'supertest';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import sharp from 'sharp';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { RestaurantDto } from '../src/restaurant/restaurant.dto';

describe('Restaurant content and media API', () => {
  let app: INestApplication<App>;
  let db: PrismaService;
  let admin: string;
  let owner: string;
  let staff: string;
  let customer: string;
  let unverified: string;
  let restaurantId: string;
  let createdRestaurant = false;
  let uploadDir: string;
  const previousDir = process.env.UPLOAD_DIR;
  const api = () => request(app.getHttpServer());
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const base = '/api/management/restaurant';
  const json = <T>(response: request.Response) => response.body as T;
  const body = {
    kind: 'OFFER',
    title: 'Test offer',
    body: 'Terms supplied by restaurant',
    badge: '',
    imageId: null as string | null,
    position: 1,
    isPublished: false,
  };
  async function actor(role: Role, verified = true) {
    const user = await db.user.create({
      data: {
        fullName: 'CMS Test',
        email: randomUUID() + '@example.invalid',
        passwordHash: 'not-used-by-test',
        role,
        emailVerifiedAt: verified ? new Date() : null,
      },
    });
    const session = await db.authSession.create({
      data: {
        userId: user.id,
        authVersion: 0,
        expiresAt: new Date(Date.now() + 3600000),
      },
    });
    return app.get(JwtService).signAsync({ sub: user.id, sid: session.id });
  }
  beforeAll(async () => {
    if (
      !new URL(process.env.DATABASE_URL!).searchParams
        .get('schema')
        ?.startsWith('hotpothub_verify_')
    )
      throw new Error('Run npm run test:auth only');
    uploadDir = await mkdtemp(join(tmpdir(), 'hotpothub-cms-test-'));
    if (dirname(uploadDir) !== resolve(tmpdir()))
      throw new Error('Unsafe upload test path');
    process.env.UPLOAD_DIR = uploadDir;
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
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
    let r = await db.restaurant.findUnique({ where: { code: 'HOTPOT_HUB' } });
    if (!r) {
      r = await db.restaurant.create({
        data: {
          name: 'Sample restaurant',
          address: 'Sample address',
          openTime: '10:00',
          closeTime: '22:30',
        },
      });
      createdRestaurant = true;
    }
    restaurantId = r.id;
    [admin, owner, staff, customer, unverified] = await Promise.all([
      actor('ADMIN'),
      actor('OWNER'),
      actor('STAFF'),
      actor('CUSTOMER'),
      actor('OWNER', false),
    ]);
  });
  afterAll(async () => {
    if (db) {
      await db.homepageContent.deleteMany({ where: { restaurantId } });
      await db.restaurantClosure.deleteMany({ where: { restaurantId } });
      if (createdRestaurant)
        await db.restaurant.delete({ where: { id: restaurantId } });
    }
    await app?.close();
    if (previousDir === undefined) delete process.env.UPLOAD_DIR;
    else process.env.UPLOAD_DIR = previousDir;
    if (
      uploadDir &&
      dirname(uploadDir) === resolve(tmpdir()) &&
      uploadDir.includes('hotpothub-cms-test-')
    )
      await rm(uploadDir, { recursive: true, force: true });
  });
  it('public read exposes demo label but not users or internal settings', async () => {
    const response = await api().get('/api/restaurant').expect(200);
    expect(response.body).toMatchObject({ isDemo: true, id: restaurantId });
    expect(json<Record<string, unknown>>(response).employees).toBeUndefined();
    expect(json<Record<string, unknown>>(response).settings).toBeUndefined();
  });
  it('denies guest, customer, staff and unverified management writes including uploads', async () => {
    await api().get(base).expect(401);
    for (const token of [staff, customer, unverified]) {
      await api().get(base).set(auth(token)).expect(403);
      await api().patch(base).set(auth(token)).send({}).expect(403);
      await api()
        .post(base + '/content')
        .set(auth(token))
        .send(body)
        .expect(403);
      await api()
        .post(base + '/media')
        .set(auth(token))
        .attach('file', Buffer.from('bad'), 'x.png')
        .expect(403);
      await api()
        .delete(base + '/media/any')
        .set(auth(token))
        .expect(403);
    }
    await api().get(base).set(auth(owner)).expect(200);
    await api().get(base).set(auth(admin)).expect(200);
  });
  it('updates persistent information, rejects extra fields, invalid time and stale writes', async () => {
    const response = await api().get(base).set(auth(owner)).expect(200);
    const original = json<RestaurantDto>(response);
    const info = {
      name: 'Sample revised',
      description: 'Updated story',
      address: 'Sample only address',
      phone: '0901234567',
      email: 'demo@example.invalid',
      openTime: '09:00',
      closeTime: '22:00',
      isDemo: true,
      policies: 'Displayed policies, not billing rules.',
      updatedAt: original.updatedAt,
    };
    await api()
      .patch(base)
      .set(auth(owner))
      .send({ ...info, status: 'INACTIVE' })
      .expect(400);
    await api()
      .patch(base)
      .set(auth(owner))
      .send({ ...info, openTime: '25:00' })
      .expect(400);
    await api().patch(base).set(auth(owner)).send(info).expect(200);
    await api().patch(base).set(auth(owner)).send(info).expect(409);
    const result = await api().get('/api/restaurant').expect(200);
    expect(result.body).toMatchObject({
      name: info.name,
      policies: info.policies,
      isDemo: true,
    });
  });
  it('validates closure interval and persists/deletes closure', async () => {
    const dto = {
      startsAt: '2030-01-01T00:00:00+07:00',
      endsAt: '2030-01-02T00:00:00+07:00',
      reason: 'Test holiday',
    };
    await api()
      .post(base + '/closures')
      .set(auth(admin))
      .send({ ...dto, endsAt: dto.startsAt })
      .expect(400);
    const result = await api()
      .post(base + '/closures')
      .set(auth(admin))
      .send(dto)
      .expect(201);
    const id = json<{ id: string }>(result).id;
    const publicData = json<{ closures: { id: string }[] }>(
      await api().get('/api/restaurant').expect(200),
    );
    expect(publicData.closures.some((item) => item.id === id)).toBe(true);
    await api()
      .delete(base + '/closures/' + id)
      .set(auth(admin))
      .expect(200);
    await api()
      .delete(base + '/closures/' + id)
      .set(auth(admin))
      .expect(404);
  });
  it('keeps drafts private, publishes/edits/unpublishes and deletes offers', async () => {
    const created = await api()
      .post(base + '/content')
      .set(auth(owner))
      .send(body)
      .expect(201);
    const id = json<{ id: string }>(created).id;
    const content = async () =>
      json<{ content: { id: string; title: string }[] }>(
        await api().get('/api/restaurant').expect(200),
      ).content;
    expect((await content()).some((item) => item.id === id)).toBe(false);
    await api()
      .patch(base + '/content/' + id)
      .set(auth(owner))
      .send({ ...body, title: 'Published title', isPublished: true })
      .expect(200);
    expect((await content()).find((item) => item.id === id)?.title).toBe(
      'Published title',
    );
    await api()
      .patch(base + '/content/' + id)
      .set(auth(owner))
      .send(body)
      .expect(200);
    expect((await content()).some((item) => item.id === id)).toBe(false);
    await api()
      .delete(base + '/content/' + id)
      .set(auth(owner))
      .expect(200);
    await api()
      .post(base + '/content')
      .set(auth(owner))
      .send({ ...body, kind: 'BANNER', isPublished: true })
      .expect(400);
    await api()
      .post(base + '/content')
      .set(auth(owner))
      .send({ ...body, imageId: randomUUID() })
      .expect(400);
  });
  it('rejects missing, oversized and disguised executable/SVG files', async () => {
    await api()
      .post(base + '/media')
      .set(auth(owner))
      .expect(400);
    await api()
      .post(base + '/media')
      .set(auth(owner))
      .attach(
        'file',
        Buffer.from(
          '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
        ),
        { filename: 'fake.png', contentType: 'image/png' },
      )
      .expect(400);
    await api()
      .post(base + '/media')
      .set(auth(owner))
      .attach('file', Buffer.alloc(5 * 1024 * 1024 + 1), 'oversize.jpg')
      .expect(413);
    expect(await readdir(uploadDir)).toHaveLength(0);
  });
  it('re-encodes image, serves it by ID and refuses deleting a referenced image', async () => {
    const png = await sharp({
      create: { width: 16, height: 16, channels: 3, background: '#aa2222' },
    })
      .png()
      .toBuffer();
    const uploaded = await api()
      .post(base + '/media')
      .set(auth(admin))
      .attach('file', png, '../../test.png')
      .expect(201);
    const id = json<{ id: string }>(uploaded).id;
    await api()
      .patch(base + '/media/' + id)
      .set(auth(admin))
      .send({ altText: 'Sample hotpot banner' })
      .expect(200);
    expect(
      await db.mediaAsset.findUnique({
        where: { id },
        select: { altText: true },
      }),
    ).toEqual({ altText: 'Sample hotpot banner' });
    const image = await api()
      .get('/api/media/' + id)
      .expect(200);
    expect(image.headers['content-type']).toBe('image/webp');
    expect(image.headers['x-content-type-options']).toBe('nosniff');
    expect((await sharp(image.body as Buffer).metadata()).format).toBe('webp');
    const banner = await api()
      .post(base + '/content')
      .set(auth(admin))
      .send({ ...body, kind: 'BANNER', imageId: id, isPublished: true })
      .expect(201);
    await api()
      .delete(base + '/media/' + id)
      .set(auth(admin))
      .expect(409);
    await api()
      .delete(base + '/content/' + json<{ id: string }>(banner).id)
      .set(auth(admin))
      .expect(200);
    await api()
      .delete(base + '/media/' + id)
      .set(auth(admin))
      .expect(200);
    await api()
      .get('/api/media/' + id)
      .expect(404);
    expect(await readdir(uploadDir)).toHaveLength(0);
  });
});
