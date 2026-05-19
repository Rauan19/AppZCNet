import { Module } from '@nestjs/common';
import { ClienteModule } from '../cliente/cliente.module';
import { InvoiceReminderScheduler } from './invoice-reminder.scheduler';
import { InvoiceReminderService } from './invoice-reminder.service';
import { PushModule } from './push.module';

@Module({
  imports: [PushModule, ClienteModule],
  providers: [InvoiceReminderService, InvoiceReminderScheduler],
  exports: [InvoiceReminderService],
})
export class BillingReminderModule {}
