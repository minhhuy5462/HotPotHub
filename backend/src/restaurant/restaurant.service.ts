import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { PrismaService } from '../prisma/prisma.service';
import { ClosureDto, ContentDto, RestaurantDto } from './restaurant.dto';

@Injectable()
export class RestaurantService {
  constructor(private readonly db: PrismaService) {}
  private async restaurant() {
    const restaurant = await this.db.restaurant.findUnique({
      where: { code: 'HOTPOT_HUB' },
    });
    if (!restaurant)
      throw new NotFoundException(
        'Chưa có thông tin nhà hàng. Hãy chạy seed nền.',
      );
    return restaurant;
  }
  async read(management = false) {
    const r = await this.restaurant();
    const [closures, content, packages, broths] = await Promise.all([
      this.db.restaurantClosure.findMany({
        where: {
          restaurantId: r.id,
          ...(management ? {} : { endsAt: { gt: new Date() } }),
        },
        orderBy: { startsAt: 'asc' },
        take: 100,
      }),
      this.db.homepageContent.findMany({
        where: {
          restaurantId: r.id,
          ...(management ? {} : { isPublished: true }),
        },
        include: { image: { select: { id: true, altText: true } } },
        orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
        take: 100,
      }),
      this.db.buffetPackage.findMany({
        where: { restaurantId: r.id, isAvailable: true },
        select: { id: true, name: true, price: true, childPricePercent: true },
        orderBy: { price: 'asc' },
      }),
      this.db.hotpotBroth.findMany({
        where: { restaurantId: r.id, isAvailable: true },
        select: { id: true, name: true, description: true, spicyLevel: true },
        take: 12,
      }),
    ]);
    return {
      id: r.id,
      name: r.name,
      description: r.description ?? '',
      address: r.address,
      phone: r.phone ?? '',
      email: r.email ?? '',
      openTime: r.openTime,
      closeTime: r.closeTime,
      policies: r.policies,
      isDemo: r.isDemo,
      updatedAt: r.updatedAt,
      closures,
      content,
      packages,
      broths,
    };
  }
  async update(dto: RestaurantDto) {
    if (dto.openTime === dto.closeTime)
      throw new BadRequestException('Giờ đóng và mở cửa phải khác nhau.');
    const r = await this.restaurant();
    const { updatedAt, ...data } = dto;
    const result = await this.db.restaurant.updateMany({
      where: { id: r.id, updatedAt: new Date(updatedAt) },
      data,
    });
    if (!result.count)
      throw new ConflictException(
        'Thông tin đã thay đổi. Tải lại trước khi lưu.',
      );
    return this.read(true);
  }
  async addClosure(dto: ClosureDto) {
    if (new Date(dto.endsAt) <= new Date(dto.startsAt))
      throw new BadRequestException('Ngày kết thúc phải sau ngày bắt đầu.');
    const r = await this.restaurant();
    return this.db.restaurantClosure.create({
      data: {
        restaurantId: r.id,
        ...dto,
        reason: dto.reason?.trim() || 'Nhà hàng nghỉ',
      },
    });
  }
  async deleteClosure(id: string) {
    const r = await this.restaurant();
    const deleted = await this.db.restaurantClosure.deleteMany({
      where: { id, restaurantId: r.id },
    });
    if (!deleted.count)
      throw new NotFoundException('Không tìm thấy ngày nghỉ.');
    return { message: 'Đã xóa ngày nghỉ.' };
  }
  async saveContent(dto: ContentDto, id?: string) {
    const r = await this.restaurant();
    if (
      dto.imageId &&
      !(await this.db.mediaAsset.findUnique({ where: { id: dto.imageId } }))
    )
      throw new BadRequestException('Ảnh không tồn tại.');
    if (dto.isPublished && dto.kind === 'BANNER' && !dto.imageId)
      throw new BadRequestException('Banner công bố cần có ảnh.');
    if (id) {
      const updated = await this.db.homepageContent.updateMany({
        where: { id, restaurantId: r.id },
        data: dto,
      });
      if (!updated.count)
        throw new NotFoundException('Không tìm thấy nội dung.');
      return { message: 'Đã cập nhật nội dung.' };
    }
    return this.db.homepageContent.create({
      data: { restaurantId: r.id, ...dto },
    });
  }
  async deleteContent(id: string) {
    const r = await this.restaurant();
    const deleted = await this.db.homepageContent.deleteMany({
      where: { id, restaurantId: r.id },
    });
    if (!deleted.count) throw new NotFoundException('Không tìm thấy nội dung.');
    return { message: 'Đã xóa nội dung.' };
  }
  media() {
    return this.db.mediaAsset.findMany({
      where: { provider: 'LOCAL' },
      select: { id: true, altText: true, byteSize: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }
  private filePath(name: string) {
    if (!/^[a-f0-9-]{36}\.webp$/.test(name))
      throw new NotFoundException('Không tìm thấy ảnh.');
    return resolve(
      process.env.UPLOAD_DIR ?? resolve(process.cwd(), 'uploads'),
      name,
    );
  }
  async upload(file?: { buffer: Buffer }) {
    if (!file)
      throw new BadRequestException('Chọn một ảnh JPEG, PNG hoặc WebP.');
    let buffer: Buffer;
    try {
      const input = sharp(file.buffer, {
        limitInputPixels: 25000000,
        failOn: 'warning',
      });
      const metadata = await input.metadata();
      if (
        !['jpeg', 'png', 'webp'].includes(metadata.format ?? '') ||
        (metadata.pages ?? 1) > 1
      )
        throw new Error('Unsupported image');
      buffer = await input
        .rotate()
        .resize({
          width: 2560,
          height: 2560,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp({ quality: 85 })
        .toBuffer();
    } catch {
      throw new BadRequestException(
        'Ảnh không hợp lệ; chỉ nhận JPEG/PNG/WebP tĩnh, tối đa 25 triệu pixel.',
      );
    }
    const filename = randomUUID() + '.webp';
    const path = this.filePath(filename);
    await mkdir(resolve(path, '..'), { recursive: true });
    await writeFile(path, buffer, { flag: 'wx' });
    try {
      return await this.db.mediaAsset.create({
        data: {
          provider: 'LOCAL',
          externalId: filename,
          mimeType: 'image/webp',
          byteSize: buffer.length,
          altText: 'Ảnh nhà hàng',
        },
        select: { id: true, altText: true, byteSize: true },
      });
    } catch (error) {
      await unlink(path).catch(() => undefined);
      throw error;
    }
  }
  async image(id: string) {
    const asset = await this.db.mediaAsset.findFirst({
      where: { id, provider: 'LOCAL' },
    });
    if (!asset) throw new NotFoundException('Không tìm thấy ảnh.');
    try {
      return await readFile(this.filePath(asset.externalId));
    } catch {
      throw new NotFoundException('Không tìm thấy file ảnh.');
    }
  }
  async deleteImage(id: string) {
    const asset = await this.db.mediaAsset.findFirst({
      where: { id, provider: 'LOCAL' },
      include: { _count: true },
    });
    if (!asset) throw new NotFoundException('Không tìm thấy ảnh.');
    if (Object.values(asset._count).some((count) => count > 0))
      throw new ConflictException(
        'Ảnh đang được sử dụng. Gỡ ảnh khỏi nội dung trước.',
      );
    try {
      await this.db.mediaAsset.delete({ where: { id } });
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        (error.code === 'P2003' || error.code === 'P2014')
      )
        throw new ConflictException(
          'Ảnh đang được sử dụng. Gỡ ảnh khỏi nội dung trước.',
        );
      throw error;
    }
    await unlink(this.filePath(asset.externalId)).catch(() => undefined);
    return { message: 'Đã xóa ảnh.' };
  }
  async updateImage(id: string, altText: string) {
    const updated = await this.db.mediaAsset.updateMany({
      where: { id, provider: 'LOCAL' },
      data: { altText },
    });
    if (!updated.count) throw new NotFoundException('Không tìm thấy ảnh.');
    return { message: 'Đã lưu mô tả ảnh.' };
  }
}
