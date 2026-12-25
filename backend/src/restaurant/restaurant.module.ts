import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import {
  RestaurantController,
  RestaurantManagementController,
  MediaController,
} from './restaurant.controller';
import { RestaurantService } from './restaurant.service';
@Module({
  imports: [AuthModule],
  controllers: [
    RestaurantController,
    RestaurantManagementController,
    MediaController,
  ],
  providers: [RestaurantService],
})
export class RestaurantModule {}
