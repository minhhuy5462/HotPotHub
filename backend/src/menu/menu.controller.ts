import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { Auth } from '../auth/decorators/auth.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { VerifiedGuard } from '../auth/verified.guard';
import {
  AvailabilityDto,
  BrothDto,
  ItemDto,
  PackageDto,
  PotDto,
} from './menu.dto';
import { MenuService } from './menu.service';
@Controller('menu')
export class PublicMenuController {
  constructor(private readonly service: MenuService) {}
  @Public() @Get() @Header('Cache-Control', 'no-store') read() {
    return this.service.read();
  }
}
@Controller('management/menu')
@Auth(Role.OWNER, Role.ADMIN)
@UseGuards(VerifiedGuard)
export class MenuController {
  constructor(private readonly service: MenuService) {}
  @Auth(Role.STAFF, Role.OWNER, Role.ADMIN)
  @Get()
  @Header('Cache-Control', 'no-store')
  read() {
    return this.service.read(true);
  }
  @Post('items') item(@Body() dto: ItemDto) {
    return this.service.saveItem(dto);
  }
  @Patch('items/:id') updateItem(
    @Param('id') id: string,
    @Body() dto: ItemDto,
  ) {
    return this.service.saveItem(dto, id);
  }
  @Delete('items/:id') deleteItem(@Param('id') id: string) {
    return this.service.remove('items', id);
  }
  @Auth(Role.STAFF, Role.OWNER, Role.ADMIN)
  @Patch('items/:id/availability')
  itemAvailability(@Param('id') id: string, @Body() dto: AvailabilityDto) {
    return this.service.availability('items', id, dto.isAvailable);
  }
  @Post('broths') broth(@Body() dto: BrothDto) {
    return this.service.saveBroth(dto);
  }
  @Patch('broths/:id') updateBroth(
    @Param('id') id: string,
    @Body() dto: BrothDto,
  ) {
    return this.service.saveBroth(dto, id);
  }
  @Delete('broths/:id') deleteBroth(@Param('id') id: string) {
    return this.service.remove('broths', id);
  }
  @Auth(Role.STAFF, Role.OWNER, Role.ADMIN)
  @Patch('broths/:id/availability')
  brothAvailability(@Param('id') id: string, @Body() dto: AvailabilityDto) {
    return this.service.availability('broths', id, dto.isAvailable);
  }
  @Post('pots') pot(@Body() dto: PotDto) {
    return this.service.savePot(dto);
  }
  @Patch('pots/:id') updatePot(@Param('id') id: string, @Body() dto: PotDto) {
    return this.service.savePot(dto, id);
  }
  @Delete('pots/:id') deletePot(@Param('id') id: string) {
    return this.service.remove('pots', id);
  }
  @Patch('packages/:id') package(
    @Param('id') id: string,
    @Body() dto: PackageDto,
  ) {
    return this.service.savePackage(id, dto);
  }
}
