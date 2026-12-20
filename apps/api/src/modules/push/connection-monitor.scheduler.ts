import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConnectionMonitorService } from './connection-monitor.service';

@Injectable()
export class ConnectionMonitorScheduler {
  private readonly logger = new Logger(ConnectionMonitorScheduler.name);

  constructor(
    private readonly monitor: ConnectionMonitorService,
    private readonly config: ConfigService,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES, { name: 'connection-monitor' })
  async checkConnections(): Promise<void> {
    if (this.config.get<string>('CONNECTION_MONITOR_ENABLED') === 'false') {
      return;
    }
    try {
      await this.monitor.verificarConexoes();
    } catch (error) {
      this.logger.error('Falha no monitor de conexão', error);
    }
  }
}
