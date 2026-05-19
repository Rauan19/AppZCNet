import { Module } from '@nestjs/common';
import { PromocoesService } from './promocoes.service';

@Module({
  providers: [PromocoesService],
  exports: [PromocoesService],
})
export class PromocoesModule {}
