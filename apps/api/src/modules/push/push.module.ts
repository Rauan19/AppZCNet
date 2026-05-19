import { Module } from '@nestjs/common';
import { PushQueueScheduler } from './push-queue.scheduler';
import { PushQueueService } from './push-queue.service';
import { PushService } from './push.service';

@Module({
  providers: [PushService, PushQueueService, PushQueueScheduler],
  exports: [PushService, PushQueueService],
})
export class PushModule {}
