import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { IspboxService } from './ispbox.service';

@Module({
  imports: [
    HttpModule.register({
      timeout: 30_000,
      maxRedirects: 5,
    }),
  ],
  providers: [IspboxService],
  exports: [IspboxService],
})
export class IspboxModule {}
