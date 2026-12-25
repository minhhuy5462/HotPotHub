import { closingTime, duration, endOfMeal } from '../tables/service-window';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  Booking,
  Prisma,
  Restaurant,
  RestaurantSettings,
} from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { TablesService } from '../tables/tables.service';
import {
  AvailabilityQuery,
  ReservationDto,
  BookingActionDto,
  BookingListQuery,
} from './reservations.dto';
type Tx = Prisma.TransactionClient;
const plus = (d: Date, m: number) => new Date(d.getTime() + m * 60000);
const selection = {
  id: true,
  bookingCode: true,
  customerName: true,
  customerPhone: true,
  guestCount: true,
  adultCount: true,
  childCount: true,
  freeChildCount: true,
  bookingAt: true,
  endsAt: true,
  holdUntil: true,
  status: true,
  note: true,
  diningMode: true,
  depositAmount: true,
  depositDueAt: true,
  preorderTotal: true,
  potTypeId: true,
  tableId: true,
  packageSnapshot: true,
  policySnapshot: true,
  cancellationReason: true,
  confirmedAt: true,
  cancelledAt: true,
  createdAt: true,
  table: { select: { id: true, name: true, area: true } },
  potType: { select: { id: true, name: true, compartmentCount: true } },
  broths: {
    select: {
      compartment: true,
      price: true,
      broth: {
        select: { id: true, name: true, allergens: true, isAvailable: true },
      },
    },
  },
  session: {
    select: { id: true, status: true, checkedInAt: true, expectedEndAt: true },
  },
} satisfies Prisma.BookingSelect;
const defaults = {
  diningMinutes: 120,
  cleaningMinutes: 15,
  lateGraceMinutes: 15,
  extendedGraceMinutes: 30,
  minAdvanceMinutes: 60,
  maxAdvanceDays: 30,
  freeCancellationMinutes: 30,
};
function policy(b: Booking) {
  const p = b.policySnapshot;
  const o = p && typeof p === 'object' && !Array.isArray(p) ? p : {};
  return {
    ...defaults,
    ...Object.fromEntries(
      Object.entries(defaults).map(([k, v]) => [
        k,
        typeof o[k] === 'number' ? o[k] : v,
      ]),
    ),
  };
}
function simulationEnabled() {
  return (
    process.env.NODE_ENV === 'development' ||
    (!process.env.NODE_ENV && process.env.npm_lifecycle_event === 'start:dev')
  );
}
function simulated(b: Booking) {
  const p = b.policySnapshot;
  return (
    p &&
    typeof p === 'object' &&
    !Array.isArray(p) &&
    p.simulatedDeposit === true
  );
}
@Injectable()
export class ReservationsService {
  constructor(
    private readonly db: PrismaService,
    private readonly tables: TablesService,
  ) {}
  private timer?: NodeJS.Timeout;
  private running = false;
  onModuleInit() {
    if (!simulationEnabled()) return;
    const sweep = async () => {
      if (this.running) return;
      this.running = true;
      try {
        await this.expireDeposits();
      } catch (error) {
        Logger.error(error, 'DepositExpiry');
      } finally {
        this.running = false;
      }
    };
    void sweep();
    this.timer = setInterval(() => void sweep(), 5000);
    this.timer.unref();
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }
  async expireDeposits() {
    const where: Prisma.BookingWhereInput = {
      status: 'PENDING',
      depositDueAt: { lte: new Date() },
      policySnapshot: { path: ['simulatedDeposit'], equals: true },
      payments: { none: {} },
    };
    if (
      !simulationEnabled() ||
      !(await this.db.booking.findFirst({ where, select: { id: true } }))
    )
      return;
    await this.transaction(async (tx, r) => {
      const expired = await tx.booking.findMany({
        where: { ...where, restaurantId: r.id },
        take: 40,
      });
      for (const b of expired) {
        const reason = 'Quá hạn cọc mô phỏng. Bàn đã được giải phóng.';
        const saved = await tx.booking.update({
          where: { id: b.id },
          data: {
            status: 'CANCELLED',
            cancelledAt: new Date(),
            cancellationReason: reason,
          },
        });
        await this.release(tx, b);
        await this.record(tx, saved, null, 'DEPOSIT_EXPIRED', reason);
      }
    });
  }
  async simulateDeposit(id: string, userId: string) {
    if (!simulationEnabled()) throw new NotFoundException();
    await this.expireDeposits();
    return this.transaction(async (tx, r) => {
      const b = await tx.booking.findFirst({
        where: { id, userId, restaurantId: r.id, payments: { none: {} } },
      });
      if (!b || !simulated(b))
        throw new NotFoundException('Không có đơn cọc mô phỏng.');
      if (
        b.status !== 'PENDING' ||
        (b.depositDueAt && b.depositDueAt <= new Date())
      )
        throw new ConflictException('Đơn đã hết hạn hoặc đã được xử lý.');
      if (b.depositDueAt) {
        const saved = await tx.booking.update({
          where: { id },
          data: {
            depositDueAt: null,
            policySnapshot: {
              ...(b.policySnapshot as Prisma.JsonObject),
              simulatedPaidAt: new Date().toISOString(),
            },
          },
        });
        await this.record(
          tx,
          saved,
          userId,
          'SIMULATED_DEPOSIT',
          'Đã mô phỏng đặt cọc. Đơn chờ nhà hàng xác nhận.',
        );
      }
      return tx.booking.findUniqueOrThrow({ where: { id }, select: selection });
    });
  }
  private async transaction<T>(
    fn: (
      tx: Tx,
      r: Restaurant & { settings: RestaurantSettings | null },
    ) => Promise<T>,
  ) {
    try {
      return await this.db.$transaction(
        async (tx) => {
          const site = await tx.restaurant.findUniqueOrThrow({
            where: { code: 'HOTPOT_HUB' },
          });
          await tx.$queryRaw`SELECT id FROM "Restaurant" WHERE id = ${site.id} FOR UPDATE`;
          const r = await tx.restaurant.findUniqueOrThrow({
            where: { id: site.id },
            include: { settings: true },
          });
          return fn(tx, r);
        },
        { timeout: 15000 },
      );
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError) {
        if (e.code === 'P2025')
          throw new NotFoundException(
            'Không tìm thấy đặt bàn hoặc dữ liệu liên quan.',
          );
        if (['P2002', 'P2003', 'P2004', 'P2010', 'P2034'].includes(e.code))
          throw new ConflictException(
            'Lịch bàn vừa thay đổi hoặc dữ liệu đang được sử dụng. Vui lòng tải lại và chọn bàn khác.',
          );
      }
      throw e;
    }
  }
  private settings(r: Restaurant & { settings: RestaurantSettings | null }) {
    return {
      ...defaults,
      ...(r.settings ?? {}),
      timezone: r.settings?.timezone ?? 'Asia/Ho_Chi_Minh',
    };
  }
  private checkHours(r: Restaurant, at: Date, timezone: string) {
    if (r.status !== 'ACTIVE')
      throw new ConflictException('Nhà hàng đang ngừng hoạt động/bảo trì.');
    const close = closingTime(r, at, timezone);
    if (!close)
      throw new BadRequestException(
        'Chọn giờ đến trong giờ mở cửa ' +
          r.openTime +
          '–' +
          r.closeTime +
          ' (' +
          timezone +
          ').',
      );
    return close;
  }
  private range(
    r: Restaurant & { settings: RestaurantSettings | null },
    at: Date,
    requested?: number,
  ) {
    const s = this.settings(r),
      now = new Date();
    if (
      at < plus(now, s.minAdvanceMinutes) ||
      at > plus(now, s.maxAdvanceDays * 1440)
    )
      throw new BadRequestException(
        `Đặt trước ít nhất ${s.minAdvanceMinutes} phút, tối đa ${s.maxAdvanceDays} ngày.`,
      );
    const close = this.checkHours(r, at, s.timezone);
    s.diningMinutes = duration(requested, s.diningMinutes);
    const end = endOfMeal(at, s.diningMinutes, close);
    return { end, slotEnd: plus(end, s.cleaningMinutes), s, close };
  }
  private async closure(tx: Tx, r: string, start: Date, end: Date) {
    if (
      await tx.restaurantClosure.findFirst({
        where: {
          restaurantId: r,
          startsAt: { lt: end },
          endsAt: { gt: start },
        },
      })
    )
      throw new ConflictException(
        'Nhà hàng có lịch nghỉ trong khoảng đã chọn.',
      );
  }
  private async available(
    tx: Tx,
    r: string,
    at: Date,
    end: Date,
    guests: number,
    areaId?: string,
    excludeBooking?: string,
  ) {
    const now = new Date();
    const rows = await tx.restaurantTable.findMany({
      where: {
        restaurantId: r,
        isActive: true,
        areaId: areaId || undefined,
        zone: { isActive: true },
        tableType: { isActive: true, capacity: { gte: guests } },
        status: { not: 'MAINTENANCE' },
      },
      include: {
        tableType: true,
        allocations: {
          where: {
            releasedAt: null,
            ...(excludeBooking
              ? {
                  OR: [
                    { bookingId: null },
                    { bookingId: { not: excludeBooking } },
                  ],
                }
              : {}),
          },
          include: { session: { select: { status: true } } },
        },
      },
      orderBy: [{ name: 'asc' }],
    });
    return rows
      .filter((t) => {
        if (t.status === 'RESERVED' && !t.allocations.length && !excludeBooking)
          return false;
        if (
          t.status === 'CLEANING' &&
          (!t.cleaningUntil || t.cleaningUntil > at)
        )
          return false;
        if (t.status === 'OCCUPIED' && !t.allocations.length) return false;
        return !t.allocations.some(
          (a) =>
            (a.startsAt < end && a.endsAt > at) ||
            (t.status === 'OCCUPIED' &&
              a.session &&
              ['OPEN', 'CHECKOUT'].includes(a.session.status) &&
              a.endsAt <= now),
        );
      })
      .map((t) => ({
        id: t.id,
        name: t.name,
        areaId: t.areaId,
        area: t.area,
        capacity: t.tableType.capacity,
        stoveType: t.tableType.stoveType,
        stoveCount: t.tableType.stoveCount,
        hasHood: t.tableType.hasHood,
        surcharge: t.tableType.surcharge,
      }));
  }
  async options() {
    const r = await this.db.restaurant.findUniqueOrThrow({
      where: { code: 'HOTPOT_HUB' },
      include: { settings: true },
    });
    const [areas, packages, pots, broths] = await Promise.all([
      this.db.tableArea.findMany({
        where: { restaurantId: r.id, isActive: true },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      this.db.buffetPackage.findMany({
        where: { restaurantId: r.id, isAvailable: true },
        select: { id: true, name: true, price: true, childPricePercent: true },
        orderBy: { price: 'asc' },
      }),
      this.db.potType.findMany({
        where: { restaurantId: r.id, isAvailable: true },
        select: {
          id: true,
          name: true,
          compartmentCount: true,
          surcharge: true,
        },
        orderBy: { compartmentCount: 'asc' },
      }),
      this.db.hotpotBroth.findMany({
        where: { restaurantId: r.id, isAvailable: true },
        select: {
          id: true,
          name: true,
          price: true,
          spicyLevel: true,
          allergens: true,
        },
        orderBy: { name: 'asc' },
      }),
    ]);
    const s = this.settings(r);
    return {
      isDemo: r.isDemo,
      restaurantName: r.name,
      openTime: r.openTime,
      closeTime: r.closeTime,
      timezone: s.timezone,
      serverTime: new Date(),
      simulatedDeposits: simulationEnabled(),
      depositPercent: r.settings?.preorderDepositPercent ?? 30,
      depositMinutes: r.settings?.depositWindowMinutes ?? 15,
      minAdvanceMinutes: s.minAdvanceMinutes,
      maxAdvanceDays: s.maxAdvanceDays,
      diningMinutes: s.diningMinutes,
      areas,
      packages,
      pots,
      broths,
    };
  }
  async availability(q: AvailabilityQuery) {
    await this.expireDeposits();
    return this.transaction(async (tx, r) => {
      const at = new Date(q.at),
        { slotEnd, end } = this.range(r, at, q.diningMinutes);
      await this.closure(tx, r.id, at, slotEnd);
      return {
        bookingAt: at,
        endsAt: end,
        allocationEndsAt: slotEnd,
        tables: await this.available(tx, r.id, at, slotEnd, q.guests, q.areaId),
      };
    });
  }
  private async pot(
    tx: Tx,
    r: string,
    d: {
      potTypeId?: string | null;
      broths: { compartment: number; brothId: string }[];
      diningMode: string;
    },
  ) {
    if (d.diningMode === 'BUFFET' && (d.potTypeId || d.broths.length))
      throw new BadRequestException(
        'Buffet chọn nồi và nước lẩu tại quán, không chọn trước.',
      );
    if (!d.potTypeId) {
      if (d.broths.length)
        throw new BadRequestException(
          'Cần chọn loại nồi trước khi chọn nước lẩu.',
        );
      return {
        pot: null,
        broths: [] as {
          compartment: number;
          brothId: string;
          name: string;
          price: number;
        }[],
      };
    }
    const pot = await tx.potType.findFirst({
      where: { id: d.potTypeId, restaurantId: r, isAvailable: true },
    });
    if (!pot || ![1, 2, 4].includes(pot.compartmentCount))
      throw new BadRequestException('Loại nồi không còn sử dụng.');
    if (
      d.broths.length !== pot.compartmentCount ||
      new Set(d.broths.map((b) => b.compartment)).size !==
        pot.compartmentCount ||
      d.broths.some(
        (b) => b.compartment < 1 || b.compartment > pot.compartmentCount,
      )
    )
      throw new BadRequestException(
        'Chọn đúng một nước lẩu cho mỗi ngăn 1 đến số ngăn của nồi.',
      );
    const rows = await tx.hotpotBroth.findMany({
      where: {
        restaurantId: r,
        id: { in: d.broths.map((b) => b.brothId) },
        isAvailable: true,
      },
    });
    if (d.broths.some((b) => !rows.some((x) => x.id === b.brothId)))
      throw new BadRequestException(
        'Nước lẩu không còn bán. Vui lòng chọn lại.',
      );
    return {
      pot,
      broths: d.broths.map((b) => ({
        ...b,
        name: rows.find((x) => x.id === b.brothId)!.name,
        price: rows.find((x) => x.id === b.brothId)!.price,
      })),
    };
  }
  private async dishes(tx: Tx, restaurantId: string, d: ReservationDto) {
    const choices = d.items ?? [];
    if (!choices.length) return [];
    if (!simulationEnabled())
      throw new BadRequestException(
        'Đặt món trước chỉ mở ở môi trường phát triển.',
      );
    if (d.diningMode !== 'A_LA_CARTE')
      throw new BadRequestException('Buffet không đặt món trước.');
    const ids = choices.map((line) => line.itemId);
    if (new Set(ids).size !== ids.length)
      throw new BadRequestException('Mỗi món chỉ được xuất hiện một lần.');
    const rows = await tx.dippingItem.findMany({
      where: { restaurantId, id: { in: ids }, isAvailable: true },
      select: { id: true, price: true, name: true },
    });
    return choices.map(({ itemId, quantity, expectedPrice }) => {
      const food = rows.find((row) => row.id === itemId);
      if (!food || food.price !== expectedPrice)
        throw new ConflictException(
          'Món đã hết hoặc đổi giá. Vui lòng kiểm tra lại giỏ món.',
        );
      return { itemId, quantity, unitPrice: food.price, name: food.name };
    });
  }
  async create(userId: string, d: ReservationDto) {
    await this.expireDeposits();
    return this.transaction(async (tx, r) => {
      const canonical = {
        bookingAt: new Date(d.bookingAt).toISOString(),
        tableId: d.tableId,
        customerName: d.customerName,
        customerPhone: d.customerPhone,
        adultCount: d.adultCount,
        childCount: d.childCount,
        freeChildCount: d.freeChildCount,
        diningMode: d.diningMode,
        buffetPackageId: d.buffetPackageId ?? null,
        potTypeId: d.potTypeId ?? null,
        broths: [...d.broths].sort((a, b) => a.compartment - b.compartment),
        ...(d.diningMinutes != null ? { diningMinutes: d.diningMinutes } : {}),
        ...(d.items?.length ? { items: d.items } : {}),
        note: d.note ?? '',
      };
      const hash = createHash('sha256')
        .update(JSON.stringify(canonical))
        .digest('hex');
      const retry = await tx.booking.findUnique({
        where: { userId_requestKey: { userId, requestKey: d.requestKey } },
      });
      if (retry) {
        if (retry.requestHash !== hash)
          throw new ConflictException(
            'Mã yêu cầu đã được dùng với nội dung khác. Tải lại để đặt lượt mới.',
          );
        return tx.booking.findUniqueOrThrow({
          where: { id: retry.id },
          select: selection,
        });
      }
      const at = new Date(d.bookingAt),
        { end, slotEnd, s, close } = this.range(r, at, d.diningMinutes),
        guestCount = d.adultCount + d.childCount + d.freeChildCount;
      if (guestCount < 1 || guestCount > 100)
        throw new BadRequestException(
          'Số khách phải từ 1 đến 100, kể cả trẻ miễn phí.',
        );
      await this.closure(tx, r.id, at, slotEnd);
      if (
        !(await this.available(tx, r.id, at, slotEnd, guestCount)).some(
          (t) => t.id === d.tableId,
        )
      )
        throw new ConflictException(
          'Bàn không còn phù hợp/trống. Vui lòng tìm lại bàn.',
        );
      const pack = d.buffetPackageId
        ? await tx.buffetPackage.findFirst({
            where: {
              id: d.buffetPackageId,
              restaurantId: r.id,
              isAvailable: true,
            },
          })
        : null;
      if (d.diningMode === 'BUFFET' ? !pack : !!d.buffetPackageId)
        throw new BadRequestException(
          'Buffet cần chọn một gói đang bán; gọi món không chọn gói.',
        );
      const choice = await this.pot(tx, r.id, d);
      const dishes = await this.dishes(tx, r.id, d);
      const total = dishes.reduce(
        (sum, row) => sum + row.quantity * row.unitPrice,
        0,
      );
      const deposit = Math.ceil(
        (total * (r.settings?.preorderDepositPercent ?? 30)) / 100,
      );
      if (total > 2147483647)
        throw new BadRequestException(
          'Tổng tiền vượt giới hạn. Vui lòng giảm số lượng.',
        );
      const table = await tx.restaurantTable.findUniqueOrThrow({
        where: { id: d.tableId },
        include: { tableType: true },
      });
      const snapshot = {
        diningMinutes: s.diningMinutes,
        cleaningMinutes: s.cleaningMinutes,
        lateGraceMinutes: s.lateGraceMinutes,
        extendedGraceMinutes: s.extendedGraceMinutes,
        freeCancellationMinutes: s.freeCancellationMinutes,
        timezone: s.timezone,
        potBuilderPreferenceOnly: true,
        potName: choice.pot?.name ?? null,
        potSurcharge: choice.pot?.surcharge ?? 0,
        brothPreferences: choice.broths,
        dishChoices: dishes,
        simulatedDeposit: dishes.length > 0,
        tableSurcharge: table.tableType.surcharge,
        surchargePolicy: r.settings?.surchargePolicy ?? null,
      };
      const b = await tx.booking.create({
        data: {
          restaurantId: r.id,
          userId,
          requestKey: d.requestKey,
          requestHash: hash,
          bookingCode: 'HP-' + randomUUID(),
          customerName: d.customerName,
          customerPhone: d.customerPhone,
          guestCount,
          adultCount: d.adultCount,
          childCount: d.childCount,
          freeChildCount: d.freeChildCount,
          diningMode: d.diningMode,
          buffetPackageId: pack?.id,
          packageSnapshot: pack
            ? {
                name: pack.name,
                price: pack.price,
                childPricePercent: pack.childPricePercent,
                freeBelowHeightCm: pack.freeBelowHeightCm,
                childThroughHeightCm: pack.childThroughHeightCm,
              }
            : undefined,
          tableId: d.tableId,
          potTypeId: d.potTypeId,
          bookingAt: at,
          endsAt: end,
          holdUntil: endOfMeal(at, s.lateGraceMinutes, close),
          depositAmount: deposit,
          depositDueAt: deposit
            ? plus(new Date(), r.settings?.depositWindowMinutes ?? 15)
            : null,
          preorderTotal: total,
          items: {
            create: dishes.map(({ itemId, quantity, unitPrice }) => ({
              itemId,
              quantity,
              unitPrice,
            })),
          },
          note: d.note,
          policySnapshot: snapshot,
          broths: {
            create: choice.broths.map((b) => ({
              brothId: b.brothId,
              compartment: b.compartment,
              price: b.price,
            })),
          },
        },
      });
      await tx.tableAllocation.create({
        data: {
          tableId: d.tableId,
          bookingId: b.id,
          startsAt: at,
          endsAt: slotEnd,
        },
      });
      await this.record(
        tx,
        b,
        userId,
        'BOOKING_CREATED',
        deposit
          ? 'Vui lòng hoàn tất cọc mô phỏng trước hạn để giữ bàn.'
          : 'Yêu cầu đặt bàn đã được ghi nhận, đang chờ nhà hàng xác nhận.',
      );
      return tx.booking.findUniqueOrThrow({
        where: { id: b.id },
        select: selection,
      });
    });
  }
  archiveCancelled(id: string, actorId: string) {
    return this.transaction(async (tx, restaurant) => {
      const result = await tx.booking.updateMany({
        where: {
          id,
          restaurantId: restaurant.id,
          status: 'CANCELLED',
          archivedAt: null,
        },
        data: { archivedAt: new Date() },
      });
      if (!result.count)
        throw new ConflictException(
          'Chỉ có thể xóa đơn đã hủy còn trong danh sách.',
        );
      await tx.activityLog.create({
        data: {
          actorId,
          action: 'BOOKING_ARCHIVED',
          entityType: 'Booking',
          entityId: id,
        },
      });
      return { id };
    });
  }
  async list(q: BookingListQuery, userId?: string) {
    await this.expireDeposits();
    const page = q.page ?? 1;
    const r = await this.db.restaurant.findUniqueOrThrow({
      where: { code: 'HOTPOT_HUB' },
    });
    const where = {
      restaurantId: r.id,
      ...(userId ? { userId } : { archivedAt: null }),
      ...(q.status ? { status: q.status } : {}),
    };
    const [items, total] = await this.db.$transaction([
      this.db.booking.findMany({
        where,
        select: selection,
        orderBy: [{ bookingAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * 20,
        take: 20,
      }),
      this.db.booking.count({ where }),
    ]);
    return { items, total, page, pageSize: 20 };
  }
  async detail(id: string, userId?: string) {
    await this.expireDeposits();
    const r = await this.db.restaurant.findUniqueOrThrow({
      where: { code: 'HOTPOT_HUB' },
    });
    const b = await this.db.booking.findFirst({
      where: {
        id,
        restaurantId: r.id,
        ...(userId ? { userId } : { archivedAt: null }),
      },
      select: selection,
    });
    if (!b) throw new NotFoundException('Không tìm thấy đặt bàn.');
    return b;
  }
  private async record(
    tx: Tx,
    b: Booking,
    actorId: string | null,
    action: string,
    message: string,
    reason?: string,
  ) {
    await tx.activityLog.create({
      data: {
        actorId,
        action,
        entityType: 'Booking',
        entityId: b.id,
        reason,
        after: {
          status: b.status,
          holdUntil: b.holdUntil?.toISOString() ?? null,
        },
      },
    });
    if (b.userId)
      await tx.notification.create({
        data: {
          userId: b.userId,
          type: action,
          title: 'Đặt bàn ' + b.bookingCode,
          content: message,
          data: { bookingId: b.id, status: b.status },
        },
      });
  }
  private async noMoney(tx: Tx, b: Booking) {
    if (
      ((b.depositAmount || b.preorderTotal) &&
        !(simulationEnabled() && simulated(b))) ||
      (await tx.payment.count({
        where: { bookingId: b.id, status: { in: ['PENDING', 'SUCCEEDED'] } },
      }))
    )
      throw new ConflictException(
        'Booking có đặt món/cọc cần quy trình thanh toán/hoàn tiền; chưa xử lý bằng thao tác này.',
      );
  }
  private async release(tx: Tx, b: Booking) {
    if (simulated(b))
      await tx.bookingItem.updateMany({
        where: { bookingId: b.id },
        data: { status: 'CANCELLED' },
      });
    await tx.tableAllocation.updateMany({
      where: { bookingId: b.id, releasedAt: null, sessionId: null },
      data: { releasedAt: new Date() },
    });
    if (b.tableId)
      await tx.restaurantTable.updateMany({
        where: { id: b.tableId, status: 'RESERVED' },
        data: { status: 'AVAILABLE' },
      });
  }
  cancel(id: string, userId: string, reason: string) {
    return this.transaction(async (tx, r) => {
      const b = await tx.booking.findFirstOrThrow({
        where: { id, restaurantId: r.id, userId },
      });
      if (b.status === 'CANCELLED')
        return tx.booking.findUniqueOrThrow({
          where: { id },
          select: selection,
        });
      if (!['PENDING', 'CONFIRMED'].includes(b.status))
        throw new ConflictException(
          'Không thể hủy booking đã check-in hoặc kết thúc.',
        );
      await this.noMoney(tx, b);
      const saved = await tx.booking.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
          cancellationReason: reason,
        },
      });
      await this.release(tx, b);
      await this.record(
        tx,
        saved,
        userId,
        'BOOKING_CUSTOMER_CANCEL',
        'Bạn đã hủy đặt bàn. Không phát sinh giao dịch tiền thật.',
        reason,
      );
      return tx.booking.findUniqueOrThrow({ where: { id }, select: selection });
    });
  }
  async action(id: string, actorId: string, d: BookingActionDto) {
    await this.expireDeposits();
    if (d.action === 'COMPLETE') {
      const b = await this.db.booking.findFirst({
        where: { id, restaurant: { code: 'HOTPOT_HUB' } },
      });
      if (!b) throw new NotFoundException('Không tìm thấy đặt bàn.');
      if (b.status === 'COMPLETED') return this.detail(id);
      if (b.status !== 'CHECKED_IN' || !b.tableId)
        throw new ConflictException(
          'Chỉ hoàn tất booking đã check-in và thanh toán.',
        );
      await this.tables.finish(
        b.tableId,
        { action: 'CLOSE', reason: d.reason },
        actorId,
        id,
      );
      return this.detail(id);
    }
    return this.transaction(async (tx, r) => {
      const b = await tx.booking.findFirstOrThrow({
          where: { id, restaurantId: r.id },
          include: { broths: true },
        }),
        now = new Date(),
        p = policy(b);
      if (!['PENDING', 'CONFIRMED'].includes(b.status))
        throw new ConflictException(
          'Trạng thái booking không cho phép thao tác này.',
        );
      let data: Prisma.BookingUpdateInput = {};
      let message = '';
      if (d.action === 'CONFIRM') {
        if (simulated(b) && (!simulationEnabled() || b.depositDueAt))
          throw new ConflictException('Chưa hoàn tất cọc mô phỏng.');
        if (b.status !== 'PENDING')
          throw new ConflictException('Booking đã được xử lý.');
        if (now > (b.holdUntil ?? plus(b.bookingAt, p.lateGraceMinutes)))
          throw new ConflictException(
            'Đã hết hạn giữ bàn. Kiểm tra khách không đến.',
          );
        data = { status: 'CONFIRMED', confirmedAt: now };
        message = 'Nhà hàng đã xác nhận đặt bàn.';
      } else if (['REJECT', 'CANCEL', 'NO_SHOW'].includes(d.action)) {
        if (d.action === 'REJECT' && b.status !== 'PENDING')
          throw new ConflictException(
            'Chỉ từ chối yêu cầu đang chờ; booking đã xác nhận dùng hủy bởi nhà hàng.',
          );
        if (
          d.action === 'NO_SHOW' &&
          now < (b.holdUntil ?? plus(b.bookingAt, p.lateGraceMinutes))
        )
          throw new ConflictException('Chưa hết hạn giữ bàn.');
        await this.noMoney(tx, b);
        data = {
          status:
            d.action === 'NO_SHOW'
              ? 'NO_SHOW'
              : d.action === 'REJECT'
                ? 'REJECTED'
                : 'CANCELLED',
          cancelledAt: now,
          cancellationReason: d.reason,
        };
        await this.release(tx, b);
        message =
          d.action === 'NO_SHOW'
            ? 'Nhân viên đã ghi nhận khách không đến và giải phóng bàn.'
            : 'Nhà hàng đã hủy/từ chối đặt bàn' +
              (d.reason ? ': ' + d.reason : '.');
      } else if (d.action === 'EXTEND') {
        if (b.status !== 'CONFIRMED' || !b.tableId)
          throw new ConflictException('Chỉ gia hạn booking đã xác nhận.');
        const latest = plus(b.bookingAt, p.extendedGraceMinutes);
        if (now >= latest || (b.holdUntil && b.holdUntil >= latest))
          throw new ConflictException(
            'Không thể gia hạn quá giờ hẹn + 30 phút.',
          );
        const close = this.checkHours(r, latest, this.settings(r).timezone);
        const end = plus(
          endOfMeal(latest, p.diningMinutes, close),
          p.cleaningMinutes,
        );
        await this.closure(tx, r.id, b.bookingAt, end);
        if (
          !(
            await this.available(
              tx,
              r.id,
              b.bookingAt,
              end,
              b.guestCount,
              undefined,
              id,
            )
          ).some((t) => t.id === b.tableId)
        )
          throw new ConflictException(
            'Gia hạn sẽ ảnh hưởng lượt đặt/phiên khác.',
          );
        const a = await tx.tableAllocation.findFirst({
          where: {
            bookingId: id,
            tableId: b.tableId,
            releasedAt: null,
            sessionId: null,
          },
        });
        if (!a) throw new ConflictException('Booking thiếu lịch giữ bàn.');
        await tx.tableAllocation.update({
          where: { id: a.id },
          data: { endsAt: end },
        });
        data = { holdUntil: latest };
        message = 'Nhà hàng đã gia hạn giữ bàn đến giờ hẹn + 30 phút.';
      } else if (d.action === 'CHECK_IN') {
        if (b.status !== 'CONFIRMED' || !b.tableId)
          throw new ConflictException(
            'Cần xác nhận booking và bàn trước khi check-in.',
          );
        if (now > (b.holdUntil ?? plus(b.bookingAt, p.lateGraceMinutes)))
          throw new ConflictException(
            'Đã hết hạn giữ bàn. Nếu đủ điều kiện hãy gia hạn trước, nếu không cần đặt lượt mới.',
          );
        await this.noMoney(tx, b);
        const close = this.checkHours(r, now, this.settings(r).timezone);
        const end = endOfMeal(now, p.diningMinutes, close),
          slotEnd = plus(end, p.cleaningMinutes);
        if (end <= b.bookingAt)
          throw new ConflictException('Chưa đến giờ nhận bàn.');
        await this.closure(tx, r.id, now, slotEnd);
        const table = await tx.restaurantTable.findUniqueOrThrow({
          where: { id: b.tableId },
          include: { tableType: true },
        });
        if (
          !['AVAILABLE', 'RESERVED'].includes(table.status) ||
          !(
            await this.available(
              tx,
              r.id,
              now,
              slotEnd,
              b.guestCount,
              undefined,
              id,
            )
          ).some((t) => t.id === b.tableId)
        )
          throw new ConflictException(
            'Bàn chưa sẵn sàng hoặc check-in lúc này trùng lượt tiếp theo.',
          );
        await this.pot(tx, r.id, { ...b, broths: b.broths });
        if (
          b.buffetPackageId &&
          !(await tx.buffetPackage.findFirst({
            where: {
              id: b.buffetPackageId,
              restaurantId: r.id,
              isAvailable: true,
            },
          }))
        )
          throw new ConflictException(
            'Gói buffet không còn phục vụ; cần liên hệ khách xử lý.',
          );
        if (
          d.assignedEmployeeId &&
          !(await tx.employeeProfile.findFirst({
            where: {
              id: d.assignedEmployeeId,
              restaurantId: r.id,
              isActive: true,
              user: {
                status: 'ACTIVE',
                role: { in: ['STAFF', 'OWNER', 'ADMIN'] },
              },
            },
          }))
        )
          throw new BadRequestException('Nhân viên không hợp lệ.');
        const a = await tx.tableAllocation.findFirst({
          where: {
            bookingId: id,
            tableId: b.tableId,
            releasedAt: null,
            sessionId: null,
          },
        });
        if (!a) throw new ConflictException('Booking thiếu lịch giữ bàn.');
        const session = await tx.serviceSession.create({
          data: {
            restaurantId: r.id,
            bookingId: id,
            customerId: b.userId,
            openedById: actorId,
            assignedEmployeeId: d.assignedEmployeeId,
            customerName: b.customerName,
            customerPhone: b.customerPhone,
            guestCount: b.guestCount,
            adultCount: b.adultCount,
            childCount: b.childCount,
            freeChildCount: b.freeChildCount,
            diningMode: b.diningMode,
            buffetPackageId: b.buffetPackageId,
            potTypeId: b.potTypeId,
            checkedInAt: now,
            expectedEndAt: end,
            policySnapshot: b.policySnapshot ?? undefined,
            packageSnapshot: b.packageSnapshot ?? undefined,
          },
        });
        if (b.preorderTotal || simulated(b)) {
          const items = await tx.bookingItem.findMany({
            where: { bookingId: id, status: 'PENDING' },
            include: { item: true },
          });
          const snapshot = b.policySnapshot as Prisma.JsonObject | null;
          const names = snapshot?.dishChoices as
            { itemId: string; name: string }[] | undefined;
          if (items.length)
            await tx.foodOrder.create({
              data: {
                bookingId: id,
                sessionId: session.id,
                orderCode: 'PRE-' + id,
                batchNumber: 1,
                source: 'PREORDER',
                createdById: actorId,
                items: {
                  create: items.map((i) => ({
                    itemId: i.itemId,
                    quantity: i.quantity,
                    unitPrice: i.unitPrice,
                    nameSnapshot:
                      names?.find((n) => n.itemId === i.itemId)?.name ??
                      i.item.name,
                  })),
                },
              },
            });
        }
        await tx.tableAllocation.update({
          where: { id: a.id },
          data: { sessionId: session.id, startsAt: now, endsAt: slotEnd },
        });
        await tx.restaurantTable.update({
          where: { id: b.tableId },
          data: { status: 'OCCUPIED' },
        });
        data = { status: 'CHECKED_IN', endsAt: end };
        message =
          'Khách đã check-in. Xem giờ kết thúc dự kiến trong chi tiết đặt bàn.';
      }
      const saved = await tx.booking.update({ where: { id }, data });
      await this.record(
        tx,
        saved,
        actorId,
        'BOOKING_' + d.action,
        message,
        d.reason,
      );
      return tx.booking.findUniqueOrThrow({ where: { id }, select: selection });
    });
  }
}
