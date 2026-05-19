import { Module } from '@nestjs/common';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { PromocoesModule } from '../promocoes/promocoes.module';
import { BillingReminderModule } from '../push/billing-reminder.module';
import { PushModule } from '../push/push.module';
import { AdminAuthService } from './admin-auth.service';
import { AdminController } from './admin.controller';

@Module({
  imports: [NotificacoesModule, PromocoesModule, PushModule, BillingReminderModule],
  controllers: [AdminController],
  providers: [AdminAuthService],
})
export class AdminModule {}
