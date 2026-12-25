import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IsString, MaxLength } from 'class-validator';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { Auth } from './decorators/auth.decorator';
import { VerifiedGuard } from './verified.guard';
import { AuthenticatedUser } from './interfaces/authenticated-user.interface';

class BookingNoteDto {
  @IsString()
  @MaxLength(1000)
  note!: string;
}
type UserRequest = { user: AuthenticatedUser };
// Explicit projection: never return internal audit/payment/user records to customers.
const select = {
  id: true,
  bookingCode: true,
  bookingAt: true,
  endsAt: true,
  guestCount: true,
  customerName: true,
  customerPhone: true,
  status: true,
  note: true,
} satisfies Prisma.BookingSelect;

@Controller('bookings')
@Auth(Role.CUSTOMER, Role.STAFF, Role.OWNER, Role.ADMIN)
@UseGuards(VerifiedGuard)
export class BookingsController {
  constructor(private readonly prisma: PrismaService) {}
  @Get('my')
  mine(@Req() req: UserRequest) {
    return this.prisma.booking.findMany({
      where: { userId: req.user.id },
      select,
      orderBy: { bookingAt: 'desc' },
      take: 100,
    });
  }
  private scope(user: AuthenticatedUser, id: string): Prisma.BookingWhereInput {
    return { id, ...(user.role === Role.CUSTOMER ? { userId: user.id } : {}) };
  }
  @Get(':id')
  async detail(@Req() req: UserRequest, @Param('id') id: string) {
    const booking = await this.prisma.booking.findFirst({
      where: this.scope(req.user, id),
      select,
    });
    if (!booking) throw new NotFoundException('Không tìm thấy đặt bàn.');
    return booking;
  }
  @Patch(':id')
  async updateNote(
    @Req() req: UserRequest,
    @Param('id') id: string,
    @Body() dto: BookingNoteDto,
  ) {
    // Ownership and allowed states are enforced in the write, not just a preceding read.
    const result = await this.prisma.booking.updateMany({
      where: {
        ...this.scope(req.user, id),
        status: { in: ['PENDING', 'CONFIRMED'] },
      },
      data: { note: dto.note },
    });
    if (!result.count)
      throw new NotFoundException('Không tìm thấy đặt bàn có thể chỉnh sửa.');
    return { message: 'Đã cập nhật ghi chú.' };
  }
}
