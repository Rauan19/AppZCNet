import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { NotificacoesModule } from '../notificacoes/notificacoes.module';
import { AnunciosEntradaModule } from '../anuncios-entrada/anuncios-entrada.module';
import { IndicacoesModule } from '../indicacoes/indicacoes.module';
import { PromocoesModule } from '../promocoes/promocoes.module';
import { PushModule } from '../push/push.module';
import { IspboxModule } from '../ispbox/ispbox.module';
import { ClienteController } from './cliente.controller';
import { ClienteService } from './cliente.service';

@Module({
  imports: [
    IspboxModule,
    NotificacoesModule,
    PromocoesModule,
    AnunciosEntradaModule,
    IndicacoesModule,
    PushModule,
  ],
  controllers: [ClienteController],
  providers: [ClienteService, JwtAuthGuard],
  exports: [ClienteService],
})
export class ClienteModule {}