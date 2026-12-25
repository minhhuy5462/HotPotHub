import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { Auth } from '../auth/decorators/auth.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { VerifiedGuard } from '../auth/verified.guard';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { ReservationsService } from './reservations.service';
import {
  AvailabilityQuery,
  ReservationDto,
  BookingActionDto,
  BookingListQuery,
  ReasonDto,
} from './reservations.dto';
type ReqUser = { user: AuthenticatedUser };
@Controller('reservation-options')
export class ReservationOptionsController {
  constructor(private readonly service: ReservationsService) {}
  @Public() @Get() @Header('Cache-Control', 'no-store') options() {
    return this.service.options();
  }
  @Public()
  @Get('availability')
  @Header('Cache-Control', 'no-store')
  availability(@Query() q: AvailabilityQuery) {
    return this.service.availability(q);
  }
}
@Controller('reservations')
@Auth(Role.CUSTOMER, Role.STAFF, Role.OWNER, Role.ADMIN)
@UseGuards(VerifiedGuard)
export class ReservationsController {
  constructor(private readonly service: ReservationsService) {}
  @Post() create(@Req() r: ReqUser, @Body() d: ReservationDto) {
    return this.service.create(r.user.id, d);
  }
  @Post(':id/simulate-deposit')
  simulate(@Req() r: ReqUser, @Param('id') id: string) {
    return this.service.simulateDeposit(id, r.user.id);
  }
  @Get('my') @Header('Cache-Control', 'no-store') mine(
    @Req() r: ReqUser,
    @Query() q: BookingListQuery,
  ) {
    return this.service.list(q, r.user.id);
  }
  @Get(':id') @Header('Cache-Control', 'no-store') detail(
    @Req() r: ReqUser,
    @Param('id') id: string,
  ) {
    return this.service.detail(id, r.user.id);
  }
  @Post(':id/cancel') cancel(
    @Req() r: ReqUser,
    @Param('id') id: string,
    @Body() d: ReasonDto,
  ) {
    return this.service.cancel(id, r.user.id, d.reason);
  }
}
@Controller('management/bookings')
@Auth(Role.STAFF, Role.OWNER, Role.ADMIN)
@UseGuards(VerifiedGuard)
export class BookingManagementController {
  constructor(private readonly service: ReservationsService) {}
  @Get() @Header('Cache-Control', 'no-store') list(
    @Query() q: BookingListQuery,
  ) {
    return this.service.list(q);
  }
  @Get(':id') @Header('Cache-Control', 'no-store') detail(
    @Param('id') id: string,
  ) {
    return this.service.detail(id);
  }
  @Post(':id/actions') action(
    @Req() r: ReqUser,
    @Param('id') id: string,
    @Body() d: BookingActionDto,
  ) {
    return this.service.action(id, r.user.id, d);
  }
  @Auth(Role.ADMIN, Role.OWNER)
  @Delete(':id')
  archive(@Req() r: ReqUser, @Param('id') id: string) {
    return this.service.archiveCancelled(id, r.user.id);
  }
}
