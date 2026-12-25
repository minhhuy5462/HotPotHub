import { beforeAll, afterAll, describe, it, expect } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { App } from 'supertest/types';
import request from 'supertest';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
describe('Reservations from customer to staff', () => {
  let app: INestApplication<App>,
    db: PrismaService,
    r: string,
    customer: string,
    other: string,
    staff: string,
    unverified: string,
    area: string,
    type: string,
    pot: string,
    broth: string;
  let oldHours: { openTime: string; closeTime: string };
  const api = () => request(app.getHttpServer()),
    auth = (token = customer) => ({ Authorization: `Bearer ${token}` });
  const json = <T>(x: request.Response) => x.body as T;
  const future = () => new Date(Date.now() + 26 * 3600000).toISOString();
  async function actor(role: Role, verified = true) {
    const u = await db.user.create({
      data: {
        email: randomUUID() + '@example.invalid',
        fullName: 'Reservation tester',
        passwordHash: 'unused',
        role,
        emailVerifiedAt: verified ? new Date() : null,
      },
    });
    const s = await db.authSession.create({
      data: {
        userId: u.id,
        authVersion: 0,
        expiresAt: new Date(Date.now() + 3600000),
      },
    });
    return app.get(JwtService).signAsync({ sub: u.id, sid: s.id });
  }
  async function table() {
    return (
      await db.restaurantTable.create({
        data: {
          restaurantId: r,
          name: 'Booking table ' + randomUUID(),
          tableTypeId: type,
          areaId: area,
          area: 'Booking test',
        },
      })
    ).id;
  }
  const dto = (tableId: string) => ({
    requestKey: randomUUID(),
    bookingAt: future(),
    tableId,
    customerName: 'Test customer',
    customerPhone: '0900000000',
    adultCount: 2,
    childCount: 0,
    freeChildCount: 0,
    diningMode: 'A_LA_CARTE',
    broths: [],
  });
  async function create() {
    const id = await table();
    return json<{ id: string; tableId: string }>(
      await api()
        .post('/api/reservations')
        .set(auth())
        .send(dto(id))
        .expect(201),
    );
  }
  const action = (id: string, a: string) =>
    api()
      .post('/api/management/bookings/' + id + '/actions')
      .set(auth(staff))
      .send({ action: a });
  async function shift(id: string, ago = 1) {
    const at = new Date(Date.now() - ago * 60000);
    await db.booking.update({
      where: { id },
      data: {
        bookingAt: at,
        endsAt: new Date(+at + 120 * 60000),
        holdUntil: new Date(+at + 15 * 60000),
      },
    });
    await db.tableAllocation.updateMany({
      where: { bookingId: id },
      data: { startsAt: at, endsAt: new Date(+at + 135 * 60000) },
    });
  }
  beforeAll(async () => {
    if (
      !new URL(process.env.DATABASE_URL!).searchParams
        .get('schema')
        ?.startsWith('hotpothub_verify_')
    )
      throw new Error('Use npm run test:auth');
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
    const site = await db.restaurant.upsert({
      where: { code: 'HOTPOT_HUB' },
      update: {},
      create: {
        name: 'Test',
        address: 'Sample',
        openTime: '10:00',
        closeTime: '22:30',
      },
    });
    r = site.id;
    oldHours = { openTime: site.openTime, closeTime: site.closeTime };
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .format(new Date())
      .split(':');
    const n = Number(parts[0]) * 60 + Number(parts[1]);
    const hh = (x: number) => {
      const v = (x + 1440) % 1440;
      return (
        String(Math.floor(v / 60)).padStart(2, '0') +
        ':' +
        String(v % 60).padStart(2, '0')
      );
    };
    await db.restaurant.update({
      where: { id: r },
      data: { openTime: hh(n - 30), closeTime: hh(n + 720) },
    });
    customer = await actor('CUSTOMER');
    other = await actor('CUSTOMER');
    staff = await actor('STAFF');
    unverified = await actor('CUSTOMER', false);
    area = (
      await db.tableArea.create({
        data: { restaurantId: r, name: 'Booking area ' + randomUUID() },
      })
    ).id;
    type = (
      await db.tableType.create({
        data: {
          restaurantId: r,
          name: 'Booking type ' + randomUUID(),
          capacity: 4,
          stoveType: 'INDUCTION',
        },
      })
    ).id;
    pot = (
      await db.potType.create({
        data: {
          restaurantId: r,
          name: 'Booking pot ' + randomUUID(),
          compartmentCount: 2,
        },
      })
    ).id;
    broth = (
      await db.hotpotBroth.create({
        data: {
          restaurantId: r,
          name: 'Booking broth ' + randomUUID(),
          price: 50000,
          taste: 'Sweet',
        },
      })
    ).id;
  });
  afterAll(async () => {
    if (db && r)
      await db.restaurant.update({ where: { id: r }, data: oldHours });
    await app?.close();
  });
  it('public options and availability expose no private booking data', async () => {
    await api().get('/api/reservation-options').expect(200);
    const id = await table();
    const res = await api()
      .get('/api/reservation-options/availability')
      .query({ at: future(), guests: 2, areaId: area })
      .expect(200);
    const tables = json<{ tables: { id: string }[] }>(res).tables;
    expect(tables.some((t) => t.id === id)).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain('customerPhone');
    expect(JSON.stringify(res.body)).not.toContain('allocations');
    await api().get('/api/management/bookings').expect(401);
    await api().get('/api/management/bookings').set(auth()).expect(403);
    await api().get('/api/reservations/my').set(auth(unverified)).expect(403);
  });
  it('enforces lead time, capacity, timezone offset and input whitelisting', async () => {
    const d = dto(await table());
    await api().post('/api/reservations').send(d).expect(401);
    await api()
      .post('/api/reservations')
      .set(auth(unverified))
      .send(d)
      .expect(403);
    for (const delta of [30, 31 * 1440])
      await api()
        .post('/api/reservations')
        .set(auth())
        .send({
          ...d,
          bookingAt: new Date(Date.now() + delta * 60000).toISOString(),
        })
        .expect(400);
    await api()
      .post('/api/reservations')
      .set(auth())
      .send({ ...d, bookingAt: '2027-01-01T12:00:00' })
      .expect(400);
    await api()
      .post('/api/reservations')
      .set(auth())
      .send({ ...d, adultCount: 5 })
      .expect(409);
    await api()
      .post('/api/reservations')
      .set(auth())
      .send({ ...d, adultCount: 0 })
      .expect(400);
    await api()
      .post('/api/reservations')
      .set(auth())
      .send({ ...d, depositAmount: 0, userId: randomUUID() })
      .expect(400);
  });
  it('creates pending reservation without deposit; staff sees it and customer only sees own data', async () => {
    const b = await create();
    const record = await db.booking.findUniqueOrThrow({ where: { id: b.id } });
    expect(record.status).toBe('PENDING');
    expect(record.depositAmount).toBe(0);
    expect(record.depositDueAt).toBeNull();
    expect(
      await db.tableAllocation.count({
        where: { bookingId: b.id, releasedAt: null },
      }),
    ).toBe(1);
    await api()
      .get('/api/reservations/' + b.id)
      .set(auth())
      .expect(200);
    await api()
      .get('/api/reservations/' + b.id)
      .set(auth(other))
      .expect(404);
    await api()
      .post('/api/reservations/' + b.id + '/cancel')
      .set(auth(other))
      .send({ reason: 'Not mine' })
      .expect(404);
    const list = json<{ items: { id: string }[] }>(
      await api()
        .get('/api/management/bookings?status=PENDING')
        .set(auth(staff))
        .expect(200),
    );
    expect(list.items.some((x) => x.id === b.id)).toBe(true);
    expect(
      (await api().get('/api/reservations/my').set(auth(other)).expect(200))
        .body,
    ).toMatchObject({ total: 0 });
  });
  it('allows a booking shortly before closing and a shorter table slot', async () => {
    const id = await table();
    const at = new Date(Date.now() + 11.5 * 3600000);
    const bookingAt = at.toISOString();
    const res = await api()
      .get('/api/reservation-options/availability')
      .query({ at: bookingAt, guests: 2 })
      .expect(200);
    const { endsAt, allocationEndsAt } = json<{
      endsAt: string;
      allocationEndsAt: string;
    }>(res);
    expect(Date.parse(endsAt) - +at).toBeLessThanOrEqual(30 * 60000);
    expect(Date.parse(allocationEndsAt) - Date.parse(endsAt)).toBe(15 * 60000);
    await api()
      .post('/api/reservations')
      .set(auth())
      .send({ ...dto(id), bookingAt })
      .expect(201);
    const short = await api()
      .post('/api/reservations')
      .set(auth())
      .send({ ...dto(await table()), diningMinutes: 45 })
      .expect(201);
    const saved = json<{ endsAt: string; bookingAt: string }>(short);
    expect(Date.parse(saved.endsAt) - Date.parse(saved.bookingAt)).toBe(
      45 * 60000,
    );
  });
  it('rejects outside opening hours and invalid completion ids', async () => {
    await api()
      .get('/api/reservation-options/availability')
      .query({
        at: new Date(Date.now() + 38 * 3600000).toISOString(),
        guests: 2,
      })
      .expect(400);
    await action(randomUUID(), 'COMPLETE').expect(404);
    await api().get('/api/reservations/my?page=-1').set(auth()).expect(400);
  });
  it('supports one/four compartments and rechecks broth availability at check-in', async () => {
    for (const count of [1, 4]) {
      const p = await db.potType.create({
        data: {
          restaurantId: r,
          name: 'Pot ' + randomUUID(),
          compartmentCount: count,
        },
      });
      const b = json<{ id: string }>(
        await api()
          .post('/api/reservations')
          .set(auth())
          .send({
            ...dto(await table()),
            potTypeId: p.id,
            broths: Array.from({ length: count }, (_, i) => ({
              compartment: i + 1,
              brothId: broth,
            })),
          })
          .expect(201),
      );
      await shift(b.id);
      await action(b.id, 'CONFIRM').expect(201);
      await db.hotpotBroth.update({
        where: { id: broth },
        data: { isAvailable: false },
      });
      await action(b.id, 'CHECK_IN').expect(400);
      expect(
        await db.serviceSession.count({ where: { bookingId: b.id } }),
      ).toBe(0);
      await db.hotpotBroth.update({
        where: { id: broth },
        data: { isAvailable: true },
      });
    }
  });
  it('checks preorder prices, deposit ownership, expiry and development-only payments', async () => {
    const env = process.env.NODE_ENV;
    const item = await db.dippingItem.create({
      data: {
        restaurantId: r,
        name: randomUUID(),
        category: 'MEAT',
        price: 89000,
      },
    });
    const items = [{ itemId: item.id, quantity: 2, expectedPrice: 89000 }];
    const payload = { ...dto(await table()), items };
    const post = (data: object) =>
      api().post('/api/reservations').set(auth()).send(data);
    const pay = (id: string, token = customer) =>
      api()
        .post('/api/reservations/' + id + '/simulate-deposit')
        .set(auth(token));
    try {
      await post(payload).expect(400);
      process.env.NODE_ENV = 'development';
      await post({ ...payload, items: [...items, ...items] }).expect(400);
      await post({
        ...payload,
        items: [{ ...items[0], expectedPrice: 1 }],
      }).expect(409);
      const b = json<{ id: string }>(await post(payload).expect(201));
      expect(
        await db.booking.findUnique({ where: { id: b.id } }),
      ).toMatchObject({ depositAmount: 53400, preorderTotal: 178000 });
      expect(await db.bookingItem.count({ where: { bookingId: b.id } })).toBe(
        1,
      );
      await action(b.id, 'CONFIRM').expect(409);
      await pay(b.id, other).expect(404);
      process.env.NODE_ENV = 'production';
      await pay(b.id).expect(404);
      process.env.NODE_ENV = 'development';
      await pay(b.id).expect(201);
      await action(b.id, 'CONFIRM').expect(201);
      await shift(b.id);
      await action(b.id, 'CHECK_IN').expect(201);
      expect(
        await db.foodOrder.findFirst({
          where: { bookingId: b.id },
          include: { items: true },
        }),
      ).toMatchObject({
        source: 'PREORDER',
        items: [{ itemId: item.id, quantity: 2, unitPrice: 89000 }],
      });
      const second = { ...dto(await table()), items };
      const expired = json<{ id: string }>(await post(second).expect(201));
      await db.booking.update({
        where: { id: expired.id },
        data: { depositDueAt: new Date(Date.now() - 1000) },
      });
      await pay(expired.id).expect(409);
      expect(
        await db.tableAllocation.count({
          where: { bookingId: expired.id, releasedAt: null },
        }),
      ).toBe(0);
      await post({ ...second, requestKey: randomUUID() }).expect(201);
      await db.dippingItem.update({
        where: { id: item.id },
        data: { isAvailable: false },
      });
      await post({ ...dto(await table()), items }).expect(409);
    } finally {
      process.env.NODE_ENV = env;
    }
  });
  it('serializes concurrent customers and retries idempotently', async () => {
    const d = dto(await table());
    const results = await Promise.all([
      api().post('/api/reservations').set(auth()).send(d),
      api()
        .post('/api/reservations')
        .set(auth(other))
        .send({ ...d, requestKey: randomUUID() }),
    ]);
    expect(results.map((x) => x.status).sort()).toEqual([201, 409]);
    const retryDto = dto(await table());
    const a = json<{ id: string }>(
      await api()
        .post('/api/reservations')
        .set(auth())
        .send(retryDto)
        .expect(201),
    );
    const b = json<{ id: string }>(
      await api()
        .post('/api/reservations')
        .set(auth())
        .send(retryDto)
        .expect(201),
    );
    expect(a.id).toBe(b.id);
    await api()
      .post('/api/reservations')
      .set(auth())
      .send({ ...retryDto, note: 'Different' })
      .expect(409);
  });
  it('validates each pot compartment and rejects unavailable broth', async () => {
    const d = { ...dto(await table()), potTypeId: pot };
    const choices = [
      { brothId: broth, compartment: 1 },
      { brothId: broth, compartment: 2 },
    ];
    for (const broths of [
      [],
      choices.slice(0, 1),
      [choices[0], choices[0]],
      [choices[0], { brothId: broth, compartment: 3 }],
    ])
      await api()
        .post('/api/reservations')
        .set(auth())
        .send({ ...d, broths })
        .expect(400);
    await db.hotpotBroth.update({
      where: { id: broth },
      data: { isAvailable: false },
    });
    await api()
      .post('/api/reservations')
      .set(auth())
      .send({ ...d, broths: choices })
      .expect(400);
    await db.hotpotBroth.update({
      where: { id: broth },
      data: { isAvailable: true },
    });
    const b = json<{ id: string; depositAmount: number }>(
      await api()
        .post('/api/reservations')
        .set(auth())
        .send({ ...d, broths: choices })
        .expect(201),
    );
    expect(b.depositAmount).toBe(0);
    expect(await db.foodOrder.count({ where: { bookingId: b.id } })).toBe(0);
    expect(await db.bookingBroth.count({ where: { bookingId: b.id } })).toBe(2);
  });
  it('buffet needs one published package, rejects pot preferences and snapshots package price', async () => {
    const p = await db.buffetPackage.create({
      data: {
        restaurantId: r,
        code: randomUUID(),
        name: 'Reservation buffet',
        price: 559000,
        isAvailable: true,
      },
    });
    const d = { ...dto(await table()), diningMode: 'BUFFET' };
    await api().post('/api/reservations').set(auth()).send(d).expect(400);
    await api()
      .post('/api/reservations')
      .set(auth())
      .send({ ...d, buffetPackageId: p.id, potTypeId: pot })
      .expect(400);
    const b = json<{ id: string; packageSnapshot: { price: number } }>(
      await api()
        .post('/api/reservations')
        .set(auth())
        .send({ ...d, buffetPackageId: p.id })
        .expect(201),
    );
    expect(b.packageSnapshot.price).toBe(559000);
    await db.buffetPackage.update({
      where: { id: p.id },
      data: { isAvailable: false },
    });
  });
  it('rejects closures and unavailable tables', async () => {
    const d = dto(await table());
    await db.restaurantTable.update({
      where: { id: d.tableId },
      data: { status: 'MAINTENANCE' },
    });
    await api().post('/api/reservations').set(auth()).send(d).expect(409);
    await db.restaurantTable.update({
      where: { id: d.tableId },
      data: { status: 'AVAILABLE' },
    });
    const closure = await db.restaurantClosure.create({
      data: {
        restaurantId: r,
        startsAt: new Date(d.bookingAt),
        endsAt: new Date(+new Date(d.bookingAt) + 60000),
        reason: 'Test',
      },
    });
    await api().post('/api/reservations').set(auth()).send(d).expect(409);
    await db.restaurantClosure.delete({ where: { id: closure.id } });
  });
  it('confirms/rejects/cancels with valid transitions and releases allocations', async () => {
    const a = await create();
    await action(a.id, 'REJECT').expect(201);
    await action(a.id, 'CONFIRM').expect(409);
    expect(
      await db.tableAllocation.count({
        where: { bookingId: a.id, releasedAt: null },
      }),
    ).toBe(0);
    const b = await create();
    await action(b.id, 'CONFIRM').expect(201);
    await action(b.id, 'REJECT').expect(409);
    await api()
      .post('/api/reservations/' + b.id + '/cancel')
      .set(auth())
      .send({ reason: 'Changed plans' })
      .expect(201);
    expect(
      await db.tableAllocation.count({
        where: { bookingId: b.id, releasedAt: null },
      }),
    ).toBe(0);
    const c = await create();
    await action(c.id, 'CONFIRM').expect(201);
    const admin = await actor('ADMIN');
    const url = '/api/management/bookings/' + c.id;
    await api().delete(url).set(auth(admin)).expect(409);
    await action(c.id, 'CANCEL').expect(201);
    await api().delete(url).set(auth(staff)).expect(403);
    await api().delete(url).set(auth(admin)).expect(200);
    await api().get(url).set(auth(admin)).expect(404);
    await api()
      .get('/api/reservations/' + c.id)
      .set(auth())
      .expect(200);
    const list = await api()
      .get('/api/management/bookings?status=CANCELLED')
      .set(auth(admin))
      .expect(200);
    expect(
      json<{ items: { id: string }[] }>(list).items.map((item) => item.id),
    ).not.toContain(c.id);
  });
  it('check-in reuses allocation and creates one persisted session, blocks unpaid completion', async () => {
    const b = await create();
    await shift(b.id);
    await action(b.id, 'CONFIRM').expect(201);
    const before = await db.tableAllocation.findFirstOrThrow({
      where: { bookingId: b.id },
    });
    await action(b.id, 'CHECK_IN').expect(201);
    await action(b.id, 'CHECK_IN').expect(409);
    const s = await db.serviceSession.findUniqueOrThrow({
      where: { bookingId: b.id },
    });
    expect(+s.expectedEndAt - +s.checkedInAt).toBe(120 * 60000);
    expect(
      (await db.tableAllocation.findUniqueOrThrow({ where: { id: before.id } }))
        .sessionId,
    ).toBe(s.id);
    expect(
      (await db.restaurantTable.findUniqueOrThrow({ where: { id: b.tableId } }))
        .status,
    ).toBe('OCCUPIED');
    await api()
      .post('/api/reservations/' + b.id + '/cancel')
      .set(auth())
      .send({ reason: 'Too late' })
      .expect(409);
    await action(b.id, 'COMPLETE').expect(409);
    const inv = await db.invoice.create({
      data: {
        sessionId: s.id,
        invoiceNumber: randomUUID(),
        status: 'PAID',
        subtotal: 100000,
        totalAmount: 100000,
        paidAt: new Date(),
      },
    });
    await db.payment.create({
      data: {
        invoiceId: inv.id,
        purpose: 'SETTLEMENT',
        method: 'CASH',
        status: 'SUCCEEDED',
        amount: 100000,
        idempotencyKey: randomUUID(),
        paidAt: new Date(),
      },
    });
    await action(b.id, 'COMPLETE').expect(201);
    expect(
      (await db.booking.findUniqueOrThrow({ where: { id: b.id } })).status,
    ).toBe('COMPLETED');
  });
  it('extends to appointment + 30 minutes, then no-show is staff-controlled', async () => {
    const b = await create();
    await shift(b.id);
    await action(b.id, 'CONFIRM').expect(201);
    await action(b.id, 'NO_SHOW').expect(409);
    await action(b.id, 'EXTEND').expect(201);
    const saved = await db.booking.findUniqueOrThrow({ where: { id: b.id } });
    expect(+saved.holdUntil! - +saved.bookingAt).toBe(30 * 60000);
    await action(b.id, 'EXTEND').expect(409);
    await db.booking.update({
      where: { id: b.id },
      data: { holdUntil: new Date(Date.now() - 1000) },
    });
    await action(b.id, 'NO_SHOW').expect(201);
    expect(
      await db.tableAllocation.count({
        where: { bookingId: b.id, releasedAt: null },
      }),
    ).toBe(0);
  });
  it('does not extend or late check-in across the next reservation', async () => {
    const b = await create();
    await shift(b.id, 10);
    await action(b.id, 'CONFIRM').expect(201);
    const first = await db.booking.findUniqueOrThrow({ where: { id: b.id } });
    const nextStart = new Date(+first.bookingAt + 135 * 60000);
    const next = await db.booking.create({
      data: {
        restaurantId: r,
        tableId: b.tableId,
        bookingCode: randomUUID(),
        customerName: 'Next guest',
        customerPhone: '0900000000',
        guestCount: 2,
        bookingAt: nextStart,
        endsAt: new Date(+nextStart + 120 * 60000),
        status: 'CONFIRMED',
      },
    });
    await db.tableAllocation.create({
      data: {
        tableId: b.tableId,
        bookingId: next.id,
        startsAt: nextStart,
        endsAt: new Date(+nextStart + 135 * 60000),
      },
    });
    await action(b.id, 'EXTEND').expect(409);
    await action(b.id, 'CHECK_IN').expect(409);
    expect(await db.serviceSession.count({ where: { bookingId: b.id } })).toBe(
      0,
    );
  });
  it('includes walk-in allocations when excluding the booking own slot', async () => {
    const b = await create();
    await action(b.id, 'CONFIRM').expect(201);
    const existing = await db.booking.findUniqueOrThrow({
        where: { id: b.id },
      }),
      start = new Date(+existing.bookingAt + 135 * 60000);
    const session = await db.serviceSession.create({
      data: {
        restaurantId: r,
        customerName: 'Walk-in',
        guestCount: 2,
        diningMode: 'A_LA_CARTE',
        checkedInAt: start,
        expectedEndAt: new Date(+start + 120 * 60000),
      },
    });
    await db.tableAllocation.create({
      data: {
        tableId: b.tableId,
        sessionId: session.id,
        startsAt: start,
        endsAt: new Date(+start + 135 * 60000),
      },
    });
    await action(b.id, 'EXTEND').expect(409);
  });
  it('allows cleaning completion with a future booking and blocks financial bypass', async () => {
    const b = await create();
    await db.restaurantTable.update({
      where: { id: b.tableId },
      data: { status: 'CLEANING', cleaningUntil: new Date(Date.now() - 1000) },
    });
    await api()
      .patch('/api/management/tables/' + b.tableId + '/state')
      .set(auth(staff))
      .send({ status: 'AVAILABLE' })
      .expect(200);
    await db.booking.update({
      where: { id: b.id },
      data: { preorderTotal: 100000, depositAmount: 30000 },
    });
    await api()
      .post('/api/reservations/' + b.id + '/cancel')
      .set(auth())
      .send({ reason: 'Request refund' })
      .expect(409);
    await action(b.id, 'CANCEL').expect(409);
  });
});
