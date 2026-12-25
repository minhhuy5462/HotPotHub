import { PrismaClient } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { hash } from 'bcryptjs';

/** Explicit opt-in fixtures. Accounts cannot log in; every transaction is tagged DEMO. */
export async function seedDevelopmentData(
  prisma: PrismaClient,
  restaurantId: string,
) {
  const passwordHash = await hash(randomBytes(24).toString('base64url'), 12);
  await prisma.$transaction(
    async (tx) => {
      const customer = await tx.user.upsert({
        where: { email: 'demo.customer@hotpothub.invalid' },
        update: {},
        create: {
          fullName: 'DEMO Khách hàng',
          email: 'demo.customer@hotpothub.invalid',
          passwordHash,
          status: 'INACTIVE',
        },
      });
      const staff = await tx.user.upsert({
        where: { email: 'demo.staff@hotpothub.invalid' },
        update: {},
        create: {
          fullName: 'DEMO Nhân viên',
          email: 'demo.staff@hotpothub.invalid',
          passwordHash,
          role: 'STAFF',
          status: 'INACTIVE',
        },
      });
      await tx.employeeProfile.upsert({
        where: { userId: staff.id },
        update: {},
        create: {
          userId: staff.id,
          restaurantId,
          employeeCode: 'DEMO-STAFF',
          jobTitle: 'Phục vụ (demo)',
          isActive: false,
        },
      });
      const food = await tx.dippingItem.findFirstOrThrow({
        where: { restaurantId, name: 'Bò Mỹ ba chỉ' },
      });
      const table = await tx.restaurantTable.findFirstOrThrow({
        where: { restaurantId },
      });
      const checkedInAt = new Date('2026-01-01T11:00:00Z');
      const expectedEndAt = new Date('2026-01-01T13:00:00Z');
      const session = await tx.serviceSession.upsert({
        where: { id: 'demo-walkin-session' },
        update: {},
        create: {
          id: 'demo-walkin-session',
          restaurantId,
          customerId: customer.id,
          openedById: staff.id,
          customerName: 'DEMO Khách vãng lai',
          guestCount: 2,
          adultCount: 2,
          childCount: 0,
          freeChildCount: 0,
          diningMode: 'A_LA_CARTE',
          status: 'CLOSED',
          checkedInAt,
          expectedEndAt,
          closedAt: expectedEndAt,
          note: 'DEMO - không phải doanh thu thực',
          policySnapshot: { diningMinutes: 120, cleaningMinutes: 15 },
        },
      });
      await tx.tableAllocation.upsert({
        where: { id: 'demo-allocation' },
        update: {},
        create: {
          id: 'demo-allocation',
          tableId: table.id,
          sessionId: session.id,
          startsAt: checkedInAt,
          endsAt: new Date('2026-01-01T13:15:00Z'),
          releasedAt: new Date('2026-01-01T13:15:00Z'),
        },
      });
      for (const batchNumber of [1, 2]) {
        await tx.foodOrder.upsert({
          where: { orderCode: 'DEMO-ROUND-' + batchNumber },
          update: {},
          create: {
            orderCode: 'DEMO-ROUND-' + batchNumber,
            sessionId: session.id,
            createdById: staff.id,
            source: 'AT_TABLE',
            batchNumber,
            status: 'SERVED',
            submittedAt: checkedInAt,
            items: {
              create: {
                itemId: food.id,
                nameSnapshot: food.name,
                quantity: 1,
                unitPrice: food.price,
                status: 'SERVED',
                servedAt: expectedEndAt,
              },
            },
          },
        });
      }
      const invoice = await tx.invoice.upsert({
        where: { invoiceNumber: 'DEMO-INVOICE' },
        update: {},
        create: {
          invoiceNumber: 'DEMO-INVOICE',
          sessionId: session.id,
          status: 'PAID',
          subtotal: food.price * 2,
          totalAmount: food.price * 2,
          issuedAt: expectedEndAt,
          paidAt: expectedEndAt,
          lines: {
            create: {
              type: 'FOOD',
              description: 'DEMO - ' + food.name,
              quantity: 2,
              unitPrice: food.price,
              lineTotal: food.price * 2,
            },
          },
        },
      });
      await tx.payment.upsert({
        where: { idempotencyKey: 'DEMO-PAYMENT' },
        update: {},
        create: {
          idempotencyKey: 'DEMO-PAYMENT',
          invoiceId: invoice.id,
          receivedById: staff.id,
          purpose: 'SETTLEMENT',
          method: 'CASH',
          status: 'SUCCEEDED',
          paidAt: expectedEndAt,
          amount: invoice.totalAmount,
        },
      });
      await tx.review.upsert({
        where: { sessionId: session.id },
        update: {},
        create: {
          sessionId: session.id,
          userId: customer.id,
          rating: 5,
          comment: 'DEMO đánh giá',
          status: 'PUBLISHED',
        },
      });
      await tx.notification.upsert({
        where: { deduplicationKey: 'DEMO-NOTIFICATION' },
        update: {},
        create: {
          userId: customer.id,
          deduplicationKey: 'DEMO-NOTIFICATION',
          type: 'PAYMENT',
          title: 'DEMO thanh toán',
          content: 'Dữ liệu phát triển, không phải giao dịch thật.',
        },
      });
      await tx.activityLog.upsert({
        where: { id: 'demo-activity' },
        update: {},
        create: {
          id: 'demo-activity',
          actorId: staff.id,
          action: 'DEMO_SESSION_CLOSED',
          entityType: 'ServiceSession',
          entityId: session.id,
        },
      });
      await tx.aiHistory.upsert({
        where: { id: 'demo-ai' },
        update: {},
        create: {
          id: 'demo-ai',
          userId: customer.id,
          type: 'RECOMMENDATION',
          status: 'COMPLETED',
          provider: 'fixture',
          input: { guestCount: 2 },
          output: { itemIds: [food.id], demo: true },
        },
      });
    },
    { timeout: 30000 },
  );
}
