import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Post,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Role } from '@prisma/client';
import { Auth } from '../auth/decorators/auth.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { VerifiedGuard } from '../auth/verified.guard';
import { RestaurantService } from './restaurant.service';
import {
  ClosureDto,
  ContentDto,
  RestaurantDto,
  MediaDto,
} from './restaurant.dto';

@Controller('restaurant')
export class RestaurantController {
  constructor(private readonly service: RestaurantService) {}
  @Public() @Get() @Header('Cache-Control', 'no-store') read() {
    return this.service.read();
  }
}
@Controller('management/restaurant')
@Auth(Role.OWNER, Role.ADMIN)
@UseGuards(VerifiedGuard)
export class RestaurantManagementController {
  constructor(private readonly service: RestaurantService) {}
  @Get() @Header('Cache-Control', 'no-store') read() {
    return this.service.read(true);
  }
  @Patch() update(@Body() dto: RestaurantDto) {
    return this.service.update(dto);
  }
  @Post('closures') closure(@Body() dto: ClosureDto) {
    return this.service.addClosure(dto);
  }
  @Delete('closures/:id') deleteClosure(@Param('id') id: string) {
    return this.service.deleteClosure(id);
  }
  @Post('content') content(@Body() dto: ContentDto) {
    return this.service.saveContent(dto);
  }
  @Patch('content/:id') updateContent(
    @Param('id') id: string,
    @Body() dto: ContentDto,
  ) {
    return this.service.saveContent(dto, id);
  }
  @Delete('content/:id') deleteContent(@Param('id') id: string) {
    return this.service.deleteContent(id);
  }
  @Get('media') media() {
    return this.service.media();
  }
  @Post('media')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 },
    }),
  )
  upload(@UploadedFile() file?: { buffer: Buffer }) {
    return this.service.upload(file);
  }
  @Delete('media/:id') deleteImage(@Param('id') id: string) {
    return this.service.deleteImage(id);
  }
  @Patch('media/:id') updateImage(
    @Param('id') id: string,
    @Body() dto: MediaDto,
  ) {
    return this.service.updateImage(id, dto.altText);
  }
}
@Controller('media')
export class MediaController {
  constructor(private readonly service: RestaurantService) {}
  @Public()
  @Get(':id')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Cache-Control', 'public, max-age=3600')
  async image(@Param('id') id: string) {
    return new StreamableFile(await this.service.image(id), {
      type: 'image/webp',
    });
  }
}
