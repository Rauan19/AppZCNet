import { Module } from '@nestjs/common';
import { AnunciosEntradaService } from './anuncios-entrada.service';

@Module({
  providers: [AnunciosEntradaService],
  exports: [AnunciosEntradaService],
})
export class AnunciosEntradaModule {}
