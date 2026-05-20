import { Module } from '@nestjs/common';
import { IndicacoesService } from './indicacoes.service';

@Module({
  providers: [IndicacoesService],
  exports: [IndicacoesService],
})
export class IndicacoesModule {}
