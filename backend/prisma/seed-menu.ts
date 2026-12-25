import { FoodCategory, PrismaClient } from '@prisma/client';

// Development prices in thousands of VND. Review recipes and allergens before publishing.
type Dish = [
  name: string,
  priceK: number,
  description: string,
  allergens?: string[],
  minBuffetK?: 409 | 509 | 559,
  spicyLevel?: number,
];

function group(category: FoodCategory, isVegetarian: boolean, dishes: Dish[]) {
  const containsSeafood = category === 'SEAFOOD';
  return dishes.map(
    ([
      name,
      price,
      description,
      allergens = [],
      tier = 409,
      spicyLevel = 0,
    ]) => ({
      category,
      name,
      description,
      isVegetarian,
      containsSeafood,
      spicyLevel,
      price: price * 1000,
      minimumBuffetPrice: tier * 1000,
      allergens: containsSeafood ? ['hải sản', ...allergens] : allergens,
    }),
  );
}

const menu = [
  ...group('MEAT', false, [
    ['Bò bông tuyết', 159, 'Vân mỡ mảnh, vị béo hợp với lẩu cà chua.', [], 559],
    ['Lõi vai bò Mỹ', 119, 'Lát bò mềm xen đường gân giòn.', [], 509],
    ['Bắp bò hoa', 109, 'Thớ thịt săn, gân xen hình cánh hoa.', [], 509],
    ['Gầu bò', 89, 'Giòn béo, hợp nước lẩu cay tê.'],
    ['Lưỡi bò thái lát', 129, 'Lát mỏng, giòn nhẹ, hợp chấm sốt mè.', [], 509],
    ['Sách bò trắng', 89, 'Bề mặt nhiều nếp, dễ thấm nước lẩu.'],
    [
      'Bò ướp ớt Tứ Xuyên',
      119,
      'Thịt bò ướp ớt khô và tiêu hoa.',
      ['đậu nành'],
      509,
      4,
    ],
    ['Ba chỉ cừu cuộn', 129, 'Vị cừu đặc trưng, hợp lẩu Mala.', [], 509],
    ['Nạc vai heo', 69, 'Thịt mềm, ít mỡ, vị nhẹ.'],
    ['Ba chỉ heo cuộn', 69, 'Nạc mỡ xen kẽ, hợp nhúng cùng cải thảo.'],
    ['Đùi gà lọc xương', 65, 'Miếng gà mềm, hợp lẩu nấm.'],
    ['Bò viên gân', 59, 'Viên bò dai xen gân giòn.', ['đậu nành']],
    ['Viên heo nhân phô mai', 59, 'Nhân phô mai béo tan khi nóng.', ['sữa']],
    [
      'Hoành thánh thịt heo',
      55,
      'Vỏ mỏng bọc thịt băm và hành lá.',
      ['gluten', 'trứng'],
    ],
  ]),
  ...group('SEAFOOD', false, [
    [
      'Tôm trượt thủ công',
      119,
      'Tôm quết dẻo, dùng thìa chia viên thả lẩu.',
      ['tôm'],
      509,
    ],
    [
      'Tôm trượt phủ trứng cá',
      139,
      'Chả tôm mềm xen hạt trứng cá giòn.',
      ['tôm', 'cá'],
      559,
    ],
    ['Cá basa phi lê', 79, 'Thịt cá mềm béo, hợp nước lẩu chua.', ['cá']],
    ['Cá chẽm thái lát', 109, 'Thịt trắng chắc, vị ngọt nhẹ.', ['cá'], 509],
    ['Bạch tuộc baby', 99, 'Râu giòn, hợp lẩu Thái.', ['nhuyễn thể'], 509],
    ['Sò điệp', 129, 'Cồi sò ngọt, hợp nước lẩu thanh.', ['nhuyễn thể'], 509],
    [
      'Nghêu trắng',
      59,
      'Nghêu nguyên vỏ giúp nước lẩu thêm ngọt.',
      ['nhuyễn thể'],
    ],
    ['Cá viên nhân trứng cá', 69, 'Vỏ chả cá dai, nhân trứng cá bùi.', ['cá']],
    [
      'Thanh cua',
      49,
      'Thanh chả cá vị cua, dễ tách sợi.',
      ['cá', 'cua', 'gluten', 'trứng'],
      559,
    ],
    ['Há cảo tôm', 69, 'Lớp vỏ trong bọc tôm băm.', ['tôm', 'gluten']],
    ['Cua biển', 269, 'Cua cắt miếng, hợp nước lẩu chua cay.', ['cua'], 559],
    ['Tôm hùm baby', 329, 'Tôm chẻ đôi, thịt chắc ngọt.', ['tôm'], 559],
  ]),
  ...group('VEGETABLE', true, [
    ['Cải thảo', 29, 'Lá mềm, bẹ ngọt, hợp mọi vị lẩu.'],
    ['Cải thìa', 29, 'Cuống giòn, vị thanh.'],
    ['Tần ô', 29, 'Rau thơm nhẹ, hậu vị hơi đắng.'],
    ['Rau muống', 25, 'Cọng giòn, hợp lẩu Thái.'],
    ['Rau chân vịt', 35, 'Lá mềm, vị dịu, hợp lẩu nấm.'],
    ['Củ sen thái lát', 39, 'Lát sen giòn bùi, cân bằng vị cay.'],
    ['Ngô ngọt', 29, 'Bắp cắt khúc giúp nước lẩu ngọt hơn.'],
    ['Khoai môn', 35, 'Miếng khoai bùi, mềm khi nấu lâu.'],
    ['Măng trúc', 39, 'Măng non giòn, dễ thấm vị.'],
    ['Rong biển thắt nút', 35, 'Dải rong giòn dai, vị mặn nhẹ.'],
  ]),
  ...group('MUSHROOM', true, [
    ['Nấm đùi gà', 39, 'Thân nấm dày, giòn mọng.'],
    ['Nấm hương tươi', 39, 'Mùi thơm đậm, hợp lẩu thanh.'],
    ['Nấm linh chi trắng', 45, 'Nấm nhỏ, vị ngọt nhẹ.'],
    ['Nấm bào ngư', 35, 'Tai nấm mềm, dễ thấm nước dùng.'],
    ['Đĩa nấm tổng hợp', 79, 'Kim châm, đùi gà, nấm hương và bào ngư.'],
  ]),
  ...group('TOFU', true, [
    ['Đậu hũ non', 29, 'Mềm mịn, hợp nước dùng thanh.', ['đậu nành']],
    ['Đậu hũ đông lạnh', 35, 'Ruột xốp hút nước lẩu.', ['đậu nành']],
    [
      'Váng đậu cuộn chiên',
      45,
      'Cuộn giòn, mềm nhanh khi nhúng.',
      ['đậu nành'],
    ],
    ['Tàu hũ ky tươi', 39, 'Lá đậu mềm dai, vị béo nhẹ.', ['đậu nành']],
  ]),
  ...group('NOODLE', true, [
    ['Mì kéo tay', 39, 'Sợi dài dai, hợp dùng cuối bữa.', ['gluten']],
    ['Mì udon', 35, 'Sợi mì dày, mềm dẻo.', ['gluten']],
    ['Miến khoai lang', 29, 'Sợi trong dai, hợp lẩu cay.'],
    ['Bún tươi', 19, 'Sợi nhỏ mềm, hợp lẩu Thái.'],
    ['Bánh gạo Hàn Quốc', 35, 'Bánh gạo dẻo, vị nhẹ.'],
  ]),
  ...group('OTHER', true, [
    ['Quẩy mini', 29, 'Quẩy giòn dùng nhúng lẩu.', ['gluten']],
    [
      'Bánh bao chiên sữa đặc',
      39,
      'Vỏ vàng giòn, dùng kèm sữa đặc.',
      ['gluten', 'sữa'],
    ],
    [
      'Dưa leo sốt tỏi',
      35,
      'Dưa leo mát giòn trộn giấm và tỏi.',
      ['đậu nành', 'mè'],
    ],
  ]),
  ...group('SAUCE', true, [
    ['Sốt mè rang', 15, 'Sốt mè sánh béo hợp thịt bò.', ['mè', 'đậu nành']],
    ['Dầu ớt tỏi', 15, 'Ớt khô và tỏi phi thơm cay.', [], 409, 3],
  ]),
  ...group('DRINK', true, [
    ['Trà ô long', 25, 'Trà thơm, hậu vị thanh.'],
    ['Trà bí đao', 25, 'Vị ngọt dịu, dùng lạnh.'],
    ['Nước mơ chua', 29, 'Mơ chua ngọt dùng kèm lẩu cay.'],
    ['Nước ép dưa hấu', 39, 'Dưa hấu ép tươi dùng với đá.'],
    ['Sữa đậu nành', 25, 'Sữa đậu thơm nhẹ.', ['đậu nành']],
  ]),
  ...group('DESSERT', true, [
    [
      'Thạch băng phấn đường nâu',
      35,
      'Thạch mát với siro đường nâu và lạc rang.',
      ['đậu phộng'],
    ],
    ['Bánh nếp đường đỏ', 45, 'Bánh nếp chiên dẻo phủ bột đậu.', ['đậu nành']],
    ['Chè xoài trân châu', 39, 'Xoài chín, sữa và trân châu nhỏ.', ['sữa']],
    ['Trái cây theo mùa', 49, 'Đĩa trái cây tươi cắt miếng.'],
  ]),
];

export function addMenu(db: PrismaClient, restaurantId: string) {
  return db.dippingItem.createMany({
    data: menu.map((item) => ({ ...item, restaurantId })),
    skipDuplicates: true,
  });
}

if (require.main === module) {
  const db = new PrismaClient();
  db.restaurant
    .findUniqueOrThrow({ where: { code: 'HOTPOT_HUB' } })
    .then(({ id }) => addMenu(db, id))
    .then(({ count }) => console.log('Số món mới:', count))
    .catch((error: unknown) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(() => db.$disconnect());
}
