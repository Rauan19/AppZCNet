import { Module } from '@nestjs/common';
import { BotApiGuard } from '../../common/guards/bot-api.guard';
import { IspboxModule } from '../ispbox/ispbox.module';
import { BotPaymentsController } from './bot-payments.controller';
import { BotPaymentsService } from './bot-payments.service';

@Module({
  imports: [IspboxModule],
  controllers: [BotPaymentsController],
  providers: [BotApiGuard, BotPaymentsService],
})
export class BotPaymentsModule {}
