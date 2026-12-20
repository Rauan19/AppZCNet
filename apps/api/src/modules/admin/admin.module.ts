import { Module } from '@nestjs/common';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { AnunciosEntradaModule } from '../anuncios-entrada/anuncios-entrada.module';
import { IndicacoesModule } from '../indicacoes/indicacoes.module';
import { PromocoesModule } from '../promocoes/promocoes.module';
import { BillingReminderModule } from '../push/billing-reminder.module';
import { ConnectionMonitorModule } from '../push/connection-monitor.module';
import { PushModule } from '../push/push.module';
import { AdminAuthService } from './admin-auth.service';
import { AdminController } from './admin.controller';

@Module({
  imports: [
    NotificacoesModule,
    PromocoesModule,
    AnunciosEntradaModule,
    IndicacoesModule,
    PushModule,
    ConnectionMonitorModule,
    BillingReminderModule,
  ],
  controllers: [AdminController],
  providers: [AdminAuthService],
})
export class AdminModule {}
