import { randomBytes } from 'node:crypto';
import {
  FoodCategory,
  PrismaClient,
  Role,
  StoveType,
  UserStatus,
} from '@prisma/client';
import { hash } from 'bcryptjs';
import { seedDevelopmentData } from './seed-development';
import { addMenu } from './seed-menu';
import { seedCustomers } from './seed-customers';

const prisma = new PrismaClient();

async function main() {
  const adminEmail =
    process.env.ADMIN_SEED_EMAIL?.trim().toLowerCase() ?? 'admin@hotpothub.vn';
  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail },
  });

  if (existingAdmin) {
    if (existingAdmin.role !== Role.ADMIN) {
      throw new Error(
        'ADMIN_SEED_EMAIL đã tồn tại nhưng không phải ADMIN; seed không tự nâng quyền.',
      );
    }
  } else {
    const generatedPassword =
      process.env.ADMIN_SEED_PASSWORD ?? randomBytes(18).toString('base64url');
    await prisma.user.create({
      data: {
        fullName: 'Quản trị viên HotpotHub',
        email: adminEmail,
        passwordHash: await hash(generatedPassword, 12),
        role: Role.ADMIN,
        status: UserStatus.ACTIVE,
      },
    });
    console.log('Đã tạo tài khoản admin khởi tạo:');
    console.log(`  Email: ${adminEmail}`);
    console.log(`  Mật khẩu khởi tạo: ${generatedPassword}`);
    console.log('Hãy lưu thông tin này ở nơi an toàn.');
  }

  await seedCustomers(prisma);

  const restaurant = await prisma.restaurant.upsert({
    where: { code: 'HOTPOT_HUB' },
    update: {},
    create: {
      code: 'HOTPOT_HUB',
      name: 'HotpotHub',
      description:
        'Nhà hàng lẩu hiện đại với nồi lẩu nhiều ngăn và thực đơn đa dạng.',
      address: '123 Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
      phone: '02838221234',
      email: 'hello@hotpothub.vn',
      openTime: '10:00',
      closeTime: '22:30',
    },
  });

  await prisma.restaurantSettings.upsert({
    where: { restaurantId: restaurant.id },
    update: {},
    create: { restaurantId: restaurant.id },
  });

  const broths = [
    ['Lẩu Mala Tứ Xuyên', 129000, 5, 'Cay tê đậm đà', false, ['đậu nành']],
    ['Lẩu Thái Tom Yum', 119000, 3, 'Chua cay thơm sả', false, ['hải sản']],
    ['Lẩu Nấm Trường Thọ', 99000, 0, 'Thanh ngọt tự nhiên', true, []],
    ['Lẩu Cà Chua', 99000, 0, 'Chua ngọt dịu nhẹ', true, []],
  ] as const;
  for (const [
    name,
    price,
    spicyLevel,
    taste,
    isVegetarian,
    allergens,
  ] of broths) {
    await prisma.hotpotBroth.upsert({
      where: { restaurantId_name: { restaurantId: restaurant.id, name } },
      update: {},
      create: {
        restaurantId: restaurant.id,
        name,
        price,
        spicyLevel,
        taste,
        isVegetarian,
        allergens: [...allergens],
      },
    });
  }

  const items = [
    ['Bò Mỹ ba chỉ', 89000, FoodCategory.MEAT, false, false, []],
    ['Bò Wagyu', 189000, FoodCategory.MEAT, false, false, []],
    ['Tôm sú', 109000, FoodCategory.SEAFOOD, false, true, ['hải sản']],
    ['Mực ống', 99000, FoodCategory.SEAFOOD, false, true, ['hải sản']],
    ['Nấm kim châm', 39000, FoodCategory.MUSHROOM, true, false, []],
    ['Rau tổng hợp', 49000, FoodCategory.VEGETABLE, true, false, []],
    [
      'Đậu hũ phô mai',
      59000,
      FoodCategory.TOFU,
      true,
      false,
      ['sữa', 'đậu nành'],
    ],
    ['Mì tươi', 29000, FoodCategory.NOODLE, true, false, ['gluten']],
  ] as const;
  for (const [
    name,
    price,
    category,
    isVegetarian,
    containsSeafood,
    allergens,
  ] of items) {
    await prisma.dippingItem.upsert({
      where: { restaurantId_name: { restaurantId: restaurant.id, name } },
      update: {},
      create: {
        restaurantId: restaurant.id,
        name,
        price,
        category,
        isVegetarian,
        containsSeafood,
        allergens: [...allergens],
      },
    });
  }

  await addMenu(prisma, restaurant.id);

  // Only populate newly created packages. Never re-enable or edit a curated package.
  const menu = await prisma.dippingItem.findMany({
    where: { restaurantId: restaurant.id, isAvailable: true },
    select: { id: true, minimumBuffetPrice: true },
  });
  const soups = await prisma.hotpotBroth.findMany({
    where: { restaurantId: restaurant.id, isAvailable: true },
    select: { id: true },
  });
  for (const price of [409000, 509000, 559000]) {
    const key = { restaurantId: restaurant.id, code: 'BUFFET_' + price };
    await prisma.buffetPackage.upsert({
      where: { restaurantId_code: key },
      update: {},
      create: {
        ...key,
        name: 'Buffet ' + price / 1000 + 'K',
        price,
        includesDrinks: true,
        includesBroths: true,
        isAvailable: true,
        items: {
          createMany: {
            data: menu
              .filter((item) => item.minimumBuffetPrice <= price)
              .map(({ id }) => ({ itemId: id })),
          },
        },
        broths: {
          createMany: { data: soups.map(({ id }) => ({ brothId: id })) },
        },
      },
    });
  }

  for (const pot of [
    { name: 'Nồi 1 ngăn', compartmentCount: 1, surcharge: 0 },
    { name: 'Nồi uyên ương 2 ngăn', compartmentCount: 2, surcharge: 30000 },
    { name: 'Nồi tứ vị 4 ngăn', compartmentCount: 4, surcharge: 60000 },
  ]) {
    await prisma.potType.upsert({
      where: {
        restaurantId_name: { restaurantId: restaurant.id, name: pot.name },
      },
      update: {},
      create: { ...pot, restaurantId: restaurant.id },
    });
  }

  const tableTypes = [
    {
      name: 'Bàn đôi',
      capacity: 2,
      stoveType: StoveType.INDUCTION,
      stoveCount: 1,
      hasHood: true,
      surcharge: 0,
    },
    {
      name: 'Bàn tiêu chuẩn',
      capacity: 4,
      stoveType: StoveType.INDUCTION,
      stoveCount: 1,
      hasHood: true,
      surcharge: 0,
    },
    {
      name: 'Bàn nhóm',
      capacity: 6,
      stoveType: StoveType.ELECTRIC,
      stoveCount: 2,
      hasHood: true,
      surcharge: 50000,
    },
    {
      name: 'Phòng VIP',
      capacity: 8,
      stoveType: StoveType.INDUCTION,
      stoveCount: 2,
      hasHood: true,
      surcharge: 200000,
    },
  ];
  const savedTypes = new Map<string, string>();
  for (const type of tableTypes) {
    const saved = await prisma.tableType.upsert({
      where: {
        restaurantId_name: { restaurantId: restaurant.id, name: type.name },
      },
      update: {},
      create: { ...type, restaurantId: restaurant.id },
    });
    savedTypes.set(type.name, saved.id);
  }

  const tables = [
    ['B01', 'Bàn đôi', 'Tầng 1'],
    ['B02', 'Bàn đôi', 'Tầng 1'],
    ['B03', 'Bàn tiêu chuẩn', 'Tầng 1'],
    ['B04', 'Bàn tiêu chuẩn', 'Tầng 1'],
    ['B05', 'Bàn tiêu chuẩn', 'Tầng 2'],
    ['B06', 'Bàn nhóm', 'Tầng 2'],
    ['VIP01', 'Phòng VIP', 'Khu VIP'],
    ['VIP02', 'Phòng VIP', 'Khu VIP'],
  ] as const;
  for (const [name, typeName, area] of tables) {
    const zone = await prisma.tableArea.upsert({
      where: { restaurantId_name: { restaurantId: restaurant.id, name: area } },
      update: {},
      create: { restaurantId: restaurant.id, name: area },
    });
    await prisma.restaurantTable.upsert({
      where: { restaurantId_name: { restaurantId: restaurant.id, name } },
      update: {},
      create: {
        restaurantId: restaurant.id,
        name,
        area,
        areaId: zone.id,
        tableTypeId: savedTypes.get(typeName)!,
      },
    });
  }

  if (process.env.SEED_DEMO_DATA === 'true') {
    if (process.env.NODE_ENV === 'production')
      throw new Error('Không seed giao dịch demo trên production.');
    await seedDevelopmentData(prisma, restaurant.id);
  }
  console.log(
    'Đã seed dữ liệu mẫu HotpotHub thành công (giữ nguyên dữ liệu đã tồn tại).',
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
