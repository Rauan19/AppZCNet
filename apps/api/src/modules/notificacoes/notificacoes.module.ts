import { Module } from '@nestjs/common';
import { PushModule } from '../push/push.module';
import { NotificacoesService } from './notificacoes.service';

@Module({
  imports: [PushModule],
  providers: [NotificacoesService],
  exports: [NotificacoesService],
})
export class NotificacoesModule {}
