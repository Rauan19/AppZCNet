import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PushQueueService } from './push-queue.service';

@Injectable()
export class PushQueueScheduler {
  private readonly logger = new Logger(PushQueueScheduler.name);

  constructor(
    private readonly queue: PushQueueService,
    private readonly config: ConfigService,
  ) {}

  /** A cada minuto: envia pushes enfileirados (avisos gerais do painel e lembretes). */
  @Cron(CronExpression.EVERY_MINUTE, { name: 'push-queue-drain' })
  async drainQueue(): Promise<void> {
    if (this.config.get<string>('PUSH_ENABLED') === 'false') return;
    try {
      await this.queue.processPending();
    } catch (err) {
      this.logger.error('Falha ao processar fila de push', err);
    }
  }
}
