import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NotificationKind, ScheduledPushStatus, type Prisma } from '@prisma/client';
import type { Notification } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ClienteService } from '../cliente/cliente.service';
import {
  buildReminderMessage,
  formatValorBr,
  formatVencimentoBr,
  REMINDER_DAY_OFFSETS,
  type InvoiceReminderKind,
} from './invoice-reminder.messages';
import {
  daysUntilVencimento,
  parseVencimentoYmd,
  todayYmdSaoPaulo,
} from './invoice-reminder.utils';
import { PushQueueService } from './push-queue.service';
import { PushService } from './push.service';

export type InvoiceReminderRunResult = {
  clientesVerificados: number;
  lembretesEnviados: number;
  ignorados: number;
  erros: number;
};

@Injectable()
export class InvoiceReminderService {
  private readonly logger = new Logger(InvoiceReminderService.name);
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly push: PushService,
    private readonly pushQueue: PushQueueService,
    private readonly cliente: ClienteService,
    private readonly config: ConfigService,
  ) {}

  isEnabled(): boolean {
    return (
      this.config.get<string>('INVOICE_REMINDER_ENABLED') !== 'false' &&
      this.push.isEnabled()
    );
  }

  /** Varre clientes com push registrado e agenda lembrete (notificação + push na fila). */
  async runDaily(): Promise<InvoiceReminderRunResult> {
    const result: InvoiceReminderRunResult = {
      clientesVerificados: 0,
      lembretesEnviados: 0,
      ignorados: 0,
      erros: 0,
    };

    if (!this.isEnabled()) {
      this.logger.debug('Lembretes de fatura desligados ou push indisponível.');
      return result;
    }

    if (this.running) {
      this.logger.warn('Job de lembretes já em execução; ignorando chamada duplicada.');
      return result;
    }

    this.running = true;
    const todayYmd = todayYmdSaoPaulo();

    try {
      const clienteIds = await this.prisma.pushDevice.findMany({
        distinct: ['clienteIspboxId'],
        select: { clienteIspboxId: true },
      });

      for (const { clienteIspboxId } of clienteIds) {
        result.clientesVerificados++;
        try {
          const outcome = await this.processCliente(clienteIspboxId, todayYmd);
          if (outcome === 'queued') result.lembretesEnviados++;
          else if (outcome === 'skipped') result.ignorados++;
        } catch (err) {
          result.erros++;
          this.logger.warn(
            `Lembrete falhou para cliente ${clienteIspboxId}`,
            err instanceof Error ? err.message : err,
          );
        }
      }

      if (result.lembretesEnviados > 0) {
        await this.pushQueue.processPending();
        this.logger.log(
          `Lembretes de fatura: ${result.lembretesEnviados} enfileirados, ${result.clientesVerificados} clientes verificados.`,
        );
      }
    } finally {
      this.running = false;
    }

    return result;
  }

  private async processCliente(
    clienteIspboxId: string,
    todayYmd: string,
  ): Promise<'queued' | 'skipped'> {
    const resumo = await this.cliente.listarFaturasResumo(clienteIspboxId);
    const fatura = resumo.faturaDestaque;
    if (!fatura?.id || !fatura.vencimento) {
      return 'skipped';
    }

    const vencimentoYmd = parseVencimentoYmd(fatura.vencimento);
    if (!vencimentoYmd) {
      return 'skipped';
    }

    const daysUntil = daysUntilVencimento(vencimentoYmd, todayYmd);
    const kind = this.kindForDaysUntil(daysUntil);
    if (!kind) {
      return 'skipped';
    }

    if (await this.wasReminderScheduled(clienteIspboxId, kind, fatura.id)) {
      return 'skipped';
    }

    const valorFmt = formatValorBr(fatura.valor);
    const vencimentoBr = formatVencimentoBr(vencimentoYmd);
    const { title, body } = buildReminderMessage(kind, {
      valorFmt,
      vencimentoBr,
      titulo: fatura.titulo,
    });

    const notification = await this.createInAppReminder(
      clienteIspboxId,
      title,
      body,
    );

    await this.pushQueue.enqueueForNotification({
      notificationId: notification.id,
      clienteIspboxId,
      kind,
      extraPayload: {
        cobrancaId: fatura.id,
        vencimento: vencimentoYmd,
        daysUntil,
        source: 'invoice_reminder',
      },
    });

    return 'queued';
  }

  private kindForDaysUntil(daysUntil: number): InvoiceReminderKind | null {
    for (const [kind, offset] of Object.entries(REMINDER_DAY_OFFSETS) as [
      InvoiceReminderKind,
      number,
    ][]) {
      if (daysUntil === offset) return kind;
    }
    return null;
  }

  private async wasReminderScheduled(
    clienteIspboxId: string,
    kind: InvoiceReminderKind,
    cobrancaId: string,
  ): Promise<boolean> {
    const rows = await this.prisma.scheduledPush.findMany({
      where: {
        clienteIspboxId,
        kind,
        status: {
          in: [ScheduledPushStatus.PENDING, ScheduledPushStatus.SENT],
        },
      },
      take: 30,
      orderBy: { createdAt: 'desc' },
    });
    return rows.some((r) => {
      const p = r.payload as Prisma.JsonObject | null;
      return p?.cobrancaId === cobrancaId;
    });
  }

  private async createInAppReminder(
    clienteIspboxId: string,
    title: string,
    body: string,
  ): Promise<Notification> {
    return this.prisma.notification.create({
      data: {
        kind: NotificationKind.PAYMENT_REMINDER,
        title,
        body,
        deepLink: 'faturas',
        forEveryone: false,
        publishedAt: new Date(),
        expiresAt: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000),
        targets: {
          create: [{ clienteIspboxId }],
        },
      },
    });
  }
}
