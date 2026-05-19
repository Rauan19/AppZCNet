import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { InvoiceReminderService } from './invoice-reminder.service';

@Injectable()
export class InvoiceReminderScheduler {
  private readonly logger = new Logger(InvoiceReminderScheduler.name);

  constructor(
    private readonly reminders: InvoiceReminderService,
    private readonly config: ConfigService,
  ) {}

  /** Todo dia às 9h (America/Sao_Paulo) — lembretes D-2, D-1, vence hoje e D+1 em atraso. */
  @Cron('0 9 * * *', {
    name: 'invoice-payment-reminders',
    timeZone: 'America/Sao_Paulo',
  })
  async handleDailyReminders(): Promise<void> {
    if (this.config.get<string>('INVOICE_REMINDER_ENABLED') === 'false') {
      return;
    }
    try {
      await this.reminders.runDaily();
    } catch (err) {
      this.logger.error('Job de lembretes de fatura falhou', err);
    }
  }
}
