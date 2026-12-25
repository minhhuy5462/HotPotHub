const assert = require('node:assert/strict');
module.exports = async function verify(db) {
  let checks = 0;
  async function rejects(label, action, pattern) {
    try {
      await action();
    } catch (error) {
      assert.match(
        String(error.message),
        pattern,
        label + ': ' + error.message,
      );
      checks++;
      return;
    }
    throw new Error('Expected database rejection: ' + label);
  }
  const restaurant = await db.restaurant.create({
    data: {
      code: 'HOTPOT_HUB',
      name: 'Verification only',
      address: 'Test',
      openTime: '10:00',
      closeTime: '22:30',
    },
  });
  const user = await db.user.create({
    data: {
      fullName: 'Test',
      email: 'verify@example.invalid',
      passwordHash: 'not-a-login-hash',
    },
  });
  const type = await db.tableType.create({
    data: {
      restaurantId: restaurant.id,
      name: 'Test',
      capacity: 4,
      stoveType: 'INDUCTION',
    },
  });
  const table = await db.restaurantTable.create({
    data: {
      restaurantId: restaurant.id,
      tableTypeId: type.id,
      name: 'TEST',
      area: 'Test',
    },
  });
  const pack = await db.buffetPackage.create({
    data: {
      restaurantId: restaurant.id,
      code: '409',
      name: '409',
      price: 409000,
    },
  });
  const item = await db.dippingItem.create({
    data: {
      restaurantId: restaurant.id,
      name: 'Food',
      price: 100000,
      category: 'MEAT',
    },
  });
  const image = await db.mediaAsset.create({
    data: { provider: 'test', externalId: 'food-image' },
  });
  await db.dippingItem.update({
    where: { id: item.id },
    data: { imageId: image.id },
  });
  assert.equal(
    (
      await db.dippingItem.findUnique({
        where: { id: item.id },
        include: { image: true },
      })
    ).image.externalId,
    'food-image',
  );
  checks++;
  const booking = await db.booking.create({
    data: {
      restaurantId: restaurant.id,
      userId: user.id,
      tableId: table.id,
      bookingCode: 'TEST-BOOK',
      customerName: 'Test',
      customerPhone: '000',
      guestCount: 2,
      bookingAt: new Date('2030-01-01T11:00:00Z'),
      endsAt: new Date('2030-01-01T13:00:00Z'),
    },
  });
  const allocation = await db.tableAllocation.create({
    data: {
      tableId: table.id,
      bookingId: booking.id,
      startsAt: booking.bookingAt,
      endsAt: new Date('2030-01-01T13:15:00Z'),
    },
  });
  await rejects(
    'overlap including cleaning',
    () =>
      db.tableAllocation.create({
        data: {
          tableId: table.id,
          bookingId: booking.id,
          startsAt: new Date('2030-01-01T13:00:00Z'),
          endsAt: new Date('2030-01-01T14:00:00Z'),
        },
      }),
    /TableAllocation_no_overlap/,
  );
  await db.tableAllocation.create({
    data: {
      tableId: table.id,
      bookingId: booking.id,
      startsAt: new Date('2030-01-01T13:15:00Z'),
      endsAt: new Date('2030-01-01T15:30:00Z'),
    },
  });
  checks++;
  await db.tableAllocation.update({
    where: { id: allocation.id },
    data: { releasedAt: new Date() },
  });
  await db.tableAllocation.create({
    data: {
      tableId: table.id,
      bookingId: booking.id,
      startsAt: booking.bookingAt,
      endsAt: new Date('2030-01-01T13:15:00Z'),
    },
  });
  checks++;
  // Two simultaneous requests: exactly one wins. No check-then-insert race.
  const concurrent = await Promise.allSettled(
    [1, 2].map(() =>
      db.tableAllocation.create({
        data: {
          tableId: table.id,
          bookingId: booking.id,
          startsAt: new Date('2030-01-02T11:00:00Z'),
          endsAt: new Date('2030-01-02T13:15:00Z'),
        },
      }),
    ),
  );
  assert.equal(concurrent.filter((r) => r.status === 'fulfilled').length, 1);
  checks++;
  const buffet = await db.booking.create({
    data: {
      restaurantId: restaurant.id,
      bookingCode: 'BUFFET',
      customerName: 'Test',
      customerPhone: '000',
      guestCount: 2,
      diningMode: 'BUFFET',
      buffetPackageId: pack.id,
      bookingAt: booking.bookingAt,
      endsAt: booking.endsAt,
    },
  });
  await rejects(
    'buffet deposit',
    () =>
      db.booking.update({
        where: { id: buffet.id },
        data: { depositAmount: 1 },
      }),
    /Booking_values/,
  );
  await rejects(
    'buffet preorder',
    () =>
      db.foodOrder.create({
        data: {
          orderCode: 'BAD',
          bookingId: buffet.id,
          source: 'PREORDER',
          batchNumber: 1,
        },
      }),
    /Buffet does not allow preorders/,
  );
  await rejects(
    'legacy buffet preorder',
    () =>
      db.bookingItem.create({
        data: {
          bookingId: buffet.id,
          itemId: item.id,
          quantity: 1,
          unitPrice: 100000,
        },
      }),
    /Buffet does not allow legacy preorders/,
  );
  const session = await db.serviceSession.create({
    data: {
      restaurantId: restaurant.id,
      customerId: user.id,
      customerName: 'Walk-in',
      guestCount: 2,
      diningMode: 'A_LA_CARTE',
      checkedInAt: booking.bookingAt,
      expectedEndAt: booking.endsAt,
    },
  });
  for (const batchNumber of [1, 2]) {
    await db.foodOrder.create({
      data: {
        orderCode: 'ROUND-' + batchNumber,
        sessionId: session.id,
        source: 'AT_TABLE',
        batchNumber,
        items: {
          create: {
            itemId: item.id,
            nameSnapshot: item.name,
            quantity: 1,
            unitPrice: 100000,
          },
        },
      },
    });
  }
  assert.equal(await db.foodOrderItem.count(), 2);
  checks++;
  await rejects(
    'negative quantity',
    () => db.foodOrderItem.updateMany({ data: { quantity: -1 } }),
    /OrderItem_values/,
  );
  const invoice = await db.invoice.create({
    data: {
      invoiceNumber: 'TEST-INVOICE',
      sessionId: session.id,
      subtotal: 200000,
      totalAmount: 200000,
      lines: {
        create: {
          type: 'FOOD',
          description: item.name,
          quantity: 2,
          unitPrice: 100000,
          lineTotal: 200000,
        },
      },
    },
  });
  await rejects(
    'incorrect invoice total',
    () =>
      db.invoice.update({
        where: { id: invoice.id },
        data: { totalAmount: 1 },
      }),
    /Invoice_values/,
  );
  const payment = await db.payment.create({
    data: {
      invoiceId: invoice.id,
      purpose: 'SETTLEMENT',
      method: 'CASH',
      amount: 200000,
      status: 'SUCCEEDED',
      paidAt: new Date(),
      idempotencyKey: 'TEST-PAY',
    },
  });
  await rejects(
    'duplicate payment',
    () =>
      db.payment.create({
        data: {
          invoiceId: invoice.id,
          purpose: 'SETTLEMENT',
          method: 'CASH',
          amount: 200000,
          idempotencyKey: 'TEST-PAY',
        },
      }),
    /Unique constraint/,
  );
  await rejects(
    'captured payment mutation',
    () =>
      db.payment.update({
        where: { id: payment.id },
        data: { amount: 300000 },
      }),
    /Captured payment is immutable/,
  );
  const refunds = await Promise.allSettled(
    [1, 2].map((n) =>
      db.refund.create({
        data: {
          paymentId: payment.id,
          amount: 150000,
          reason: 'Test only',
          idempotencyKey: 'TEST-REFUND-' + n,
        },
      }),
    ),
  );
  assert.equal(refunds.filter((r) => r.status === 'fulfilled').length, 1);
  checks++;
  await rejects(
    'rating out of range',
    () =>
      db.review.create({
        data: { sessionId: session.id, userId: user.id, rating: 6 },
      }),
    /Review_rating/,
  );
  await rejects(
    'history cannot be cascade-deleted',
    () => db.serviceSession.delete({ where: { id: session.id } }),
    /foreign key constraint/i,
  );
  await rejects(
    'second restaurant',
    () =>
      db.restaurant.create({
        data: {
          code: 'ANOTHER',
          name: 'No',
          address: 'No',
          openTime: '10:00',
          closeTime: '22:00',
        },
      }),
    /Restaurant_single_site/,
  );
  console.log('Database assertions passed: ' + checks);
};
