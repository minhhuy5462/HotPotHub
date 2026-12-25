import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { FoodCategory, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BrothDto, ItemDto, PackageDto, PotDto } from './menu.dto';

type Kind = 'items' | 'broths' | 'pots';
@Injectable()
export class MenuService {
  constructor(private readonly db: PrismaService) {}
  private async restaurant() {
    const r = await this.db.restaurant.findUnique({
      where: { code: 'HOTPOT_HUB' },
    });
    if (!r)
      throw new NotFoundException('Chưa có nhà hàng. Chạy seed nền trước.');
    return r;
  }
  async read(management = false) {
    const r = await this.restaurant();
    const where = {
      restaurantId: r.id,
      ...(management ? {} : { isAvailable: true }),
    };
    const [items, broths, pots, packages] = await Promise.all([
      this.db.dippingItem.findMany({
        where,
        include: { image: { select: { id: true, altText: true } } },
        orderBy: [{ category: 'asc' }, { name: 'asc' }],
      }),
      this.db.hotpotBroth.findMany({
        where,
        include: { image: { select: { id: true, altText: true } } },
        orderBy: { name: 'asc' },
      }),
      this.db.potType.findMany({ where, orderBy: { compartmentCount: 'asc' } }),
      this.db.buffetPackage.findMany({
        where,
        include: {
          items: { select: { itemId: true } },
          broths: { select: { brothId: true } },
        },
        orderBy: { price: 'asc' },
      }),
    ]);
    return {
      isDemo: r.isDemo,
      categories: Object.values(FoodCategory),
      items,
      broths,
      pots,
      packages,
    };
  }
  private async image(imageId?: string | null) {
    if (
      imageId &&
      !(await this.db.mediaAsset.findFirst({
        where: { id: imageId, provider: 'LOCAL' },
      }))
    )
      throw new BadRequestException('Ảnh không tồn tại.');
  }
  private async guarded<T>(work: () => Promise<T>) {
    try {
      return await work();
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error) {
        if (error.code === 'P2002')
          throw new ConflictException('Tên đã tồn tại trong nhà hàng.');
        if (error.code === 'P2003' || error.code === 'P2014')
          throw new ConflictException(
            'Đang được sử dụng trong gói/đơn/bàn. Hãy ngừng bán thay vì xóa.',
          );
        if (error.code === 'P2025')
          throw new NotFoundException('Không tìm thấy dữ liệu.');
      }
      throw error;
    }
  }
  async saveItem(dto: ItemDto, id?: string) {
    const r = await this.restaurant();
    await this.image(dto.imageId);
    if (dto.isVegetarian && dto.containsSeafood)
      throw new BadRequestException(
        'Món có hải sản không thể được đánh dấu là món chay.',
      );
    // Explicit tier data is authoritative; known premium seafood cannot be downgraded by renaming flags.
    const normalized = dto.name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    if (
      /(^|\s)(tom hum|cua)(\s|$)/.test(normalized) &&
      dto.minimumBuffetPrice !== 559000
    )
      throw new BadRequestException(
        'Tôm hùm/cua chỉ thuộc quyền lợi gói 559K.',
      );
    return this.guarded(() =>
      this.db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Restaurant" WHERE id = ${r.id} FOR UPDATE`;
        if (id) {
          const existing = await tx.dippingItem.findFirst({
            where: { id, restaurantId: r.id },
          });
          if (!existing) throw new NotFoundException('Không tìm thấy món.');
          const invalid = await tx.buffetPackageItem.count({
            where: {
              itemId: id,
              package: { price: { lt: dto.minimumBuffetPrice } },
            },
          });
          if (invalid)
            throw new ConflictException(
              'Gỡ món khỏi các gói thấp hơn trước khi nâng gói tối thiểu.',
            );
          if (
            dto.category === 'DRINK' &&
            (await tx.buffetPackageItem.count({
              where: {
                itemId: id,
                package: {
                  OR: [{ includesDrinks: false }, { includesDrinks: null }],
                },
              },
            }))
          )
            throw new ConflictException(
              'Gỡ món khỏi gói chưa bao gồm đồ uống trước khi đổi sang danh mục đồ uống.',
            );
          return tx.dippingItem.update({ where: { id }, data: dto });
        }
        return tx.dippingItem.create({ data: { restaurantId: r.id, ...dto } });
      }),
    );
  }
  async saveBroth(dto: BrothDto, id?: string) {
    const r = await this.restaurant();
    await this.image(dto.imageId);
    return this.guarded(async () => {
      if (id) {
        const result = await this.db.hotpotBroth.updateMany({
          where: { id, restaurantId: r.id },
          data: dto,
        });
        if (!result.count)
          throw new NotFoundException('Không tìm thấy nước lẩu.');
        return { message: 'Đã cập nhật nước lẩu.' };
      }
      return this.db.hotpotBroth.create({
        data: { restaurantId: r.id, ...dto },
      });
    });
  }
  async savePot(dto: PotDto, id?: string) {
    const r = await this.restaurant();
    return this.guarded(async () => {
      if (id) {
        const result = await this.db.potType.updateMany({
          where: { id, restaurantId: r.id },
          data: dto,
        });
        if (!result.count)
          throw new NotFoundException('Không tìm thấy loại nồi.');
        return { message: 'Đã cập nhật loại nồi.' };
      }
      return this.db.potType.create({ data: { restaurantId: r.id, ...dto } });
    });
  }
  async availability(
    kind: 'items' | 'broths',
    id: string,
    isAvailable: boolean,
  ) {
    const r = await this.restaurant();
    const result =
      kind === 'items'
        ? await this.db.dippingItem.updateMany({
            where: { id, restaurantId: r.id },
            data: { isAvailable },
          })
        : await this.db.hotpotBroth.updateMany({
            where: { id, restaurantId: r.id },
            data: { isAvailable },
          });
    if (!result.count)
      throw new NotFoundException('Không tìm thấy món/nước lẩu.');
    return { message: 'Đã cập nhật còn/hết.' };
  }
  async remove(kind: Kind, id: string) {
    const r = await this.restaurant();
    return this.guarded(() =>
      this.db.$transaction(async (tx) => {
        // Lock the referenced row before checking counts, so a concurrent FK insert cannot slip between the check and delete.
        if (kind === 'items')
          await tx.$queryRaw`SELECT id FROM "DippingItem" WHERE id = ${id} AND "restaurantId" = ${r.id} FOR UPDATE`;
        else if (kind === 'broths')
          await tx.$queryRaw`SELECT id FROM "HotpotBroth" WHERE id = ${id} AND "restaurantId" = ${r.id} FOR UPDATE`;
        else
          await tx.$queryRaw`SELECT id FROM "PotType" WHERE id = ${id} AND "restaurantId" = ${r.id} FOR UPDATE`;
        const where = { id, restaurantId: r.id };
        const row =
          kind === 'items'
            ? await tx.dippingItem.findFirst({
                where,
                include: { _count: true },
              })
            : kind === 'broths'
              ? await tx.hotpotBroth.findFirst({
                  where,
                  include: { _count: true },
                })
              : await tx.potType.findFirst({
                  where,
                  include: { _count: true },
                });
        if (!row) throw new NotFoundException('Không tìm thấy dữ liệu.');
        if (Object.values(row._count).some((count) => count > 0))
          throw new ConflictException(
            'Đang được sử dụng trong gói/đơn/bàn. Hãy ngừng bán thay vì xóa.',
          );
        if (kind === 'items') await tx.dippingItem.delete({ where: { id } });
        else if (kind === 'broths')
          await tx.hotpotBroth.delete({ where: { id } });
        else await tx.potType.delete({ where: { id } });
        return { message: 'Đã xóa dữ liệu chưa được sử dụng.' };
      }),
    );
  }
  async savePackage(id: string, dto: PackageDto) {
    const r = await this.restaurant();
    return this.guarded(() =>
      this.db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Restaurant" WHERE id = ${r.id} FOR UPDATE`;
        const pack = await tx.buffetPackage.findFirst({
          where: { id, restaurantId: r.id },
        });
        if (!pack) throw new NotFoundException('Không tìm thấy gói buffet.');
        if (![409000, 509000, 559000].includes(pack.price))
          throw new BadRequestException('Chỉ hỗ trợ ba gói đã chốt.');
        const items = await tx.dippingItem.findMany({
          where: { id: { in: dto.itemIds }, restaurantId: r.id },
        });
        const broths = await tx.hotpotBroth.findMany({
          where: { id: { in: dto.brothIds }, restaurantId: r.id },
        });
        if (
          items.length !== dto.itemIds.length ||
          broths.length !== dto.brothIds.length
        )
          throw new BadRequestException(
            'Có món/nước lẩu không tồn tại trong nhà hàng.',
          );
        if (items.some((item) => item.minimumBuffetPrice > pack.price))
          throw new BadRequestException(
            'Gói này không được chứa món yêu cầu gói cao hơn.',
          );
        if (dto.isAvailable && !dto.itemIds.length)
          throw new BadRequestException('Gói công bố cần ít nhất một món.');
        if (dto.brothIds.length && dto.includesBroths !== true)
          throw new BadRequestException(
            'Chọn nước lẩu trong gói cần xác nhận gói bao gồm nước lẩu.',
          );
        if (
          items.some((item) => item.category === 'DRINK') &&
          dto.includesDrinks !== true
        )
          throw new BadRequestException(
            'Gói có đồ uống cần xác nhận bao gồm đồ uống.',
          );
        const { itemIds, brothIds, ...data } = dto;
        if (dto.isAvailable && dto.includesBroths === true && !broths.length)
          throw new BadRequestException(
            'Gói bao gồm nước lẩu cần chọn ít nhất một nước lẩu.',
          );
        if (
          dto.isAvailable &&
          dto.includesDrinks === true &&
          !items.some((item) => item.category === 'DRINK')
        )
          throw new BadRequestException(
            'Gói bao gồm đồ uống cần chọn ít nhất một đồ uống.',
          );
        await tx.buffetPackageItem.deleteMany({ where: { packageId: id } });
        await tx.buffetPackageBroth.deleteMany({ where: { packageId: id } });
        await tx.buffetPackageItem.createMany({
          data: itemIds.map((itemId) => ({ packageId: id, itemId })),
        });
        await tx.buffetPackageBroth.createMany({
          data: brothIds.map((brothId) => ({ packageId: id, brothId })),
        });
        await tx.buffetPackage.update({ where: { id }, data });
        await this.checkHierarchy(tx, r.id);
        return { message: 'Đã lưu quyền lợi gói; đơn hàng cũ không thay đổi.' };
      }),
    );
  }
  private async checkHierarchy(
    tx: Prisma.TransactionClient,
    restaurantId: string,
  ) {
    const packs = await tx.buffetPackage.findMany({
      where: { restaurantId, isAvailable: true },
      include: { items: true },
      orderBy: { price: 'asc' },
    });
    for (let i = 1; i < packs.length; i++) {
      const low = packs[i - 1];
      const high = packs[i];
      if (high.items.length <= low.items.length)
        throw new BadRequestException(
          'Gói giá cao phải có nhiều loại món hơn gói thấp. Kiểm tra các gói đang công bố.',
        );
    }
  }
}
