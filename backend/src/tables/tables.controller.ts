import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { Auth } from '../auth/decorators/auth.decorator';
import { VerifiedGuard } from '../auth/verified.guard';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import {
  AreaDto,
  TypeDto,
  TableDto,
  WalkInDto,
  GuestsDto,
  StateDto,
  MoveDto,
  FinishDto,
  PayTableDto,
  AddDishDto,
  ChangeDishDto,
} from './tables.dto';
import { TablesService } from './tables.service';
@Controller('management/tables')
@Auth(Role.ADMIN, Role.OWNER, Role.STAFF)
@UseGuards(VerifiedGuard)
export class TablesController {
  constructor(private readonly service: TablesService) {}
  @Get() @Header('Cache-Control', 'no-store') read() {
    return this.service.read();
  }
  @Auth(Role.ADMIN, Role.OWNER)
  @Get('billing')
  @Header('Cache-Control', 'no-store')
  billing() {
    return this.service.billing();
  }
  @Auth(Role.ADMIN, Role.OWNER)
  @Get('billing/:id')
  @Header('Cache-Control', 'no-store')
  invoice(@Param('id') id: string) {
    return this.service.invoice(id);
  }
  @Auth(Role.ADMIN, Role.OWNER) @Post('areas') area(@Body() d: AreaDto) {
    return this.service.area(d);
  }
  @Auth(Role.ADMIN, Role.OWNER) @Patch('areas/:id') editArea(
    @Param('id') id: string,
    @Body() d: AreaDto,
  ) {
    return this.service.area(d, id);
  }
  @Auth(Role.ADMIN, Role.OWNER) @Post('types') type(@Body() d: TypeDto) {
    return this.service.type(d);
  }
  @Auth(Role.ADMIN, Role.OWNER) @Patch('types/:id') editType(
    @Param('id') id: string,
    @Body() d: TypeDto,
  ) {
    return this.service.type(d, id);
  }
  @Auth(Role.ADMIN, Role.OWNER) @Post() table(@Body() d: TableDto) {
    return this.service.table(d);
  }
  @Auth(Role.ADMIN, Role.OWNER) @Patch(':id') editTable(
    @Param('id') id: string,
    @Body() d: TableDto,
  ) {
    return this.service.table(d, id);
  }
  @Patch(':id/state') state(@Param('id') id: string, @Body() d: StateDto) {
    return this.service.state(id, d);
  }
  @Post(':id/walk-in') open(
    @Param('id') id: string,
    @Body() d: WalkInDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.service.open(id, d, req.user.id);
  }
  @Patch(':id/guests') guests(@Param('id') id: string, @Body() d: GuestsDto) {
    return this.service.guests(id, d);
  }
  @Post(':id/move') move(
    @Param('id') id: string,
    @Body() d: MoveDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.service.move(id, d.targetTableId, req.user.id);
  }
  @Post(':id/orders')
  addDish(
    @Param('id') id: string,
    @Body() d: AddDishDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.service.addDish(id, d, req.user.id);
  }
  @Patch(':id/orders/:lineId')
  changeDish(
    @Param('id') id: string,
    @Param('lineId') lineId: string,
    @Body() d: ChangeDishDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.service.changeDish(id, lineId, d, req.user.id);
  }
  @Post(':id/pay')
  pay(
    @Param('id') id: string,
    @Body() d: PayTableDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.service.pay(id, d, req.user.id);
  }
  @Post(':id/finish') finish(
    @Param('id') id: string,
    @Body() d: FinishDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.service.finish(id, d, req.user.id);
  }
}
