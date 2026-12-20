import { Module } from '@nestjs/common';
import { IspboxModule } from '../ispbox/ispbox.module';
import { ConnectionMonitorScheduler } from './connection-monitor.scheduler';
import { ConnectionMonitorService } from './connection-monitor.service';

@Module({
  imports: [IspboxModule],
  providers: [ConnectionMonitorService, ConnectionMonitorScheduler],
  exports: [ConnectionMonitorService],
})
export class ConnectionMonitorModule {}
