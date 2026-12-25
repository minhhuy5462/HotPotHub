import {
  closingTime,
  duration,
  endOfMeal,
  localMinute,
} from './service-window';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  AreaDto,
  TypeDto,
  TableDto,
  WalkInDto,
  GuestsDto,
  StateDto,
  FinishDto,
  PayTableDto,
  AddDishDto,
  ChangeDishDto,
} from './tables.dto';
type Tx = Prisma.TransactionClient;
const plus = (d: Date, minutes: number) =>
  new Date(d.getTime() + minutes * 60000);
@Injectable()
export class TablesService {
  constructor(private readonly db: PrismaService) {}
  // Serialize table operations for the single restaurant; exclusion constraint also
  // protects against concurrent allocations created by other modules.
  private async transaction<T>(
    fn: (tx: Tx, restaurantId: string) => Promise<T>,
  ) {
    try {
      return await this.db.$transaction(
        async (tx) => {
          const r = await tx.restaurant.findUniqueOrThrow({
            where: { code: 'HOTPOT_HUB' },
          });
          await tx.$queryRaw`SELECT id FROM "Restaurant" WHERE id = ${r.id} FOR UPDATE`;
          return fn(tx, r.id);
        },
        { timeout: 15000 },
      );
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError) {
        if (e.code === 'P2025')
          throw new NotFoundException('Không tìm thấy dữ liệu.');
        if (['P2002', 'P2003', 'P2004', 'P2010', 'P2034'].includes(e.code))
          throw new ConflictException(
            'Dữ liệu đang được sử dụng hoặc lịch bàn bị trùng. Vui lòng tải lại.',
          );
      }
      throw e;
    }
  }
  private getTable(tx: Tx, restaurantId: string, id: string) {
    return tx.restaurantTable.findFirstOrThrow({
      where: { id, restaurantId },
      include: { tableType: true, zone: true },
    });
  }
  private async busy(tx: Tx, tableId: string) {
    return !!(await tx.tableAllocation.findFirst({
      where: {
        tableId,
        releasedAt: null,
        OR: [
          { endsAt: { gt: new Date() } },
          { session: { status: { in: ['OPEN', 'CHECKOUT'] } } },
        ],
      },
    }));
  }
  async invoice(id: string) {
    const invoice = await this.db.invoice.findFirst({
      where: { id, session: { restaurant: { code: 'HOTPOT_HUB' } } },
      select: {
        subtotal: true,
        surchargeAmount: true,
        discountAmount: true,
        totalAmount: true,
        includedTaxAmount: true,
        paidAt: true,
        policySnapshot: true,
        session: {
          select: {
            guestCount: true,
            diningMode: true,
            allocations: {
              orderBy: { startsAt: 'desc' },
              take: 1,
              select: { table: { select: { name: true } } },
            },
          },
        },
        lines: {
          select: {
            description: true,
            quantity: true,
            unitPrice: true,
            lineTotal: true,
          },
          orderBy: { id: 'asc' },
        },
        payments: {
          where: { status: 'SUCCEEDED' },
          select: { purpose: true, method: true, amount: true },
        },
      },
    });
    if (!invoice) throw new NotFoundException('Không tìm thấy hóa đơn.');
    const { policySnapshot, ...detail } = invoice;
    const credit = (policySnapshot as Prisma.JsonObject | null)
      ?.simulatedCredit;
    return {
      ...detail,
      simulatedCredit: typeof credit === 'number' ? credit : 0,
    };
  }
  async billing() {
    const r = await this.db.restaurant.findUniqueOrThrow({
      where: { code: 'HOTPOT_HUB' },
      include: { settings: true },
    });
    const now = new Date();
    const timezone = r.settings?.timezone ?? 'Asia/Ho_Chi_Minh';
    const start = new Date(
      +now -
        localMinute(now, timezone) * 60000 -
        now.getUTCSeconds() * 1000 -
        now.getUTCMilliseconds(),
    );
    const scope = {
      OR: [
        { invoice: { session: { restaurantId: r.id } } },
        { booking: { restaurantId: r.id } },
      ],
    };
    const [receipts, refunds, invoices] = await Promise.all([
      this.db.payment.findMany({
        where: {
          ...scope,
          status: 'SUCCEEDED',
          paidAt: { gte: start, lte: now },
        },
        select: { amount: true, paidAt: true },
      }),
      this.db.refund.findMany({
        where: {
          status: 'SUCCEEDED',
          completedAt: { gte: start, lte: now },
          payment: scope,
        },
        select: { amount: true, completedAt: true },
      }),
      this.db.invoice.findMany({
        where: { session: { restaurantId: r.id } },
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true,
          invoiceNumber: true,
          status: true,
          totalAmount: true,
          createdAt: true,
          session: { select: { customerName: true } },
        },
      }),
    ]);
    const hourly = Array<number>(24).fill(0);
    const hourOf = (at: Date) => Math.floor((+at - +start) / 3600000);
    for (const receipt of receipts) {
      if (receipt.paidAt) hourly[hourOf(receipt.paidAt)] += receipt.amount;
    }
    for (const refund of refunds) {
      if (refund.completedAt) hourly[hourOf(refund.completedAt)] -= refund.amount;
    }
    return {
      hourly,
      currentHour: hourOf(now),
      received: receipts.reduce((sum, row) => sum + row.amount, 0),
      count: receipts.length,
      refunded: refunds.reduce((sum, row) => sum + row.amount, 0),
      invoices,
    };
  }
  async read() {
    const r = await this.db.restaurant.findUniqueOrThrow({
      where: { code: 'HOTPOT_HUB' },
      include: { settings: true },
    });
    const now = new Date();
    const [
      tables,
      areas,
      types,
      employees,
      packages,
      dishes,
      pendingBookings,
      upcoming,
    ] = await Promise.all([
      this.db.restaurantTable.findMany({
        where: { restaurantId: r.id },
        orderBy: { name: 'asc' },
        include: {
          tableType: true,
          zone: true,
          allocations: {
            where: {
              releasedAt: null,
              OR: [
                { endsAt: { gt: now } },
                { session: { status: { in: ['OPEN', 'CHECKOUT'] } } },
              ],
            },
            orderBy: { startsAt: 'asc' },
            include: {
              session: {
                include: {
                  orders: {
                    orderBy: { batchNumber: 'asc' },
                    include: { items: { orderBy: { createdAt: 'asc' } } },
                  },
                  invoice: { select: { status: true, totalAmount: true } },
                  assignedEmployee: {
                    select: {
                      id: true,
                      user: { select: { fullName: true } },
                    },
                  },
                },
              },
              booking: {
                select: {
                  id: true,
                  bookingCode: true,
                  depositAmount: true,
                  customerName: true,
                  bookingAt: true,
                  status: true,
                  guestCount: true,
                },
              },
            },
          },
        },
      }),
      this.db.tableArea.findMany({
        where: { restaurantId: r.id },
        orderBy: { name: 'asc' },
      }),
      this.db.tableType.findMany({
        where: { restaurantId: r.id },
        orderBy: { name: 'asc' },
      }),
      this.db.employeeProfile.findMany({
        where: {
          restaurantId: r.id,
          isActive: true,
          user: {
            status: 'ACTIVE',
            role: { in: ['STAFF', 'OWNER', 'ADMIN'] },
          },
        },
        select: {
          id: true,
          employeeCode: true,
          user: { select: { fullName: true } },
        },
      }),
      this.db.buffetPackage.findMany({
        where: { restaurantId: r.id, isAvailable: true },
        select: { id: true, name: true, price: true },
      }),
      this.db.dippingItem.findMany({
        where: { restaurantId: r.id, isAvailable: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          price: true,
          packageItems: { select: { packageId: true } },
        },
      }),
      this.db.booking.count({
        where: { restaurantId: r.id, status: 'PENDING', depositDueAt: null },
      }),
      this.db.booking.findMany({
        where: {
          restaurantId: r.id,
          status: { in: ['PENDING', 'CONFIRMED'] },
          depositDueAt: null,
          bookingAt: { gte: now, lte: plus(now, 30) },
        },
        orderBy: { bookingAt: 'asc' },
        take: 4,
        select: {
          id: true,
          bookingAt: true,
          customerName: true,
          tableId: true,
          guestCount: true,
          status: true,
        },
      }),
    ]);
    const timezone = r.settings?.timezone ?? 'Asia/Ho_Chi_Minh';
    return {
      pendingBookings,
      upcoming,
      timezone,
      openTime: r.openTime,
      closeTime: r.closeTime,
      closesAt: closingTime(r, now, timezone),
      diningMinutes: r.settings?.diningMinutes ?? 120,
      cleaningMinutes: r.settings?.cleaningMinutes ?? 15,
      dishes,
      isDemo: r.isDemo,
      serverTime: now,
      tables: tables.map((t) => ({
        ...t,
        displayStatus:
          t.status === 'AVAILABLE' &&
          t.allocations.some(
            (a) =>
              a.booking &&
              ['PENDING', 'CONFIRMED'].includes(a.booking.status) &&
              a.startsAt <= now &&
              a.endsAt > now,
          )
            ? 'RESERVED'
            : t.status,
      })),
      areas,
      types,
      employees,
      packages,
    };
  }
  area(d: AreaDto, id?: string) {
    return this.transaction(async (tx, r) => {
      if (!id) return tx.tableArea.create({ data: { ...d, restaurantId: r } });
      await tx.tableArea.findFirstOrThrow({ where: { id, restaurantId: r } });
      if (
        !d.isActive &&
        (await tx.restaurantTable.count({
          where: { areaId: id, isActive: true },
        }))
      )
        throw new ConflictException(
          'Ngừng sử dụng các bàn trong khu vực trước.',
        );
      await tx.restaurantTable.updateMany({
        where: { areaId: id },
        data: { area: d.name },
      });
      return tx.tableArea.update({ where: { id }, data: d });
    });
  }
  type(d: TypeDto, id?: string) {
    return this.transaction(async (tx, r) => {
      if ((d.stoveType === 'NONE') !== (d.stoveCount === 0))
        throw new BadRequestException(
          'Không có bếp phải có số bếp bằng 0; loại bếp khác cần ít nhất 1 bếp.',
        );
      if (!id) return tx.tableType.create({ data: { ...d, restaurantId: r } });
      await tx.tableType.findFirstOrThrow({ where: { id, restaurantId: r } });
      const tables = await tx.restaurantTable.findMany({
        where: { tableTypeId: id },
      });
      if (!d.isActive && tables.some((t) => t.isActive))
        throw new ConflictException('Ngừng sử dụng bàn thuộc loại này trước.');
      for (const t of tables)
        if (t.status !== 'AVAILABLE' || (await this.busy(tx, t.id)))
          throw new ConflictException(
            'Chỉ sửa loại bàn khi các bàn liên quan không phục vụ/giữ lịch.',
          );
      return tx.tableType.update({ where: { id }, data: d });
    });
  }
  table(d: TableDto, id?: string) {
    return this.transaction(async (tx, r) => {
      const zone = await tx.tableArea.findFirstOrThrow({
        where: { id: d.areaId, restaurantId: r },
      });
      const type = await tx.tableType.findFirstOrThrow({
        where: { id: d.tableTypeId, restaurantId: r },
      });
      if (d.isActive && (!zone.isActive || !type.isActive))
        throw new BadRequestException('Khu vực/loại bàn đã ngừng sử dụng.');
      if (id) {
        const t = await this.getTable(tx, r, id);
        if (t.status !== 'AVAILABLE' || (await this.busy(tx, id)))
          throw new ConflictException(
            'Bàn đang hoạt động hoặc có lịch đặt; chưa thể sửa/ngừng sử dụng.',
          );
      }
      const data = { ...d, area: zone.name };
      return id
        ? tx.restaurantTable.update({ where: { id }, data })
        : tx.restaurantTable.create({ data: { ...data, restaurantId: r } });
    });
  }
  private async available(
    tx: Tx,
    r: string,
    id: string,
    start: Date,
    end: Date,
  ) {
    const t = await this.getTable(tx, r, id);
    if (
      !t.isActive ||
      !t.tableType.isActive ||
      !t.zone?.isActive ||
      t.status !== 'AVAILABLE'
    )
      throw new ConflictException('Bàn không sẵn sàng sử dụng.');
    if (
      await tx.tableAllocation.findFirst({
        where: {
          tableId: id,
          releasedAt: null,
          OR: [
            { startsAt: { lt: end }, endsAt: { gt: start } },
            {
              session: { status: { in: ['OPEN', 'CHECKOUT'] } },
              startsAt: { lte: start },
            },
          ],
        },
      })
    )
      throw new ConflictException(
        'Bàn đã có lịch trong thời gian ăn và dọn bàn.',
      );
    return t;
  }
  private async checkGuests(tx: Tx, r: string, d: GuestsDto, capacity: number) {
    const count = d.adultCount + d.childCount + d.freeChildCount;
    if (count < 1 || count > capacity)
      throw new BadRequestException(
        'Số khách phải từ 1 đến sức chứa bàn, kể cả trẻ miễn phí.',
      );
    if (d.assignedEmployeeId) {
      const employee = await tx.employeeProfile.findFirst({
        where: {
          id: d.assignedEmployeeId,
          restaurantId: r,
          isActive: true,
          user: { status: 'ACTIVE', role: { in: ['STAFF', 'OWNER', 'ADMIN'] } },
        },
      });
      if (!employee)
        throw new BadRequestException(
          'Nhân viên phục vụ không hợp lệ/không còn hoạt động.',
        );
    }
    return count;
  }
  open(id: string, d: WalkInDto, actorId: string) {
    return this.transaction(async (tx, r) => {
      const restaurant = await tx.restaurant.findUniqueOrThrow({
        where: { id: r },
      });
      if (restaurant.status !== 'ACTIVE')
        throw new ConflictException('Nhà hàng đang ngừng hoạt động/bảo trì.');
      if (!d.customerName.trim())
        throw new BadRequestException('Tên khách không được để trống.');
      const settings = await tx.restaurantSettings.findUnique({
        where: { restaurantId: r },
      });
      const now = new Date(),
        diningMinutes = duration(
          d.diningMinutes,
          settings?.diningMinutes ?? 120,
        ),
        end = endOfMeal(
          now,
          diningMinutes,
          closingTime(
            restaurant,
            now,
            settings?.timezone ?? 'Asia/Ho_Chi_Minh',
          ),
        ),
        slotEnd = plus(end, settings?.cleaningMinutes ?? 15);
      const table = await this.available(tx, r, id, now, slotEnd);
      const guestCount = await this.checkGuests(
        tx,
        r,
        d,
        table.tableType.capacity,
      );
      if (
        await tx.restaurantClosure.findFirst({
          where: {
            restaurantId: r,
            startsAt: { lt: slotEnd },
            endsAt: { gt: now },
          },
        })
      )
        throw new ConflictException(
          'Nhà hàng có lịch nghỉ trong khoảng phục vụ này.',
        );
      const pack = d.buffetPackageId
        ? await tx.buffetPackage.findFirst({
            where: {
              id: d.buffetPackageId,
              restaurantId: r,
              isAvailable: true,
            },
          })
        : null;
      if (d.diningMode === 'BUFFET' ? !pack : !!d.buffetPackageId)
        throw new BadRequestException(
          'Buffet cần một gói đang bán; gọi món không chọn gói buffet.',
        );
      const session = await tx.serviceSession.create({
        data: {
          restaurantId: r,
          openedById: actorId,
          customerName: d.customerName.trim(),
          customerPhone: d.customerPhone,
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
          guestCount,
          adultCount: d.adultCount,
          childCount: d.childCount,
          freeChildCount: d.freeChildCount,
          assignedEmployeeId: d.assignedEmployeeId,
          checkedInAt: now,
          expectedEndAt: end,
          policySnapshot: {
            diningMinutes,
            cleaningMinutes: settings?.cleaningMinutes ?? 15,
            tableTypeName: table.tableType.name,
            tableSurcharge: table.tableType.surcharge,
            surchargePolicy: settings?.surchargePolicy ?? null,
          },
        },
      });
      await tx.tableAllocation.create({
        data: {
          tableId: id,
          sessionId: session.id,
          startsAt: now,
          endsAt: slotEnd,
        },
      });
      await tx.restaurantTable.update({
        where: { id },
        data: { status: 'OCCUPIED' },
      });
      await tx.activityLog.create({
        data: {
          actorId,
          action: 'TABLE_OPEN',
          entityType: 'ServiceSession',
          entityId: session.id,
          after: { tableId: id, guestCount },
        },
      });
      return session;
    });
  }
  private async current(tx: Tx, r: string, id: string) {
    const table = await this.getTable(tx, r, id);
    if (table.status !== 'OCCUPIED')
      throw new ConflictException('Bàn không đang phục vụ.');
    const allocation = await tx.tableAllocation.findFirst({
      where: {
        tableId: id,
        releasedAt: null,
        session: { restaurantId: r, status: { in: ['OPEN', 'CHECKOUT'] } },
      },
      include: { session: true },
    });
    if (!allocation?.session)
      throw new ConflictException(
        'Bàn thiếu phiên phục vụ hợp lệ; cần kiểm tra dữ liệu.',
      );
    return { table, allocation, session: allocation.session };
  }
  private async orderSession(tx: Tx, r: string, id: string, expected: string) {
    const { session } = await this.current(tx, r, id);
    if (
      session.id !== expected ||
      session.status !== 'OPEN' ||
      (await tx.invoice.count({
        where: { sessionId: session.id, status: { not: 'VOID' } },
      }))
    )
      throw new ConflictException(
        'Phiên đã thay đổi hoặc đã lập hóa đơn. Hãy tải lại sơ đồ.',
      );
    return session;
  }
  addDish(id: string, d: AddDishDto, actorId: string) {
    return this.transaction(async (tx, r) => {
      const session = await this.orderSession(tx, r, id, d.sessionId);
      const dish = await tx.dippingItem.findFirst({
        where: { id: d.itemId, restaurantId: r, isAvailable: true },
        include: { packageItems: true },
      });
      if (!dish) throw new ConflictException('Món không còn bán.');
      const buffet = session.diningMode === 'BUFFET';
      const included =
        buffet &&
        dish.packageItems.some((p) => p.packageId === session.buffetPackageId);
      const unitPrice = included ? 0 : dish.price;
      if (unitPrice !== d.expectedPrice)
        throw new ConflictException('Giá món đã thay đổi. Hãy tải lại sơ đồ.');
      if (unitPrice * d.quantity > 2147483647)
        throw new BadRequestException('Thành tiền vượt giới hạn.');
      const last = await tx.foodOrder.findFirst({
        where: { sessionId: session.id },
        orderBy: { batchNumber: 'desc' },
      });
      const batchNumber = (last?.batchNumber ?? 0) + 1;
      return tx.foodOrder.create({
        data: {
          sessionId: session.id,
          batchNumber,
          orderCode: 'AT-' + session.id + '-' + batchNumber,
          source: 'AT_TABLE',
          createdById: actorId,
          items: {
            create: {
              itemId: dish.id,
              nameSnapshot: dish.name,
              quantity: d.quantity,
              unitPrice,
              chargeType: included
                ? 'BUFFET_INCLUDED'
                : buffet
                  ? 'BUFFET_EXTRA'
                  : 'A_LA_CARTE',
            },
          },
        },
        include: { items: true },
      });
    });
  }
  changeDish(id: string, lineId: string, d: ChangeDishDto, actorId: string) {
    return this.transaction(async (tx, r) => {
      const session = ['PREPARING', 'READY', 'SERVED'].includes(d.action)
        ? (await this.current(tx, r, id)).session
        : await this.orderSession(tx, r, id, d.sessionId);
      if (session.id !== d.sessionId)
        throw new ConflictException('Phiên phục vụ đã thay đổi.');
      const line = await tx.foodOrderItem.findFirstOrThrow({
        where: { id: lineId, order: { sessionId: session.id } },
        include: { order: { select: { source: true } } },
      });
      if (+line.updatedAt !== Date.parse(d.updatedAt))
        throw new ConflictException('Món vừa được cập nhật. Hãy tải lại.');
      const allowed: Record<string, string[]> = {
        PENDING: ['MORE', 'LESS', 'PREPARING', 'CANCELLED'],
        PREPARING: ['READY'],
        READY: ['SERVED'],
      };
      const action = d.action;
      if (
        line.order.source === 'PREORDER' &&
        ['MORE', 'LESS', 'CANCELLED'].includes(action)
      )
        throw new ConflictException('Không thể sửa món đặt trước tại bàn.');
      if (!allowed[line.status]?.includes(action))
        throw new ConflictException('Không thể thay đổi món ở trạng thái này.');
      const quantity =
        line.quantity + (action === 'MORE' ? 1 : action === 'LESS' ? -1 : 0);
      if (
        quantity < 1 ||
        quantity > 99 ||
        quantity * line.unitPrice > 2147483647
      )
        throw new BadRequestException('Số lượng hoặc thành tiền không hợp lệ.');
      if (
        action === 'MORE' &&
        !(await tx.dippingItem.count({
          where: {
            id: line.itemId ?? '',
            restaurantId: r,
            isAvailable: true,
            ...(line.chargeType === 'BUFFET_INCLUDED'
              ? {
                  packageItems: {
                    some: { packageId: session.buffetPackageId ?? '' },
                  },
                }
              : { price: line.unitPrice }),
          },
        }))
      )
        throw new ConflictException(
          'Món hoặc giá đã thay đổi. Hãy gọi đợt mới.',
        );
      const status =
        action === 'MORE' || action === 'LESS' ? line.status : action;
      const now = new Date();
      const saved = await tx.foodOrderItem.update({
        where: { id: lineId },
        data: {
          quantity,
          status,
          preparedAt: status === 'READY' ? now : undefined,
          servedAt: status === 'SERVED' ? now : undefined,
          cancelledAt: status === 'CANCELLED' ? now : undefined,
        },
      });
      const items = await tx.foodOrderItem.findMany({
        where: { orderId: line.orderId, status: { not: 'CANCELLED' } },
      });
      const state =
        (['PENDING', 'PREPARING', 'READY', 'SERVED'] as const).find((st) =>
          items.some((i) => i.status === st),
        ) ?? 'CANCELLED';
      await tx.foodOrder.update({
        where: { id: line.orderId },
        data: {
          status: state,
          completedAt: state === 'SERVED' ? now : undefined,
          cancelledAt: state === 'CANCELLED' ? now : undefined,
        },
      });
      await tx.activityLog.create({
        data: {
          actorId,
          action: 'DISH_' + action,
          entityType: 'FoodOrderItem',
          entityId: lineId,
          after: { quantity, status },
        },
      });
      return saved;
    });
  }
  guests(id: string, d: GuestsDto) {
    return this.transaction(async (tx, r) => {
      const { table, session } = await this.current(tx, r, id);
      if (
        session.status !== 'OPEN' ||
        (await tx.invoice.count({
          where: { sessionId: session.id, status: { in: ['ISSUED', 'PAID'] } },
        }))
      )
        throw new ConflictException(
          'Phiên đã vào thanh toán; không thể đổi số khách.',
        );
      const guestCount = await this.checkGuests(
        tx,
        r,
        d,
        table.tableType.capacity,
      );
      return tx.serviceSession.update({
        where: { id: session.id },
        data: { ...d, guestCount },
      });
    });
  }
  state(id: string, d: StateDto) {
    return this.transaction(async (tx, r) => {
      const t = await this.getTable(tx, r, id);
      if (!t.isActive) throw new ConflictException('Bàn đã ngừng sử dụng.');
      const allowed =
        (t.status === 'AVAILABLE' &&
          ['CLEANING', 'MAINTENANCE'].includes(d.status)) ||
        (['CLEANING', 'MAINTENANCE'].includes(t.status) &&
          d.status === 'AVAILABLE');
      if (!allowed)
        throw new ConflictException(
          'Chuyển trạng thái không hợp lệ. Bàn có khách phải đóng phiên trước.',
        );
      if (t.status === 'CLEANING') {
        if (t.cleaningUntil && t.cleaningUntil > new Date())
          throw new ConflictException('Chưa đủ thời gian dọn bàn 15 phút.');
        // Completed or transferred allocations no longer occupy this cleaned table.
        await tx.tableAllocation.updateMany({
          where: { tableId: id, releasedAt: null, sessionId: { not: null } },
          data: { releasedAt: new Date() },
        });
      }
      if (
        d.status === 'AVAILABLE'
          ? await tx.tableAllocation.count({
              where: {
                tableId: id,
                releasedAt: null,
                session: { status: { in: ['OPEN', 'CHECKOUT'] } },
              },
            })
          : await this.busy(tx, id)
      )
        throw new ConflictException('Bàn còn lịch giữ chỗ/phiên phục vụ.');
      return tx.restaurantTable.update({
        where: { id },
        data: {
          status: d.status,
          cleaningUntil: d.status === 'CLEANING' ? plus(new Date(), 15) : null,
        },
      });
    });
  }
  move(id: string, target: string, actorId: string) {
    return this.transaction(async (tx, r) => {
      if (id === target) throw new BadRequestException('Chọn một bàn khác.');
      const { session, allocation } = await this.current(tx, r, id);
      if (session.status !== 'OPEN')
        throw new ConflictException('Không chuyển bàn khi đang thanh toán.');
      const now = new Date(),
        cleaningEnd = plus(now, 15),
        end = plus(session.expectedEndAt, 15);
      if (end <= cleaningEnd)
        throw new ConflictException(
          'Phiên đã hết thời gian dự kiến; cần xử lý gia hạn trước.',
        );
      const table = await this.available(tx, r, target, now, end);
      if (session.guestCount > table.tableType.capacity)
        throw new ConflictException('Bàn mới không đủ sức chứa.');
      await tx.tableAllocation.update({
        where: { id: allocation.id },
        data: { endsAt: cleaningEnd },
      });
      await tx.tableAllocation.create({
        data: {
          tableId: target,
          sessionId: session.id,
          bookingId: session.bookingId,
          startsAt: now,
          endsAt: end,
        },
      });
      await tx.restaurantTable.update({
        where: { id },
        data: { status: 'CLEANING', cleaningUntil: cleaningEnd },
      });
      await tx.restaurantTable.update({
        where: { id: target },
        data: { status: 'OCCUPIED' },
      });
      if (session.bookingId)
        await tx.booking.update({
          where: { id: session.bookingId },
          data: { tableId: target },
        });
      await tx.activityLog.create({
        data: {
          actorId,
          action: 'TABLE_MOVE',
          entityType: 'ServiceSession',
          entityId: session.id,
          before: { tableId: id },
          after: { tableId: target },
        },
      });
      return { sessionId: session.id, tableId: target };
    });
  }
  pay(id: string, d: PayTableDto, actorId: string) {
    return this.transaction(async (tx, r) => {
      const { session } = await this.current(tx, r, id);
      if (session.id !== d.sessionId)
        throw new ConflictException('Phiên phục vụ đã thay đổi. Hãy tải lại.');
      const existing = await tx.invoice.findUnique({
        where: { sessionId: session.id },
      });
      if (existing?.status === 'PAID') return existing;
      if (existing)
        throw new ConflictException('Bàn đã có hóa đơn cần xử lý riêng.');
      const items = await tx.foodOrderItem.findMany({
        where: {
          order: { sessionId: session.id },
          status: { not: 'CANCELLED' },
        },
      });
      const lines: Prisma.InvoiceLineCreateWithoutInvoiceInput[] = items.map(
        (i) => ({
          type: 'FOOD',
          description: i.nameSnapshot,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
          lineTotal: i.quantity * i.unitPrice,
          orderItem: { connect: { id: i.id } },
        }),
      );
      if (session.diningMode === 'BUFFET') {
        const pack = session.packageSnapshot as Prisma.JsonObject | null;
        if (
          !pack ||
          typeof pack.price !== 'number' ||
          typeof pack.childPricePercent !== 'number' ||
          typeof pack.name !== 'string'
        )
          throw new ConflictException('Thiếu thông tin giá gói buffet.');
        const adults = session.adultCount ?? session.guestCount;
        const children = session.childCount ?? 0;
        if (adults)
          lines.push({
            type: 'BUFFET',
            description: pack.name,
            quantity: adults,
            unitPrice: pack.price,
            lineTotal: pack.price * adults,
          });
        if (children) {
          const price = Math.round((pack.price * pack.childPricePercent) / 100);
          lines.push({
            type: 'BUFFET',
            description: pack.name + ' · Trẻ em',
            quantity: children,
            unitPrice: price,
            lineTotal: children * price,
          });
        }
      }
      if (!lines.length)
        throw new ConflictException('Bàn chưa có món hoặc gói buffet.');
      const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
      let simulatedCredit = 0;
      if (session.bookingId) {
        const booking = await tx.booking.findUniqueOrThrow({
          where: { id: session.bookingId },
          include: {
            payments: { where: { status: { in: ['PENDING', 'SUCCEEDED'] } } },
          },
        });
        if (booking.payments.length)
          throw new ConflictException('Đơn có giao dịch riêng cần đối soát.');
        const policy = booking.policySnapshot as Prisma.JsonObject | null;
        if (policy?.simulatedDeposit === true && policy.simulatedPaidAt)
          simulatedCredit = booking.depositAmount;
      }
      const due = subtotal - simulatedCredit;
      if (subtotal > 2147483647 || due !== d.expectedAmount)
        throw new ConflictException(
          'Số tiền đã thay đổi hoặc vượt giới hạn. Hãy tải lại bàn.',
        );
      const now = new Date();
      const invoice = await tx.invoice.create({
        data: {
          sessionId: session.id,
          invoiceNumber: 'HD-' + session.id,
          status: 'PAID',
          issuedAt: now,
          paidAt: now,
          subtotal,
          totalAmount: subtotal,
          policySnapshot: { simulatedCredit },
          lines: { create: lines },
          ...(due > 0
            ? {
                payments: {
                  create: {
                    purpose: 'SETTLEMENT',
                    method: 'CASH',
                    amount: due,
                    status: 'SUCCEEDED',
                    receivedById: actorId,
                    paidAt: now,
                    idempotencyKey: 'table:' + session.id,
                  },
                },
              }
            : {}),
        },
      });
      await tx.serviceSession.update({
        where: { id: session.id },
        data: { status: 'CHECKOUT' },
      });
      await tx.activityLog.create({
        data: {
          actorId,
          action: 'TABLE_PAID',
          entityType: 'Invoice',
          entityId: invoice.id,
          after: {
            sessionId: session.id,
            tableId: id,
            subtotal,
            simulatedCredit,
            due,
          },
        },
      });
      return invoice;
    });
  }
  finish(
    id: string,
    d: FinishDto,
    actorId: string,
    expectedBookingId?: string,
  ) {
    return this.transaction(async (tx, r) => {
      const { session, allocation } = await this.current(tx, r, id);
      if (expectedBookingId && session.bookingId !== expectedBookingId)
        throw new ConflictException(
          'Booking đã chuyển bàn hoặc phiên đã thay đổi. Vui lòng tải lại.',
        );
      const invoice = await tx.invoice.findUnique({
        where: { sessionId: session.id },
        include: {
          payments: {
            where: { status: 'SUCCEEDED' },
            include: { refunds: true },
          },
        },
      });
      if (d.action === 'CANCEL_EMPTY') {
        if (
          session.bookingId ||
          invoice ||
          (await tx.foodOrder.count({ where: { sessionId: session.id } }))
        )
          throw new ConflictException(
            'Chỉ hủy phiên vãng lai chưa có đơn món/hóa đơn.',
          );
      } else {
        if (
          await tx.foodOrderItem.count({
            where: {
              order: { sessionId: session.id },
              status: { notIn: ['SERVED', 'CANCELLED'] },
            },
          })
        )
          throw new ConflictException(
            'Cần xử lý xong món đang chờ bếp/phục vụ trước khi đóng bàn.',
          );
        const snapshot = invoice?.policySnapshot as Prisma.JsonObject | null;
        const credit =
          typeof snapshot?.simulatedCredit === 'number'
            ? snapshot.simulatedCredit
            : 0;
        const received =
          invoice?.payments.reduce(
            (sum, p) =>
              sum +
              p.amount -
              p.refunds
                .filter((f) =>
                  ['REQUESTED', 'APPROVED', 'PROCESSING', 'SUCCEEDED'].includes(
                    f.status,
                  ),
                )
                .reduce((n, f) => n + f.amount, 0),
            0,
          ) ?? 0;
        if (
          !invoice ||
          invoice.status !== 'PAID' ||
          received + credit < invoice.totalAmount
        )
          throw new ConflictException(
            'Cần hóa đơn đã thanh toán đủ trước khi đóng bàn.',
          );
      }
      const now = new Date(),
        cleaningUntil = plus(now, 15);
      await tx.tableAllocation.update({
        where: { id: allocation.id },
        data: { endsAt: cleaningUntil },
      });
      await tx.serviceSession.update({
        where: { id: session.id },
        data: {
          status: d.action === 'CLOSE' ? 'CLOSED' : 'CANCELLED',
          closedAt: now,
        },
      });
      if (session.bookingId)
        await tx.booking.update({
          where: { id: session.bookingId },
          data: { status: 'COMPLETED' },
        });
      await tx.restaurantTable.update({
        where: { id },
        data: { status: 'CLEANING', cleaningUntil },
      });
      await tx.activityLog.create({
        data: {
          actorId,
          action: d.action === 'CLOSE' ? 'TABLE_CLOSE' : 'TABLE_CANCEL_EMPTY',
          entityType: 'ServiceSession',
          entityId: session.id,
          reason: d.reason,
        },
      });
      return { sessionId: session.id, status: 'CLEANING', cleaningUntil };
    });
  }
}
