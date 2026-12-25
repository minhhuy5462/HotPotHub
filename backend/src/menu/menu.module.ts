import { MenuChatController } from './menu-chat.controller';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { MenuController, PublicMenuController } from './menu.controller';
import { MenuService } from './menu.service';
@Module({
  imports: [AuthModule],
  controllers: [MenuController, PublicMenuController, MenuChatController],
  providers: [MenuService],
})
export class MenuModule {}
