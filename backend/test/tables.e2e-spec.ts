import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { App } from 'supertest/types';
import request from 'supertest';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
describe('Table operations and service sessions', () => {
  let app: INestApplication<App>,
    db: PrismaService,
    r: string,
    admin: string,
    staff: string,
    customer: string,
    unverified: string,
    employee: string,
    area: string,
    type: string;
  const base = '/api/management/tables';
  const api = () => request(app.getHttpServer());
  const auth = (token = admin) => ({ Authorization: `Bearer ${token}` });
  const json = <T>(res: request.Response) => res.body as T;
  const walk = () => ({
    customerName: 'Khách thử',
    adultCount: 2,
    childCount: 0,
    freeChildCount: 0,
    diningMode: 'A_LA_CARTE',
    assignedEmployeeId: employee,
  });
  const typeDto = () => ({
    name: 'Type ' + randomUUID(),
    capacity: 4,
    stoveType: 'INDUCTION',
    stoveCount: 1,
    hasHood: true,
    surcharge: 0,
    isActive: true,
  });
  async function actor(role: Role, verified = true) {
    const u = await db.user.create({
      data: {
        email: randomUUID() + '@example.invalid',
        fullName: 'Table test',
        passwordHash: 'unused',
        role,
        emailVerifiedAt: verified ? new Date() : null,
      },
    });
    const session = await db.authSession.create({
      data: {
        userId: u.id,
        authVersion: 0,
        expiresAt: new Date(Date.now() + 3600000),
      },
    });
    if (role === 'STAFF' && verified)
      employee = (
        await db.employeeProfile.create({
          data: { userId: u.id, restaurantId: r, employeeCode: randomUUID() },
        })
      ).id;
    return app.get(JwtService).signAsync({ sub: u.id, sid: session.id });
  }
  async function table() {
    return json<{ id: string }>(
      await api()
        .post(base)
        .set(auth())
        .send({
          name: 'Table ' + randomUUID(),
          isActive: true,
          areaId: area,
          tableTypeId: type,
        })
        .expect(201),
    ).id;
  }
  let originalHours: { openTime: string; closeTime: string };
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
    r = (
      await db.restaurant.upsert({
        where: { code: 'HOTPOT_HUB' },
        update: {},
        create: {
          name: 'Sample',
          address: 'Sample',
          openTime: '10:00',
          closeTime: '23:00',
        },
      })
    ).id;
    originalHours = await db.restaurant.findUniqueOrThrow({
      where: { id: r },
      select: { openTime: true, closeTime: true },
    });
    const clock = (delta: number) =>
      new Intl.DateTimeFormat('en-GB', {
        hourCycle: 'h23',
        timeZone: 'Asia/Ho_Chi_Minh',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(Date.now() + delta * 60000));
    await db.restaurant.update({
      where: { id: r },
      data: { openTime: clock(-60), closeTime: clock(360) },
    });
    admin = await actor('ADMIN');
    staff = await actor('STAFF');
    customer = await actor('CUSTOMER');
    unverified = await actor('OWNER', false);
    area = json<{ id: string }>(
      await api()
        .post(base + '/areas')
        .set(auth())
        .send({ name: 'Zone ' + randomUUID(), isActive: true })
        .expect(201),
    ).id;
    type = json<{ id: string }>(
      await api()
        .post(base + '/types')
        .set(auth())
        .send(typeDto())
        .expect(201),
    ).id;
  });
  afterAll(async () => {
    if (originalHours)
      await db.restaurant.update({ where: { id: r }, data: originalHours });
    await app?.close();
  });
  it('enforces guest/customer/unverified/staff access on API', async () => {
    await api().get(base).expect(401);
    await api().get(base).set(auth(customer)).expect(403);
    await api().get(base).set(auth(unverified)).expect(403);
    await api().get(base).set(auth(staff)).expect(200);
    await api()
      .post(base + '/types')
      .set(auth(staff))
      .send(typeDto())
      .expect(403);
    await api()
      .post(base + '/areas')
      .set(auth(staff))
      .send({ name: 'No', isActive: true })
      .expect(403);
  });
  it('validates types, zones, capacity and deactivation dependencies', async () => {
    await api()
      .post(base + '/types')
      .set(auth())
      .send({ ...typeDto(), capacity: 0 })
      .expect(400);
    await api()
      .post(base + '/types')
      .set(auth())
      .send({ ...typeDto(), stoveType: 'NONE', stoveCount: 1 })
      .expect(400);
    const id = await table();
    await api()
      .patch(base + '/areas/' + area)
      .set(auth())
      .send({ name: 'Zone', isActive: false })
      .expect(409);
    await api()
      .patch(base + '/' + id)
      .set(auth())
      .send({
        name: 'Renamed ' + randomUUID(),
        isActive: false,
        areaId: area,
        tableTypeId: type,
      })
      .expect(200);
    await api()
      .post(base + '/' + id + '/walk-in')
      .set(auth(staff))
      .send(walk())
      .expect(409);
    await api()
      .patch(base + '/' + id + '/state')
      .set(auth(staff))
      .send({ status: 'OCCUPIED' })
      .expect(400);
  });
  it('checks table orders, session, price, quantity, workflow and access', async () => {
    const id = await table();
    const session = json<{ id: string }>(
      await api()
        .post(base + '/' + id + '/walk-in')
        .set(auth())
        .send(walk())
        .expect(201),
    );
    const food = await db.dippingItem.create({
      data: {
        restaurantId: r,
        name: randomUUID(),
        category: 'MEAT',
        price: 89000,
      },
    });
    const url = base + '/' + id + '/orders';
    const dto = {
      sessionId: session.id,
      itemId: food.id,
      expectedPrice: food.price,
      quantity: 1,
    };
    await api().post(url).set(auth(customer)).send(dto).expect(403);
    await api()
      .post(url)
      .set(auth())
      .send({ ...dto, expectedPrice: 0 })
      .expect(409);
    await api()
      .post(url)
      .set(auth())
      .send({ ...dto, sessionId: randomUUID() })
      .expect(409);
    const order = json<{ items: { id: string; updatedAt: string }[] }>(
      await api().post(url).set(auth(staff)).send(dto).expect(201),
    );
    const line = order.items[0];
    const change = (action: string, updatedAt: string) =>
      api()
        .patch(url + '/' + line.id)
        .set(auth())
        .send({ action, updatedAt, sessionId: session.id });
    const next = json<{ updatedAt: string; quantity: number }>(
      await change('MORE', line.updatedAt).expect(200),
    );
    expect(next.quantity).toBe(2);
    await change('MORE', line.updatedAt).expect(409);
    await change('SERVED', next.updatedAt).expect(409);
    const payUrl = base + '/' + id + '/pay';
    const payment = { sessionId: session.id, expectedAmount: 178000 };
    await api().post(payUrl).set(auth(customer)).send(payment).expect(403);
    await api()
      .post(payUrl)
      .set(auth())
      .send({ ...payment, expectedAmount: 1 })
      .expect(409);
    await api()
      .post(payUrl)
      .set(auth())
      .send({ ...payment, sessionId: randomUUID() })
      .expect(409);
    await Promise.all(
      [staff, admin].map((token) =>
        api().post(payUrl).set(auth(token)).send(payment).expect(201),
      ),
    );
    const paid = await db.invoice.findUniqueOrThrow({
      where: { sessionId: session.id },
      include: { payments: true, lines: true },
    });
    expect(paid).toMatchObject({
      status: 'PAID',
      totalAmount: 178000,
      payments: [{ amount: 178000, status: 'SUCCEEDED' }],
      lines: [{ quantity: 2, unitPrice: 89000 }],
    });
    const path = base + '/billing/' + paid.id;
    await api().get(path).set(auth(staff)).expect(403);
    const detail = await api().get(path).set(auth()).expect(200);
    expect(detail.body).toMatchObject({
      totalAmount: 178000,
      lines: [{ quantity: 2, unitPrice: 89000, lineTotal: 178000 }],
      payments: [{ amount: 178000, method: 'CASH' }],
    });
    await change('MORE', next.updatedAt).expect(409);
    await api().post(url).set(auth()).send(dto).expect(409);
    let at = next.updatedAt;
    for (const action of ['PREPARING', 'READY', 'SERVED']) {
      at = json<{ updatedAt: string }>(
        await change(action, at).expect(200),
      ).updatedAt;
      await change('LESS', at).expect(409);
    }
    expect(
      await db.foodOrderItem.findUnique({ where: { id: line.id } }),
    ).toMatchObject({ status: 'SERVED', quantity: 2, unitPrice: 89000 });
    await api()
      .post(base + '/' + id + '/finish')
      .set(auth(staff))
      .send({ action: 'CLOSE' })
      .expect(201);
  });
  it('limits billing to managers and opens a short walk-in', async () => {
    await api()
      .get(base + '/billing')
      .set(auth(staff))
      .expect(403);
    const billing = await api()
      .get(base + '/billing')
      .set(auth())
      .expect(200);
    const { hourly, received, refunded } = json<{
      hourly: number[];
      received: number;
      refunded: number;
    }>(billing);
    expect(hourly).toHaveLength(24);
    expect(hourly.reduce((sum, amount) => sum + amount, 0)).toBe(received - refunded);
    const id = await table();
    const path = base + '/' + id + '/walk-in';
    await api()
      .post(path)
      .set(auth())
      .send({ ...walk(), diningMinutes: 0 })
      .expect(400);
    const s = json<{ checkedInAt: string; expectedEndAt: string }>(
      await api()
        .post(path)
        .set(auth())
        .send({ ...walk(), diningMinutes: 45 })
        .expect(201),
    );
    expect(Date.parse(s.expectedEndAt) - Date.parse(s.checkedInAt)).toBe(
      45 * 60000,
    );
  });
  it('persists a walk-in, assignment and count across a fresh GET', async () => {
    const id = await table();
    await api()
      .post(base + '/' + id + '/walk-in')
      .set(auth(staff))
      .send({ ...walk(), adultCount: 5 })
      .expect(400);
    await api()
      .post(base + '/' + id + '/walk-in')
      .set(auth(staff))
      .send({ ...walk(), assignedEmployeeId: randomUUID() })
      .expect(400);
    const session = json<{
      id: string;
      checkedInAt: string;
      expectedEndAt: string;
    }>(
      await api()
        .post(base + '/' + id + '/walk-in')
        .set(auth(staff))
        .send(walk())
        .expect(201),
    );
    const elapsed =
      +new Date(session.expectedEndAt) - +new Date(session.checkedInAt);
    expect(elapsed).toBe(120 * 60000);
    const data = json<{
      tables: {
        id: string;
        status: string;
        allocations: { session: { id: string } }[];
      }[];
    }>(await api().get(base).set(auth(staff)).expect(200));
    expect(data.tables.find((t) => t.id === id)?.status).toBe('OCCUPIED');
    expect(
      data.tables.find((t) => t.id === id)?.allocations[0].session.id,
    ).toBe(session.id);
    await api()
      .patch(base + '/' + id + '/guests')
      .set(auth(staff))
      .send({
        adultCount: 2,
        childCount: 1,
        freeChildCount: 1,
        assignedEmployeeId: null,
      })
      .expect(200);
    expect(
      (await db.serviceSession.findUniqueOrThrow({ where: { id: session.id } }))
        .guestCount,
    ).toBe(4);
    await api()
      .patch(base + '/' + id + '/state')
      .set(auth(staff))
      .send({ status: 'AVAILABLE' })
      .expect(409);
    await api()
      .patch(base + '/' + id)
      .set(auth())
      .send({ name: 'No', isActive: false, areaId: area, tableTypeId: type })
      .expect(409);
  });
  it('only one concurrent opening succeeds', async () => {
    const id = await table();
    const results = await Promise.all([
      api()
        .post(base + '/' + id + '/walk-in')
        .set(auth(staff))
        .send(walk()),
      api()
        .post(base + '/' + id + '/walk-in')
        .set(auth(staff))
        .send(walk()),
    ]);
    expect(results.map((x) => x.status).sort()).toEqual([201, 409]);
    expect(
      await db.tableAllocation.count({
        where: { tableId: id, releasedAt: null },
      }),
    ).toBe(1);
  });
  it('protects future reservations including cleaning time and displays current reservation', async () => {
    const id = await table(),
      start = new Date(Date.now() + 125 * 60000),
      end = new Date(Date.now() + 245 * 60000);
    const b = await db.booking.create({
      data: {
        bookingCode: randomUUID(),
        restaurantId: r,
        tableId: id,
        customerName: 'Reserved',
        customerPhone: '0900000000',
        guestCount: 2,
        bookingAt: start,
        endsAt: end,
        status: 'CONFIRMED',
      },
    });
    const a = await db.tableAllocation.create({
      data: {
        tableId: id,
        bookingId: b.id,
        startsAt: start,
        endsAt: new Date(+end + 15 * 60000),
      },
    });
    await api()
      .post(base + '/' + id + '/walk-in')
      .set(auth(staff))
      .send(walk())
      .expect(409);
    await db.tableAllocation.update({
      where: { id: a.id },
      data: { startsAt: new Date(Date.now() - 60000) },
    });
    const data = json<{ tables: { id: string; displayStatus: string }[] }>(
      await api().get(base).set(auth(staff)).expect(200),
    );
    expect(data.tables.find((t) => t.id === id)?.displayStatus).toBe(
      'RESERVED',
    );
    await api()
      .patch(base + '/' + id + '/state')
      .set(auth(staff))
      .send({ status: 'MAINTENANCE' })
      .expect(409);
  });
  it('moves the same session, keeps history and requires cleaning before reuse', async () => {
    const from = await table(),
      to = await table();
    const s = json<{ id: string }>(
      await api()
        .post(base + '/' + from + '/walk-in')
        .set(auth(staff))
        .send(walk())
        .expect(201),
    );
    await api()
      .post(base + '/' + from + '/move')
      .set(auth(staff))
      .send({ targetTableId: to })
      .expect(201);
    expect(
      (await db.restaurantTable.findUniqueOrThrow({ where: { id: from } }))
        .status,
    ).toBe('CLEANING');
    expect(
      (await db.restaurantTable.findUniqueOrThrow({ where: { id: to } }))
        .status,
    ).toBe('OCCUPIED');
    expect(await db.tableAllocation.count({ where: { sessionId: s.id } })).toBe(
      2,
    );
    await api()
      .patch(base + '/' + from + '/state')
      .set(auth(staff))
      .send({ status: 'AVAILABLE' })
      .expect(409);
    await db.restaurantTable.update({
      where: { id: from },
      data: { cleaningUntil: new Date(Date.now() - 1000) },
    });
    await api()
      .patch(base + '/' + from + '/state')
      .set(auth(staff))
      .send({ status: 'AVAILABLE' })
      .expect(200);
    expect(
      (await db.serviceSession.findUniqueOrThrow({ where: { id: s.id } }))
        .status,
    ).toBe('OPEN');
    expect(
      await db.tableAllocation.count({
        where: { tableId: to, sessionId: s.id, releasedAt: null },
      }),
    ).toBe(1);
  });
  it('rejects transfer to insufficient capacity and occupied destinations without losing the source', async () => {
    const from = await table(),
      to = await table();
    await api()
      .post(base + '/' + from + '/walk-in')
      .set(auth(staff))
      .send(walk())
      .expect(201);
    const tiny = await db.tableType.create({
      data: {
        restaurantId: r,
        name: 'Tiny ' + randomUUID(),
        capacity: 1,
        stoveType: 'NONE',
        stoveCount: 0,
      },
    });
    await db.restaurantTable.update({
      where: { id: to },
      data: { tableTypeId: tiny.id },
    });
    await api()
      .post(base + '/' + from + '/move')
      .set(auth(staff))
      .send({ targetTableId: to })
      .expect(409);
    expect(
      (await db.restaurantTable.findUniqueOrThrow({ where: { id: from } }))
        .status,
    ).toBe('OCCUPIED');
  });
  it('requires a valid package for buffet and retains price snapshot', async () => {
    const id = await table();
    await api()
      .post(base + '/' + id + '/walk-in')
      .set(auth(staff))
      .send({ ...walk(), diningMode: 'BUFFET' })
      .expect(400);
    const p = await db.buffetPackage.create({
      data: {
        restaurantId: r,
        code: randomUUID(),
        name: 'Buffet test',
        price: 409000,
        isAvailable: true,
      },
    });
    const s = json<{ id: string }>(
      await api()
        .post(base + '/' + id + '/walk-in')
        .set(auth(staff))
        .send({ ...walk(), diningMode: 'BUFFET', buffetPackageId: p.id })
        .expect(201),
    );
    await db.buffetPackage.update({
      where: { id: p.id },
      data: { price: 509000 },
    });
    expect(
      (await db.serviceSession.findUniqueOrThrow({ where: { id: s.id } }))
        .packageSnapshot,
    ).toMatchObject({ price: 409000 });
    const food = await db.dippingItem.create({
      data: {
        restaurantId: r,
        name: randomUUID(),
        category: 'MEAT',
        price: 82000,
      },
    });
    const dto = { sessionId: s.id, itemId: food.id, quantity: 1 };
    const order = (expectedPrice: number) =>
      api()
        .post(base + '/' + id + '/orders')
        .set(auth())
        .send({ ...dto, expectedPrice });
    expect((await order(82000).expect(201)).body).toMatchObject({
      items: [{ chargeType: 'BUFFET_EXTRA', unitPrice: 82000 }],
    });
    await db.buffetPackageItem.create({
      data: { itemId: food.id, packageId: p.id },
    });
    expect((await order(0).expect(201)).body).toMatchObject({
      items: [{ chargeType: 'BUFFET_INCLUDED', unitPrice: 0 }],
    });
    await db.buffetPackage.update({
      where: { id: p.id },
      data: { isAvailable: false },
    });
  });
  it('blocks unpaid close, permits empty cancellation, and persists cleaning', async () => {
    const id = await table();
    const s = json<{ id: string }>(
      await api()
        .post(base + '/' + id + '/walk-in')
        .set(auth(staff))
        .send(walk())
        .expect(201),
    );
    await api()
      .post(base + '/' + id + '/finish')
      .set(auth(staff))
      .send({ action: 'CLOSE', reason: 'Test close' })
      .expect(409);
    await api()
      .post(base + '/' + id + '/finish')
      .set(auth(staff))
      .send({ action: 'CANCEL_EMPTY' })
      .expect(201);
    expect(
      (await db.serviceSession.findUniqueOrThrow({ where: { id: s.id } }))
        .status,
    ).toBe('CANCELLED');
    expect(
      (await db.restaurantTable.findUniqueOrThrow({ where: { id } })).status,
    ).toBe('CLEANING');
  });
  it('persists table/type/area edits and deactivation without deleting history', async () => {
    const zone = json<{ id: string }>(
      await api()
        .post(base + '/areas')
        .set(auth())
        .send({ name: 'Lifecycle ' + randomUUID(), isActive: true })
        .expect(201),
    );
    const kind = json<{ id: string }>(
      await api()
        .post(base + '/types')
        .set(auth())
        .send(typeDto())
        .expect(201),
    );
    const original = {
      name: 'Lifecycle table ' + randomUUID(),
      isActive: true,
      areaId: zone.id,
      tableTypeId: kind.id,
    };
    const t = json<{ id: string }>(
      await api().post(base).set(auth()).send(original).expect(201),
    );
    const changed = {
      ...typeDto(),
      capacity: 6,
      stoveType: 'GAS',
      stoveCount: 2,
      hasHood: false,
      surcharge: 50000,
    };
    await api()
      .patch(base + '/types/' + kind.id)
      .set(auth())
      .send(changed)
      .expect(200);
    const zoneName = 'Renamed ' + randomUUID();
    await api()
      .patch(base + '/areas/' + zone.id)
      .set(auth())
      .send({ name: zoneName, isActive: true })
      .expect(200);
    const saved = await db.restaurantTable.findUniqueOrThrow({
      where: { id: t.id },
      include: { tableType: true },
    });
    expect(saved.area).toBe(zoneName);
    expect(saved.tableType).toMatchObject(changed);
    await api()
      .patch(base + '/' + t.id)
      .set(auth(staff))
      .send({ ...original, isActive: false })
      .expect(403);
    await api()
      .patch(base + '/' + t.id)
      .set(auth())
      .send({ ...original, isActive: false })
      .expect(200);
    await api()
      .patch(base + '/types/' + kind.id)
      .set(auth())
      .send({ ...changed, isActive: false })
      .expect(200);
    await api()
      .patch(base + '/areas/' + zone.id)
      .set(auth())
      .send({ name: zoneName, isActive: false })
      .expect(200);
    const response = json<{ tables: { id: string; isActive: boolean }[] }>(
      await api().get(base).set(auth(staff)).expect(200),
    );
    expect(response.tables.find((x) => x.id === t.id)?.isActive).toBe(false);
    await api()
      .patch(base + '/' + t.id)
      .set(auth())
      .send(original)
      .expect(400);
  });
  it('persists employee assignment and rejects inactive staff', async () => {
    const id = await table();
    const s = json<{ id: string }>(
      await api()
        .post(base + '/' + id + '/walk-in')
        .set(auth(staff))
        .send({ ...walk(), assignedEmployeeId: null })
        .expect(201),
    );
    const changes = {
      adultCount: 2,
      childCount: 1,
      freeChildCount: 0,
      assignedEmployeeId: employee,
    };
    await api()
      .patch(base + '/' + id + '/guests')
      .set(auth(staff))
      .send(changes)
      .expect(200);
    expect(
      await db.serviceSession.findUniqueOrThrow({ where: { id: s.id } }),
    ).toMatchObject({ ...changes, guestCount: 3 });
    await db.employeeProfile.update({
      where: { id: employee },
      data: { isActive: false },
    });
    try {
      await api()
        .patch(base + '/' + id + '/guests')
        .set(auth(staff))
        .send(changes)
        .expect(400);
    } finally {
      await db.employeeProfile.update({
        where: { id: employee },
        data: { isActive: true },
      });
    }
  });
  it('retains occupied, cleaning and maintenance state after API restart', async () => {
    const occupied = await table(),
      cleaning = await table(),
      maintenance = await table();
    const s = json<{ id: string }>(
      await api()
        .post(base + '/' + occupied + '/walk-in')
        .set(auth(staff))
        .send(walk())
        .expect(201),
    );
    await api()
      .patch(base + '/' + cleaning + '/state')
      .set(auth(staff))
      .send({ status: 'CLEANING' })
      .expect(200);
    await api()
      .patch(base + '/' + maintenance + '/state')
      .set(auth(staff))
      .send({ status: 'MAINTENANCE' })
      .expect(200);
    await app.close();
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
    const response = json<{
      tables: {
        id: string;
        status: string;
        allocations: {
          session: { id: string; assignedEmployeeId: string } | null;
        }[];
      }[];
    }>(await api().get(base).set(auth(staff)).expect(200));
    expect(response.tables.find((x) => x.id === occupied)?.status).toBe(
      'OCCUPIED',
    );
    expect(
      response.tables
        .find((x) => x.id === occupied)
        ?.allocations.some(
          (a) =>
            a.session?.id === s.id && a.session.assignedEmployeeId === employee,
        ),
    ).toBe(true);
    expect(response.tables.find((x) => x.id === cleaning)?.status).toBe(
      'CLEANING',
    );
    expect(response.tables.find((x) => x.id === maintenance)?.status).toBe(
      'MAINTENANCE',
    );
    await api()
      .post(base + '/' + occupied + '/walk-in')
      .set(auth(staff))
      .send(walk())
      .expect(409);
  });
  it('closes only a fully paid invoice and rejects cancellation with an invoice', async () => {
    const id = await table();
    const s = json<{ id: string }>(
      await api()
        .post(base + '/' + id + '/walk-in')
        .set(auth(staff))
        .send(walk())
        .expect(201),
    );
    const invoice = await db.invoice.create({
      data: {
        sessionId: s.id,
        invoiceNumber: randomUUID(),
        status: 'PAID',
        subtotal: 100000,
        totalAmount: 100000,
        paidAt: new Date(),
      },
    });
    await api()
      .post(base + '/' + id + '/finish')
      .set(auth(staff))
      .send({ action: 'CANCEL_EMPTY', reason: 'Test cancellation' })
      .expect(409);
    await api()
      .post(base + '/' + id + '/finish')
      .set(auth(staff))
      .send({ action: 'CLOSE', reason: 'Test close' })
      .expect(409);
    await db.payment.create({
      data: {
        invoiceId: invoice.id,
        purpose: 'SETTLEMENT',
        method: 'CASH',
        status: 'SUCCEEDED',
        amount: 100000,
        idempotencyKey: randomUUID(),
        paidAt: new Date(),
      },
    });
    await api()
      .post(base + '/' + id + '/finish')
      .set(auth(staff))
      .send({ action: 'CLOSE', reason: 'Paid in full' })
      .expect(201);
    expect(
      (await db.serviceSession.findUniqueOrThrow({ where: { id: s.id } }))
        .status,
    ).toBe('CLOSED');
  });
});
