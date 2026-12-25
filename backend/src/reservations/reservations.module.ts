import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { TablesModule } from '../tables/tables.module';
import { ReservationsService } from './reservations.service';
import {
  ReservationOptionsController,
  ReservationsController,
  BookingManagementController,
} from './reservations.controller';
@Module({
  imports: [AuthModule, TablesModule],
  providers: [ReservationsService],
  controllers: [
    ReservationOptionsController,
    ReservationsController,
    BookingManagementController,
  ],
})
export class ReservationsModule {}
