import { describe, it, expect, beforeAll, afterAll, jest } from '@jest/globals';
import { MenuChatController } from '../src/menu/menu-chat.controller';
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { App } from 'supertest/types';
import request from 'supertest';
import { JwtService } from '@nestjs/jwt';
import { Role, FoodCategory } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Menu API, buffet rights and historical prices', () => {
  let app: INestApplication<App>;
  let db: PrismaService;
  let restaurantId: string;
  let admin: string;
  let owner: string;
  let staff: string;
  let customer: string;
  let unverified: string;
  const base = '/api/management/menu';
  const api = () => request(app.getHttpServer());
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const json = <T>(response: request.Response) => response.body as T;
  const food = () => ({
    name: 'Food ' + randomUUID(),
    description: 'Description',
    price: 100000,
    spicyLevel: 2,
    isVegetarian: false,
    allergens: ['sữa'],
    isAvailable: true,
    imageId: null,
    category: 'MEAT' as FoodCategory,
    containsSeafood: false,
    minimumBuffetPrice: 409000,
  });
  const broth = () => ({
    name: 'Broth ' + randomUUID(),
    description: 'Broth description',
    price: 90000,
    spicyLevel: 3,
    isVegetarian: false,
    allergens: ['đậu nành'],
    isAvailable: true,
    imageId: null,
    taste: 'Chua cay',
  });
  const pot = () => ({
    name: 'Pot ' + randomUUID(),
    compartmentCount: 2,
    surcharge: 0,
    isAvailable: true,
  });
  async function actor(role: Role, verified = true) {
    const user = await db.user.create({
      data: {
        email: randomUUID() + '@example.invalid',
        fullName: 'Menu Test',
        passwordHash: 'not-used',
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
  async function createItem(dto = food()) {
    return json<{ id: string }>(
      await api()
        .post(base + '/items')
        .set(auth(owner))
        .send(dto)
        .expect(201),
    ).id;
  }
  beforeAll(async () => {
    if (
      !new URL(process.env.DATABASE_URL!).searchParams
        .get('schema')
        ?.startsWith('hotpothub_verify_')
    )
      throw new Error('Use npm run test:auth only');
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
    const r = await db.restaurant.upsert({
      where: { code: 'HOTPOT_HUB' },
      update: {},
      create: {
        name: 'Menu Demo',
        address: 'Sample address',
        openTime: '10:00',
        closeTime: '22:00',
      },
    });
    restaurantId = r.id;
    for (const price of [409000, 509000, 559000])
      await db.buffetPackage.upsert({
        where: { restaurantId_code: { restaurantId, code: 'BUFFET_' + price } },
        update: {},
        create: {
          restaurantId,
          code: 'BUFFET_' + price,
          name: 'Buffet ' + price,
          price,
        },
      });
    [admin, owner, staff, customer, unverified] = await Promise.all([
      actor('ADMIN'),
      actor('OWNER'),
      actor('STAFF'),
      actor('CUSTOMER'),
      actor('OWNER', false),
    ]);
  });
  afterAll(async () => {
    await app?.close();
  });
  it('responds conversationally without forcing dishes into greetings or thanks', async () => {
    for (const message of ['Chào bạn!', 'Cảm ơn nhé', 'Tư vấn cho mình']) {
      const response = await api()
        .post('/api/menu/chat')
        .send({ message, cart: [], guests: 2 })
        .expect(200);
      expect(response.body).toMatchObject({
        picks: [],
        total: 0,
        reply: expect.any(String),
      });
    }
  });
  it('keeps conversational Gemini replies even when the user asks for non-food suggestions', async () => {
    const controller = app.get(MenuChatController) as unknown as {
      advise: () => Promise<{ indices: number[]; reply: string }>;
    };
    const mock = jest.spyOn(controller, 'advise');
    try {
      for (const [message, reply] of [
        ['Chào bạn!', 'Chào Huy!'],
        ['Gợi ý phim về nấu ăn', 'Bạn thử xem Ratatouille nhé.'],
        ['Không cần gợi ý món, kể chuyện đi', 'Ngày xưa có một chú mèo...'],
      ]) {
        mock.mockResolvedValueOnce({ indices: [], reply });
        const response = await api()
          .post('/api/menu/chat')
          .send({ message, cart: [], guests: 5 })
          .expect(200);
        expect(response.body).toMatchObject({
          source: 'gemini',
          reply,
          picks: [],
          total: 0,
        });
      }
    } finally {
      mock.mockRestore();
    }
  });
  it('does not suggest food for unrelated questions when Gemini is offline', async () => {
    const response = await api()
      .post('/api/menu/chat')
      .send({ message: 'Gợi ý phim tối nay', guests: 5, cart: [] })
      .expect(200);
    expect(response.body).toMatchObject({ picks: [], total: 0 });
  });
  it('suggests only available items within budget and skips cart items', async () => {
    const item = await createItem({
      ...food(),
      name: 'Rau chat ' + randomUUID(),
      price: 12000,
      isVegetarian: true,
      spicyLevel: 0,
      category: 'VEGETABLE',
      allergens: [],
    });
    const ask = (cart: string[]) =>
      api()
        .post('/api/menu/chat')
        .send({ message: 'Rau chat chay dưới 15k', guests: 2, cart });
    const result = json<{ total: number; picks: { id: string }[] }>(
      await ask([]).expect(200),
    );
    expect(result.total).toBeLessThanOrEqual(15000);
    const follow = await api()
      .post('/api/menu/chat')
      .send({
        message: 'Vì sao chọn món đó?',
        guests: 2,
        cart: [],
        previous: ['Rau chat chay dưới 15k'],
        replies: ['Mình gợi ý rau.'],
        lastPicks: [item],
      })
      .expect(200);
    expect(json<{ reply: string }>(follow).reply).toContain('Mình chọn');
    expect(result.picks.some((p) => p.id === item)).toBe(true);
    expect(
      json<{ picks: { id: string }[] }>(
        await ask([item]).expect(200),
      ).picks.some((p) => p.id === item),
    ).toBe(false);
    await db.dippingItem.update({
      where: { id: item },
      data: { isAvailable: false },
    });
    expect(
      json<{ picks: { id: string }[] }>(await ask([]).expect(200)).picks.some(
        (p) => p.id === item,
      ),
    ).toBe(false);
    await api()
      .post('/api/menu/chat')
      .send({ message: ' ', guests: 0, cart: [] })
      .expect(400);
  });
  it('selects shared dishes by budget or explicit count, not guest count', async () => {
    const ids: string[] = [];
    for (const price of [95000, 20000, 20000, 20000, 20000, 20000, 20000]) {
      ids.push(
        await createItem({
          ...food(),
          price,
          name: (price === 95000 ? 'Bò' : 'Gà') + ' ' + randomUUID(),
        }),
      );
    }
    const ask = async (message: string, cart: string[] = []) =>
      json<{ picks: { id: string }[]; total: number }>(
        await api()
          .post('/api/menu/chat')
          .send({ message, guests: 3, cart, cartQuantities: cart.map(() => 2) })
          .expect(200),
      );
    const group = await ask('Gợi ý bò dưới 120k');
    expect((await ask('Gợi ý bò dưới 120.000đ')).total).toBe(group.total);
    expect(group.total).toBeLessThanOrEqual(120000);
    const last = group.picks.map((p) => p.id);
    expect(new Set(last).size).toBe(2);
    expect((await ask('Chọn 4 món')).picks).toHaveLength(4);
    expect(
      (await ask('Gợi ý món ăn cho 3 người ngân sách 1 tr')).picks.length,
    ).toBeGreaterThan(3);
    expect(
      (await ask('Gợi ý món dưới 120k', [ids[1]])).total,
    ).toBeLessThanOrEqual(80000);
    await db.dippingItem.deleteMany({ where: { id: { in: ids } } });
  });
  it('protects management APIs but allows anonymous menu read', async () => {
    await api().get('/api/menu').expect(200);
    await api().get(base).expect(401);
    for (const token of [customer, unverified]) {
      await api().get(base).set(auth(token)).expect(403);
      await api()
        .post(base + '/items')
        .set(auth(token))
        .send(food())
        .expect(403);
    }
    await api().get(base).set(auth(staff)).expect(200);
    for (const resource of ['items', 'broths', 'pots']) {
      await api()
        .post(base + '/' + resource)
        .set(auth(staff))
        .send(food())
        .expect(403);
      await api()
        .patch(base + '/' + resource + '/any-id')
        .set(auth(staff))
        .send({ price: 1 })
        .expect(403);
      await api()
        .delete(base + '/' + resource + '/any-id')
        .set(auth(staff))
        .expect(403);
    }
    await api()
      .patch(base + '/packages/any-id')
      .set(auth(staff))
      .send({})
      .expect(403);
  });
  it('creates and edits food with persisted category/image/allergens; rejects invalid fields', async () => {
    const dto = food();
    const image = await db.mediaAsset.create({
      data: {
        provider: 'LOCAL',
        externalId: randomUUID() + '.webp',
        altText: 'Fixture image',
      },
    });
    const id = await createItem();
    const changed = {
      ...dto,
      name: 'Edited ' + randomUUID(),
      price: 123000,
      category: 'SEAFOOD',
      containsSeafood: true,
      allergens: ['tôm', 'sữa'],
      imageId: image.id,
      spicyLevel: 5,
    };
    await api()
      .patch(base + '/items/' + id)
      .set(auth(admin))
      .send(changed)
      .expect(200);
    expect(await db.dippingItem.findUnique({ where: { id } })).toMatchObject(
      changed,
    );
    const publicData = json<{ items: { id: string; price: number }[] }>(
      await api().get('/api/menu').expect(200),
    );
    expect(publicData.items.find((i) => i.id === id)?.price).toBe(123000);
    await api()
      .post(base + '/items')
      .set(auth(owner))
      .send({ ...dto, price: -1 })
      .expect(400);
    await api()
      .post(base + '/items')
      .set(auth(owner))
      .send({ ...dto, price: 1.5 })
      .expect(400);
    await api()
      .post(base + '/items')
      .set(auth(owner))
      .send({ ...dto, spicyLevel: 6 })
      .expect(400);
    await api()
      .post(base + '/items')
      .set(auth(owner))
      .send({ ...dto, category: 'BAD' })
      .expect(400);
    await api()
      .post(base + '/items')
      .set(auth(owner))
      .send({ ...dto, imageId: randomUUID() })
      .expect(400);
    await api()
      .post(base + '/items')
      .set(auth(owner))
      .send({ ...dto, restaurantId: randomUUID() })
      .expect(400);
    await api()
      .patch(base + '/items/' + randomUUID())
      .set(auth(owner))
      .send(dto)
      .expect(404);
    await api()
      .post(base + '/items')
      .set(auth(owner))
      .send(changed)
      .expect(409);
  });
  it('staff only changes availability; unavailable items disappear publicly but remain in management', async () => {
    const id = await createItem();
    await api()
      .patch(base + '/items/' + id + '/availability')
      .set(auth(staff))
      .send({ isAvailable: false, price: 1 })
      .expect(400);
    await api()
      .patch(base + '/items/' + id + '/availability')
      .set(auth(staff))
      .send({ isAvailable: false })
      .expect(200);
    const publicData = json<{ items: { id: string }[] }>(
      await api().get('/api/menu').expect(200),
    );
    const management = json<{ items: { id: string }[] }>(
      await api().get(base).set(auth(owner)).expect(200),
    );
    expect(publicData.items.some((i) => i.id === id)).toBe(false);
    expect(management.items.some((i) => i.id === id)).toBe(true);
    await api()
      .patch(base + '/items/' + id + '/availability')
      .set(auth(staff))
      .send({ isAvailable: true })
      .expect(200);
  });
  it('supports broth CRUD and staff availability without permitting price changes', async () => {
    const dto = broth();
    const id = json<{ id: string }>(
      await api()
        .post(base + '/broths')
        .set(auth(admin))
        .send(dto)
        .expect(201),
    ).id;
    await api()
      .patch(base + '/broths/' + id)
      .set(auth(owner))
      .send({ ...dto, price: 99000, taste: 'Thanh ngọt', isVegetarian: true })
      .expect(200);
    await api()
      .patch(base + '/broths/' + id + '/availability')
      .set(auth(staff))
      .send({ isAvailable: false })
      .expect(200);
    expect(await db.hotpotBroth.findUnique({ where: { id } })).toMatchObject({
      price: 99000,
      isAvailable: false,
    });
    await api()
      .delete(base + '/broths/' + id)
      .set(auth(owner))
      .expect(200);
    await api()
      .delete(base + '/broths/' + id)
      .set(auth(owner))
      .expect(404);
  });
  it('permits only 1/2/4 compartment pots and retains referenced pots', async () => {
    const dto = pot();
    await api()
      .post(base + '/pots')
      .set(auth(owner))
      .send({ ...dto, compartmentCount: 3 })
      .expect(400);
    for (const compartmentCount of [1, 2, 4]) {
      const id = json<{ id: string }>(
        await api()
          .post(base + '/pots')
          .set(auth(owner))
          .send({ ...dto, name: dto.name + compartmentCount, compartmentCount })
          .expect(201),
      ).id;
      await api()
        .patch(base + '/pots/' + id)
        .set(auth(owner))
        .send({
          ...dto,
          name: dto.name + compartmentCount,
          compartmentCount,
          isAvailable: false,
        })
        .expect(200);
      if (compartmentCount === 4) {
        await db.booking.create({
          data: {
            restaurantId,
            potTypeId: id,
            bookingCode: randomUUID(),
            customerName: 'Test',
            customerPhone: '0901234567',
            guestCount: 1,
            bookingAt: new Date(),
            endsAt: new Date(Date.now() + 7200000),
          },
        });
        await api()
          .delete(base + '/pots/' + id)
          .set(auth(owner))
          .expect(409);
      } else
        await api()
          .delete(base + '/pots/' + id)
          .set(auth(owner))
          .expect(200);
    }
  });
  it('configures fixed-price buffet tiers, prevents premium food in lower tiers and rejects invalid rights', async () => {
    const a = await createItem();
    const b = await createItem({ ...food(), minimumBuffetPrice: 509000 });
    await api()
      .post(base + '/items')
      .set(auth(owner))
      .send({ ...food(), name: 'Tôm hùm ' + randomUUID() })
      .expect(400);
    const c = await createItem({
      ...food(),
      name: 'Cua ' + randomUUID(),
      minimumBuffetPrice: 559000,
    });
    const packs = await db.buffetPackage.findMany({
      where: {
        restaurantId,
        code: { in: ['BUFFET_409000', 'BUFFET_509000', 'BUFFET_559000'] },
      },
      orderBy: { price: 'asc' },
    });
    const common = {
      name: 'Buffet test',
      includesDrinks: null,
      includesBroths: null,
      isAvailable: true,
      itemIds: [a],
      brothIds: [],
    };
    await api()
      .patch(base + '/packages/' + packs[0].id)
      .set(auth(owner))
      .send({ ...common, price: 1 })
      .expect(400);
    await api()
      .patch(base + '/packages/' + packs[0].id)
      .set(auth(owner))
      .send({ ...common, itemIds: [c] })
      .expect(400);
    await api()
      .patch(base + '/packages/' + packs[0].id)
      .set(auth(owner))
      .send({ ...common, itemIds: [randomUUID()] })
      .expect(400);
    await api()
      .patch(base + '/packages/' + packs[0].id)
      .set(auth(owner))
      .send({ ...common, itemIds: [] })
      .expect(400);
    for (let i = 0; i < 3; i++)
      await api()
        .patch(base + '/packages/' + packs[i].id)
        .set(auth(owner))
        .send({
          ...common,
          name: 'Buffet ' + packs[i].price,
          itemIds: [a, b, c].slice(0, i + 1),
        })
        .expect(200);
    await api()
      .patch(base + '/packages/' + packs[1].id)
      .set(auth(owner))
      .send(common)
      .expect(400);
    expect(
      await db.buffetPackageItem.count({ where: { packageId: packs[1].id } }),
    ).toBe(2);
    expect(
      (
        await db.buffetPackage.findMany({
          where: {
            restaurantId,
            code: { in: ['BUFFET_409000', 'BUFFET_509000', 'BUFFET_559000'] },
          },
          orderBy: { price: 'asc' },
        })
      ).map((p) => [p.price, p.childPricePercent]),
    ).toEqual([
      [409000, 60],
      [509000, 60],
      [559000, 60],
    ]);
    await api()
      .delete(base + '/items/' + a)
      .set(auth(owner))
      .expect(409);
    const old = await db.dippingItem.findUniqueOrThrow({ where: { id: a } });
    await api()
      .patch(base + '/items/' + a)
      .set(auth(owner))
      .send({ ...food(), name: old.name, minimumBuffetPrice: 559000 })
      .expect(409);
  });
  it('rejects drinks or included broths unless their inclusion policy is explicitly confirmed', async () => {
    const drink = await createItem({ ...food(), category: 'DRINK' });
    const p = await db.buffetPackage.findFirstOrThrow({
      where: { restaurantId, price: 559000 },
    });
    await api()
      .patch(base + '/packages/' + p.id)
      .set(auth(owner))
      .send({
        name: p.name,
        isAvailable: false,
        includesDrinks: null,
        includesBroths: null,
        itemIds: [drink],
        brothIds: [],
      })
      .expect(400);
  });
  it('preserves BookingItem/FoodOrderItem/InvoiceLine unit prices and snapshots when menu price/name changes', async () => {
    const dto = food();
    const id = await createItem(dto);
    const booking = await db.booking.create({
      data: {
        restaurantId,
        bookingCode: randomUUID(),
        customerName: 'History',
        customerPhone: '0901234567',
        guestCount: 1,
        bookingAt: new Date(),
        endsAt: new Date(Date.now() + 7200000),
      },
    });
    const legacy = await db.bookingItem.create({
      data: {
        bookingId: booking.id,
        itemId: id,
        quantity: 2,
        unitPrice: dto.price,
      },
    });
    const order = await db.foodOrder.create({
      data: {
        orderCode: randomUUID(),
        bookingId: booking.id,
        source: 'PREORDER',
        batchNumber: 1,
      },
    });
    const line = await db.foodOrderItem.create({
      data: {
        orderId: order.id,
        itemId: id,
        nameSnapshot: dto.name,
        quantity: 2,
        unitPrice: dto.price,
      },
    });
    const session = await db.serviceSession.create({
      data: {
        restaurantId,
        customerName: 'History',
        guestCount: 1,
        diningMode: 'A_LA_CARTE',
        expectedEndAt: new Date(Date.now() + 7200000),
      },
    });
    const invoice = await db.invoice.create({
      data: {
        sessionId: session.id,
        invoiceNumber: randomUUID(),
        subtotal: 200000,
        totalAmount: 200000,
      },
    });
    const invoiceLine = await db.invoiceLine.create({
      data: {
        invoiceId: invoice.id,
        orderItemId: line.id,
        type: 'FOOD',
        description: dto.name,
        quantity: 2,
        unitPrice: dto.price,
        lineTotal: 200000,
        snapshot: { price: dto.price, name: dto.name },
      },
    });
    await api()
      .patch(base + '/items/' + id)
      .set(auth(owner))
      .send({ ...dto, name: 'Changed ' + randomUUID(), price: 155000 })
      .expect(200);
    expect(
      (await db.bookingItem.findUniqueOrThrow({ where: { id: legacy.id } }))
        .unitPrice,
    ).toBe(100000);
    expect(
      await db.foodOrderItem.findUniqueOrThrow({ where: { id: line.id } }),
    ).toMatchObject({ unitPrice: 100000, nameSnapshot: dto.name });
    expect(
      await db.invoiceLine.findUniqueOrThrow({ where: { id: invoiceLine.id } }),
    ).toMatchObject({
      unitPrice: 100000,
      lineTotal: 200000,
      description: dto.name,
      snapshot: { price: 100000, name: dto.name },
    });
    await api()
      .delete(base + '/items/' + id)
      .set(auth(owner))
      .expect(409);
    await api()
      .patch(base + '/items/' + id + '/availability')
      .set(auth(staff))
      .send({ isAvailable: false })
      .expect(200);
    expect(
      (await db.dippingItem.findUniqueOrThrow({ where: { id } })).price,
    ).toBe(155000);
  });
  it('deletes unused food and rejects invalid/missing IDs', async () => {
    const id = await createItem();
    await api()
      .delete(base + '/items/' + id)
      .set(auth(admin))
      .expect(200);
    expect(await db.dippingItem.findUnique({ where: { id } })).toBeNull();
    await api()
      .delete(base + '/items/' + id)
      .set(auth(admin))
      .expect(404);
    await api()
      .patch(base + '/items/' + randomUUID() + '/availability')
      .set(auth(staff))
      .send({ isAvailable: true })
      .expect(404);
  });
});
